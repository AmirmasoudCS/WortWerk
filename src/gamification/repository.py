from src.database.database import Database
from src.gamification.achievements import (
    ACHIEVEMENTS,
    GROUPS,
    brief,
    build_snapshot,
    evaluate,
)
from src.gamification.cosmetics import (
    COSMETICS,
    COSMETICS_BY_ID,
    brief as cosmetic_brief,
    describe_items,
    resolve_active,
    unlocked_cosmetics,
)
from src.gamification.daily import DailyRepository
from src.gamification.levels import level_for_points, level_progress
from src.gamification.points import replay_points
from src.gamification.rules import POINT_RULES


EQUIPPABLE = ("title", "emblem", "banner")


class UnknownCosmeticError(Exception):
    """Raised when a cosmetic does not exist or is of the wrong kind."""


class CosmeticLockedError(Exception):
    """Raised when a cosmetic is not unlocked yet."""


class GamificationRepository:
    """Works out a user's points, level and achievements from their history."""

    def __init__(self, db: Database):
        self.db = db

    def get_summary(self, user_id: int) -> dict:
        """Return the user's points, level, progress and point sources."""

        attempts, rounds, _ = self._load(user_id)
        replay = replay_points(attempts, rounds)

        return {
            "points": replay["total"],
            **level_progress(replay["total"]),
            "breakdown": replay["breakdown"],
            "rules": POINT_RULES,
        }

    def get_answer_award(self, user_id: int) -> dict:
        """Return the points the user's latest answer earned."""

        attempts, rounds, _ = self._load(user_id)
        replay = replay_points(attempts, rounds)
        latest = replay["answers"][-1] if replay["answers"] else None

        return self._award(replay["total"], latest)

    def get_round_award(self, user_id: int) -> dict:
        """Return the points the user's latest finished round earned."""

        attempts, rounds, _ = self._load(user_id)
        replay = replay_points(attempts, rounds)
        latest = replay["rounds"][-1] if replay["rounds"] else None

        return self._award(replay["total"], latest)

    def award_answer(self, user_id: int) -> dict:
        """Return what the latest answer earned, with the achievements it unlocked.

        Achievements reached by the earlier history are saved quietly;
        only those that this answer made reachable are reported.
        """

        DailyRepository(self.db).claim_quests(user_id)
        attempts, rounds, words = self._load(user_id)
        replay, results = self._evaluate(attempts, rounds, words)
        _, before = self._evaluate(attempts[:-1], rounds, words)

        latest = replay["answers"][-1] if replay["answers"] else None
        award = self._award(replay["total"], latest)
        award["achievements"] = self._announce(user_id, results, before)
        award["cosmetics"] = self._new_cosmetics(
            user_id,
            replay["total"],
            award["points_earned"],
            award["achievements"],
        )

        return award

    def award_round(self, user_id: int) -> dict:
        """Return what the latest finished round earned, with new achievements."""

        attempts, rounds, words = self._load(user_id)
        replay, results = self._evaluate(attempts, rounds, words)
        _, before = self._evaluate(attempts, rounds[:-1], words)

        latest = replay["rounds"][-1] if replay["rounds"] else None
        award = self._award(replay["total"], latest)
        award["achievements"] = self._announce(user_id, results, before)
        award["cosmetics"] = self._new_cosmetics(
            user_id,
            replay["total"],
            award["points_earned"],
            award["achievements"],
        )

        return award

    def get_cosmetics(self, user_id: int) -> dict:
        """Return the whole collection, what is chosen and what is shown."""

        unlocked = self._unlocked_cosmetics(user_id)
        equipped = self._equipped(user_id)

        return {
            "items": describe_items(unlocked),
            "equipped": equipped,
            "active": resolve_active(equipped, unlocked),
        }

    def set_cosmetics(self, user_id: int, changes: dict) -> dict:
        """Choose a title, emblem and/or banner (None clears the choice).

        Everything is checked before anything is saved.
        """

        unlocked = self._unlocked_cosmetics(user_id)
        equipped = self._equipped(user_id)

        for kind, cosmetic_id in changes.items():
            if kind not in EQUIPPABLE:
                raise UnknownCosmeticError(
                    f"Only a title, emblem or banner can be chosen, not a {kind}."
                )

            if cosmetic_id is not None:
                cosmetic = COSMETICS_BY_ID.get(cosmetic_id)

                if cosmetic is None or cosmetic["type"] != kind:
                    raise UnknownCosmeticError(f"There is no {kind} called {cosmetic_id}.")

                if cosmetic_id not in unlocked:
                    raise CosmeticLockedError(f"{cosmetic['name']} is not unlocked yet.")

            equipped[kind] = cosmetic_id

        self.db.execute(
            """
            INSERT INTO user_cosmetics
                (user_id, title_id, emblem_id, banner_id)
            VALUES (?, ?, ?, ?)
            ON CONFLICT (user_id) DO UPDATE SET
                title_id = excluded.title_id,
                emblem_id = excluded.emblem_id,
                banner_id = excluded.banner_id
            """,
            (user_id, equipped["title"], equipped["emblem"], equipped["banner"]),
        )

        return self.get_cosmetics(user_id)

    def get_achievements(self, user_id: int) -> dict:
        """Return every achievement with the user's progress on it.

        Anything the user's history already reaches is saved first, so an
        unlock is never lost and never revoked.
        """

        attempts, rounds, words = self._load(user_id)
        _, results = self._evaluate(attempts, rounds, words)

        self._store(user_id, results)
        unlocked_at = self._unlock_times(user_id)

        achievements = []

        for achievement in ACHIEVEMENTS:
            result = results[achievement["id"]]
            unlocked_time = unlocked_at.get(achievement["id"])

            achievements.append(
                {
                    **brief(achievement),
                    "unit": achievement["unit"],
                    "unlocked": unlocked_time is not None,
                    "unlocked_at": unlocked_time,
                    "value": result["value"],
                    "target": result["target"],
                }
            )

        return {
            "groups": GROUPS,
            "unlocked": sum(1 for item in achievements if item["unlocked"]),
            "total": len(achievements),
            "achievements": achievements,
        }

    def _load(self, user_id: int):
        """Read the user's answers and rounds (oldest first) and the words."""

        attempts = self.db.fetch_all(
            """
            SELECT id, word_id, is_correct, created_at, (
                SELECT SUM(points) FROM user_quest_rewards AS reward
                WHERE reward.user_id = article_attempts.user_id
                    AND reward.attempt_id = article_attempts.id
            ) AS quest_points
            FROM article_attempts
            WHERE user_id = ?
            ORDER BY id ASC
            """,
            (user_id,),
        )

        rounds = self.db.fetch_all(
            """
            SELECT id, total, correct
            FROM practice_rounds
            WHERE user_id = ?
            ORDER BY id ASC
            """,
            (user_id,),
        )

        words = self.db.fetch_all("SELECT id, article, level FROM vocabulary")

        days = DailyRepository(self.db).local_days(user_id, attempts)
        attempts = [
            {**dict(attempt), "day": day} for attempt, day in zip(attempts, days)
        ]

        return attempts, rounds, words

    @staticmethod
    def _evaluate(attempts, rounds, words):
        """Replay a history and check the achievements against it."""

        replay = replay_points(attempts, rounds)
        snapshot = build_snapshot(replay, attempts, rounds, words, replay["total"])

        return replay, evaluate(snapshot)

    def _stored_ids(self, user_id: int) -> set[str]:
        """Return the ids of the achievements the user has unlocked."""

        return {
            row["achievement_id"]
            for row in self.db.fetch_all(
                "SELECT achievement_id FROM user_achievements WHERE user_id = ?",
                (user_id,),
            )
        }

    def _unlocked_cosmetics(self, user_id: int) -> set[str]:
        """Return the cosmetics the user's level and achievements unlock.

        The achievements are saved first, like when the list is opened.
        """

        attempts, rounds, words = self._load(user_id)
        replay, results = self._evaluate(attempts, rounds, words)

        self._store(user_id, results)

        return unlocked_cosmetics(
            level_for_points(replay["total"]),
            self._stored_ids(user_id),
        )

    def _equipped(self, user_id: int) -> dict:
        """Return what the user has chosen (None means nothing chosen)."""

        row = self.db.fetch_one(
            """
            SELECT title_id, emblem_id, banner_id
            FROM user_cosmetics
            WHERE user_id = ?
            """,
            (user_id,),
        )

        if row is None:
            return {"title": None, "emblem": None, "banner": None}

        return {
            "title": row["title_id"],
            "emblem": row["emblem_id"],
            "banner": row["banner_id"],
        }

    def _new_cosmetics(
        self,
        user_id: int,
        total: int,
        earned: int,
        announced: list[dict],
    ) -> list[dict]:
        """Return the cosmetics that the latest answer or round unlocked."""

        stored = self._stored_ids(user_id)
        announced_ids = {achievement["id"] for achievement in announced}

        before = unlocked_cosmetics(
            level_for_points(total - earned),
            stored - announced_ids,
        )
        after = unlocked_cosmetics(level_for_points(total), stored)

        return [
            cosmetic_brief(cosmetic)
            for cosmetic in COSMETICS
            if cosmetic["id"] in after - before
        ]

    def _store(self, user_id: int, results: dict) -> set[str]:
        """Save the achievements that are reached; return the new ones."""

        stored = self._stored_ids(user_id)

        new = {
            achievement_id
            for achievement_id, result in results.items()
            if result["unlocked"] and achievement_id not in stored
        }

        for achievement_id in sorted(new):
            self.db.execute(
                """
                INSERT INTO user_achievements (user_id, achievement_id)
                VALUES (?, ?)
                ON CONFLICT DO NOTHING
                """,
                (user_id, achievement_id),
            )

        return new

    def _announce(self, user_id: int, results: dict, before: dict) -> list[dict]:
        """Save the reached achievements; return those that are new news.

        An achievement counts as news when it was not yet reached before
        the latest answer or round.
        """

        new = self._store(user_id, results)

        return [
            brief(achievement)
            for achievement in ACHIEVEMENTS
            if achievement["id"] in new and not before[achievement["id"]]["unlocked"]
        ]

    def _unlock_times(self, user_id: int) -> dict[str, str]:
        """Return when each saved achievement was unlocked (UTC, ISO format)."""

        rows = self.db.fetch_all(
            """
            SELECT achievement_id, unlocked_at
            FROM user_achievements
            WHERE user_id = ?
            """,
            (user_id,),
        )

        return {
            row["achievement_id"]: row["unlocked_at"].replace(" ", "T") + "Z"
            for row in rows
        }

    @staticmethod
    def _award(total: int, entry: dict | None) -> dict:
        """Describe one award: its points, the new total and any level up."""

        earned = entry["points"] if entry else 0
        parts = entry["parts"] if entry else {}

        return {
            "points_earned": earned,
            "parts": parts,
            "points_total": total,
            "level": level_for_points(total),
            "leveled_up": level_for_points(total - earned) < level_for_points(total),
        }