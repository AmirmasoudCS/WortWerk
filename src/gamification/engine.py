import copy
from bisect import insort
from collections import Counter, deque
from datetime import date, datetime

from src.gamification.daily import streaks
from src.gamification.levels import level_for_points
from src.gamification.rules import (
    EXTRA_PRACTICE,
    EXTRA_PRACTICE_COOLDOWN,
    FIRST_ANSWER_CORRECT,
    FIRST_ANSWER_WRONG,
    MASTERY_BONUS,
    MIN_ROUND_ANSWERS,
    PERFECT_ROUND,
    POINT_SOURCES,
    REVIEW_BASE,
    REVIEW_MAX,
    ROUND_FINISHED,
)
from src.progress.fsrs_schedule import card_stage, is_card_due, review
from src.progress.srs import TIMESTAMP_FORMAT, apply_answer, is_due

MASTERY_STREAK = 3
ACCURACY_WINDOW = 50

# Raise this when the point rules or the saved numbers change: every
# saved state with another version is rebuilt from the answer history.
STATE_VERSION = 2

# Answers given from this moment on follow the FSRS schedule for their
# review points; earlier answers keep the original box schedule, so points
# already earned never change. Set it to the day FSRS goes live.
FSRS_START = datetime(2026, 12, 26)


class PointsEngine:
    """Applies answers and rounds one at a time and keeps the running totals.

    The state is plain data (see to_dict), so it can be saved after each
    answer and continued later. Replaying a whole history through a fresh
    engine always gives the same result as continuing a saved state.
    """

    def __init__(self, state: dict | None = None):
        self.state = state if state is not None else self._empty()

    @staticmethod
    def _empty() -> dict:
        """Return the state of a user without any history."""

        return {
            "version": STATE_VERSION,
            "last_attempt_id": 0,
            "last_round_id": 0,
            "answers": 0,
            "words": {},
            "mastered_order": [],
            "comebacks": 0,
            "breakdown": dict.fromkeys(POINT_SOURCES, 0),
            "rounds": 0,
            "perfect_rounds": 0,
            "days": [],
            "best_streak": 0,
            "window": [],
            "best_window": 0,
            "last_answer": None,
            "last_round": None,
        }

    def copy(self) -> "PointsEngine":
        """Return an independent copy of the engine."""

        return PointsEngine(copy.deepcopy(self.state))

    @property
    def total(self) -> int:
        """Return all points earned so far."""

        return sum(self.state["breakdown"].values())

    def apply_attempt(self, attempt) -> dict:
        """Add one answer (they must come oldest first) and return its award."""

        key = str(attempt["word_id"])
        correct = bool(attempt["is_correct"])
        answered_at = datetime.strptime(attempt["created_at"], TIMESTAMP_FORMAT)
        use_fsrs = answered_at >= FSRS_START
        word = self.state["words"].get(key)
        first_answer = word is None
        parts: dict[str, int] = {}

        if first_answer:
            parts["first_answers"] = FIRST_ANSWER_CORRECT if correct else FIRST_ANSWER_WRONG
            word = {"recent": [], "last_extra": None, "had_wrong": False, "mastered": False, "card": None}
        elif use_fsrs:
            is_review = correct and is_card_due(word["card"], answered_at)
            stage = card_stage(word["card"])
        else:
            schedule = {
                "box": word["box"],
                "due_at": datetime.strptime(word["due_at"], TIMESTAMP_FORMAT),
            }
            is_review = correct and is_due(schedule, answered_at)
            stage = word["box"]

        if not first_answer:
            if is_review:
                parts["reviews"] = min(REVIEW_BASE + stage, REVIEW_MAX)
            elif correct:
                previous = word["last_extra"]

                if previous is None or (
                    answered_at - datetime.strptime(previous, TIMESTAMP_FORMAT)
                    >= EXTRA_PRACTICE_COOLDOWN
                ):
                    parts["extra_practice"] = EXTRA_PRACTICE
                    word["last_extra"] = attempt["created_at"]

        if not correct:
            word["had_wrong"] = True

        word["recent"].append(correct)
        del word["recent"][:-MASTERY_STREAK]

        if (
            len(word["recent"]) == MASTERY_STREAK
            and all(word["recent"])
            and not word["mastered"]
        ):
            word["mastered"] = True
            self.state["mastered_order"].append(attempt["word_id"])
            parts["mastery"] = MASTERY_BONUS

            if word["had_wrong"]:
                self.state["comebacks"] += 1

        if "quest_points" in attempt.keys() and attempt["quest_points"]:
            parts["quests"] = attempt["quest_points"]

        word["card"] = review(word["card"], attempt["word_id"], answered_at, correct)

        if not use_fsrs:
            schedule = apply_answer(
                None if "box" not in word else {
                    "box": word["box"],
                    "due_at": datetime.strptime(word["due_at"], TIMESTAMP_FORMAT),
                },
                answered_at,
                correct,
            )
            word["box"] = schedule["box"]
            word["due_at"] = schedule["due_at"].strftime(TIMESTAMP_FORMAT)

        self.state["words"][key] = word

        self._count_answer(attempt, correct)

        for source, points in parts.items():
            self.state["breakdown"][source] += points

        entry = {
            "attempt_id": attempt["id"],
            "points": sum(parts.values()),
            "parts": parts,
        }
        self.state["last_attempt_id"] = attempt["id"]
        self.state["last_answer"] = {"points": entry["points"], "parts": dict(parts)}

        return entry

    def apply_round(self, round_row) -> dict:
        """Add one finished round (oldest first) and return its award."""

        points = 0

        if round_row["total"] >= MIN_ROUND_ANSWERS:
            points += ROUND_FINISHED
            self.state["rounds"] += 1

            if round_row["correct"] == round_row["total"]:
                points += PERFECT_ROUND
                self.state["perfect_rounds"] += 1

        parts = {"rounds": points} if points else {}
        self.state["breakdown"]["rounds"] += points
        self.state["last_round_id"] = round_row["id"]
        self.state["last_round"] = {"points": points, "parts": dict(parts)}

        return {"round_id": round_row["id"], "points": points, "parts": parts}

    def add_quest_points(self, points: int) -> None:
        """Add points of a quest that the latest answer completed."""

        self.state["breakdown"]["quests"] += points
        latest = self.state["last_answer"]

        if latest is not None:
            latest["points"] += points
            latest["parts"]["quests"] = latest["parts"].get("quests", 0) + points

    def snapshot(self, words) -> dict:
        """Return the numbers the achievements are checked against."""

        article_of = {word["id"]: word["article"] for word in words}
        level_of = {word["id"]: word["level"] for word in words}
        mastered = self.state["mastered_order"]
        by_article = Counter(article_of[word_id] for word_id in mastered)
        in_level = Counter(level_of[word_id] for word_id in mastered if level_of[word_id])
        words_in_level = Counter(word["level"] for word in words if word["level"])
        answers = self.state["answers"]

        return {
            "answers": answers,
            "best_streak": self.state["best_streak"],
            "mastered_words": len(mastered),
            "mastered_der": by_article["der"],
            "mastered_die": by_article["die"],
            "mastered_das": by_article["das"],
            "comebacks": self.state["comebacks"],
            "rounds": self.state["rounds"],
            "perfect_rounds": self.state["perfect_rounds"],
            "best_accuracy": (
                round(self.state["best_window"] / ACCURACY_WINDOW * 100, 1)
                if answers >= ACCURACY_WINDOW
                else 0.0
            ),
            "level": level_for_points(self.total),
            "words_in_level": dict(words_in_level),
            "mastered_in_level": dict(in_level),
        }

    def _count_answer(self, attempt, correct: bool) -> None:
        """Update the counters that only need the answer's date and result."""

        self.state["answers"] += 1
        day = (
            attempt["day"].isoformat()
            if "day" in attempt.keys()
            else attempt["created_at"][:10]
        )

        if day not in self.state["days"]:
            insort(self.state["days"], day)
            days = {date.fromisoformat(item) for item in self.state["days"]}
            self.state["best_streak"] = streaks(days, max(days))[1]

        window = deque(self.state["window"], maxlen=ACCURACY_WINDOW)
        window.append(1 if correct else 0)
        self.state["window"] = list(window)

        if len(window) == ACCURACY_WINDOW:
            self.state["best_window"] = max(self.state["best_window"], sum(window))