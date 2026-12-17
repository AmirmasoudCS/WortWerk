from datetime import datetime, timedelta, timezone

from src.database.database import Database
from src.progress.forecast import build_forecast
from src.progress.mixups import build_mixups
from src.progress.srs import build_schedule, utc_now
from src.progress.word_history import build_word_history
from src.progress.word_list import build_word_list
from src.vocabulary.repository import InvalidArticleError
from config.constants import VALID_ARTICLES, VALID_LEVELS

MASTERY_STREAK = 3

# Slower answers (e.g. phone left on the table) don't count towards speed.
MAX_COUNTED_RESPONSE_MS = 30_000


ROUND_MODES = ("regular", "weak")


class WordNotFoundError(Exception):
    """Raised when a vocabulary word does not exist."""


class InvalidRoundError(Exception):
    """Raised when a finished round has invalid values."""


class ProgressRepository:
    """Handles per-user article practice progress."""

    def __init__(self, db: Database):
        self.db = db

    def record_attempt(
        self,
        user_id: int,
        word_id: int,
        chosen_article: str,
        response_ms: int | None = None,
    ) -> dict:
        """Record one article answer and return the result.

        The result contains the correct article so the
        client can show feedback.
        """

        chosen_article = chosen_article.strip().lower()

        if chosen_article not in VALID_ARTICLES:
            raise InvalidArticleError(
                f"'{chosen_article}' is not a valid article. "
                f"Must be one of: "
                f"{', '.join(sorted(VALID_ARTICLES))}"
            )

        word = self.db.fetch_one(
            "SELECT german, article FROM vocabulary WHERE id = ?",
            (word_id,),
        )

        if word is None:
            raise WordNotFoundError(
                f"No word with ID {word_id}."
            )

        is_correct = chosen_article == word["article"]

        self.db.execute(
            """
            INSERT INTO article_attempts (
                user_id,
                word_id,
                chosen_article,
                is_correct,
                response_ms
            )
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                user_id,
                word_id,
                chosen_article,
                int(is_correct),
                response_ms,
            ),
        )

        return {
            "is_correct": is_correct,
            "correct_article": word["article"],
            "german": word["german"],
        }

    def get_word_stats(self, user_id: int) -> dict[int, dict]:
        """Return attempt statistics for every word the user has seen."""

        rows = self.db.fetch_all(
            """
            SELECT word_id, is_correct
            FROM article_attempts
            WHERE user_id = ?
            ORDER BY id ASC
            """,
            (user_id,),
        )

        stats: dict[int, dict] = {}

        for row in rows:
            word = stats.setdefault(
                row["word_id"],
                {
                    "attempts": 0,
                    "correct": 0,
                    "recent": [],
                },
            )

            word["attempts"] += 1
            word["correct"] += row["is_correct"]
            word["recent"].append(bool(row["is_correct"]))
            word["recent"] = word["recent"][-MASTERY_STREAK:]

        for word in stats.values():
            word["mastered"] = (
                len(word["recent"]) == MASTERY_STREAK
                and all(word["recent"])
            )

        return stats

    def get_summary(self, user_id: int) -> dict:
        """Return an overview of the user's article knowledge."""

        rows = self.db.fetch_all(
            """
            SELECT v.article, v.level, a.is_correct, a.response_ms
            FROM article_attempts AS a
            JOIN vocabulary AS v ON v.id = a.word_id
            WHERE a.user_id = ?
            """,
            (user_id,),
        )

        by_article = {
            article: {"attempts": 0, "correct": 0, "avg_ms": None}
            for article in sorted(VALID_ARTICLES)
        }

        by_level = {
            level: {"attempts": 0, "correct": 0}
            for level in sorted(VALID_LEVELS)
        }

        # [total milliseconds, number of timed answers]
        article_times = {
            article: [0, 0]
            for article in sorted(VALID_ARTICLES)
        }

        total = 0
        correct = 0
        time_total = 0
        time_count = 0

        for row in rows:
            total += 1
            correct += row["is_correct"]

            by_article[row["article"]]["attempts"] += 1
            by_article[row["article"]]["correct"] += row["is_correct"]

            if row["level"] in by_level:
                by_level[row["level"]]["attempts"] += 1
                by_level[row["level"]]["correct"] += row["is_correct"]

            response_ms = row["response_ms"]

            if (
                response_ms is not None
                and response_ms <= MAX_COUNTED_RESPONSE_MS
            ):
                time_total += response_ms
                time_count += 1
                article_times[row["article"]][0] += response_ms
                article_times[row["article"]][1] += 1

        for article, (article_total, article_count) in article_times.items():
            if article_count:
                by_article[article]["avg_ms"] = round(
                    article_total / article_count
                )

        word_stats = self.get_word_stats(user_id)

        vocabulary_total = self.db.fetch_one(
            "SELECT COUNT(*) AS count FROM vocabulary"
        )["count"]

        return {
            "attempts": total,
            "correct": correct,
            "accuracy": (correct / total * 100) if total else 0.0,
            "avg_response_ms": (
                round(time_total / time_count) if time_count else None
            ),
            "words_seen": len(word_stats),
            "words_mastered": sum(
                1 for word in word_stats.values() if word["mastered"]
            ),
            "words_total": vocabulary_total,
            "by_article": by_article,
            "by_level": by_level,
        }

    def get_recent_activity(
        self,
        user_id: int,
        days: int = 14,
    ) -> list[dict]:
        """Return attempts and correct answers per day (UTC)."""

        rows = self.db.fetch_all(
            """
            SELECT
                substr(created_at, 1, 10) AS day,
                COUNT(*) AS attempts,
                SUM(is_correct) AS correct,
                AVG(
                    CASE
                        WHEN response_ms IS NOT NULL AND response_ms <= ?
                        THEN response_ms
                    END
                )::float8 AS avg_ms
            FROM article_attempts
            WHERE user_id = ?
              AND substr(created_at, 1, 10) >= ?
            GROUP BY day
            ORDER BY day ASC
            """,
            (
                MAX_COUNTED_RESPONSE_MS,
                user_id,
                (datetime.now(timezone.utc) - timedelta(days=days - 1)).date().isoformat(),
            ),
        )

        return [
            {
                "date": row["day"],
                "attempts": row["attempts"],
                "correct": row["correct"],
                "avg_ms": (
                    round(row["avg_ms"])
                    if row["avg_ms"] is not None
                    else None
                ),
            }
            for row in rows
        ]

    def get_weak_words(
        self,
        user_id: int,
        limit: int = 5,
    ) -> list[dict]:
        """Return the words the user most needs to review.

        Only words that were answered wrongly at least once and
        are not currently mastered are included, worst first.
        """

        stats = self.get_word_stats(user_id)

        candidates = [
            (word_id, word)
            for word_id, word in stats.items()
            if word["correct"] < word["attempts"] and not word["mastered"]
        ]

        candidates.sort(
            key=lambda item: (
                item[1]["correct"] / item[1]["attempts"],
                -item[1]["attempts"],
                item[0],
            )
        )

        weak_words = []

        for word_id, word in candidates[:limit]:
            row = self.db.fetch_one(
                "SELECT german, article, level FROM vocabulary WHERE id = ?",
                (word_id,),
            )

            if row is None:
                continue

            weak_words.append(
                {
                    "word_id": word_id,
                    "german": row["german"],
                    "article": row["article"],
                    "level": row["level"],
                    "attempts": word["attempts"],
                    "correct": word["correct"],
                }
            )

        return weak_words

    def get_schedule(self, user_id: int) -> dict[int, dict]:
        """Return the spaced-repetition schedule of every word seen."""

        attempts = self.db.fetch_all(
            """
            SELECT word_id, is_correct, created_at
            FROM article_attempts
            WHERE user_id = ?
            ORDER BY id ASC
            """,
            (user_id,),
        )

        return build_schedule(attempts)

    def get_word_list(
        self,
        user_id: int,
        now: datetime | None = None,
    ) -> list[dict]:
        """Return every vocabulary word with the user's status for it."""

        words = self.db.fetch_all(
            """
            SELECT id, german, article, level
            FROM vocabulary
            ORDER BY id ASC
            """
        )

        return build_word_list(
            words,
            self.get_word_stats(user_id),
            self.get_schedule(user_id),
            now or utc_now(),
        )

    def get_word_history(
        self,
        user_id: int,
        word_id: int,
        now: datetime | None = None,
    ) -> dict:
        """Return the user's answers to one word and its review schedule."""

        word = self.db.fetch_one(
            """
            SELECT id, german, article, level
            FROM vocabulary
            WHERE id = ?
            """,
            (word_id,),
        )

        if word is None:
            raise WordNotFoundError(f"No word with ID {word_id}.")

        attempts = self.db.fetch_all(
            """
            SELECT chosen_article, is_correct, response_ms, created_at
            FROM article_attempts
            WHERE user_id = ? AND word_id = ?
            ORDER BY created_at DESC, id DESC
            """,
            (user_id, word_id),
        )

        return build_word_history(
            word,
            attempts,
            self.get_word_stats(user_id).get(word_id),
            self.get_schedule(user_id).get(word_id),
            now or utc_now(),
            MAX_COUNTED_RESPONSE_MS,
        )

    def get_mixups(self, user_id: int) -> dict:
        """Return which wrong articles the user chose for which words."""

        rows = self.db.fetch_all(
            """
            SELECT
                v.german,
                v.article,
                a.chosen_article,
                a.is_correct
            FROM article_attempts AS a
            JOIN vocabulary AS v ON v.id = a.word_id
            WHERE a.user_id = ?
            """,
            (user_id,),
        )

        return build_mixups(rows)

    def get_forecast(
        self,
        user_id: int,
        now: datetime | None = None,
    ) -> dict:
        """Return how many reviews are due now and in the next days."""

        total_words = self.db.fetch_one(
            "SELECT COUNT(*) AS total FROM vocabulary"
        )["total"]

        return build_forecast(
            self.get_schedule(user_id).values(),
            total_words,
            now or utc_now(),
        )

    def record_round(
        self,
        user_id: int,
        mode: str,
        total: int,
        correct: int,
        duration_ms: int,
    ) -> None:
        """Record one finished practice round."""

        if mode not in ROUND_MODES:
            raise InvalidRoundError(
                f"'{mode}' is not a valid round mode."
            )

        if total < 1 or correct < 0 or correct > total or duration_ms < 0:
            raise InvalidRoundError("The round values are not valid.")

        self.db.execute(
            """
            INSERT INTO practice_rounds (
                user_id,
                mode,
                total,
                correct,
                duration_ms
            )
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                user_id,
                mode,
                total,
                correct,
                duration_ms,
            ),
        )

    def get_round_history(
        self,
        user_id: int,
        limit: int = 10,
    ) -> dict:
        """Return the latest rounds and the best round per round size."""

        rows = self.db.fetch_all(
            """
            SELECT mode, total, correct, duration_ms, created_at
            FROM practice_rounds
            WHERE user_id = ?
            ORDER BY id DESC
            """,
            (user_id,),
        )

        rounds = [dict(row) for row in rows]
        best_by_size: dict[int, dict] = {}

        for round_ in rounds:
            current = best_by_size.get(round_["total"])

            if current is None or (
                round_["correct"],
                -round_["duration_ms"],
            ) > (
                current["correct"],
                -current["duration_ms"],
            ):
                best_by_size[round_["total"]] = round_

        return {
            "rounds_played": len(rounds),
            "recent": rounds[:limit],
            "best": [
                best_by_size[total]
                for total in sorted(best_by_size)
            ],
        }