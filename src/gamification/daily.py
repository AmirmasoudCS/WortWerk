import json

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
from src.gamification.engine import STATE_VERSION, PointsEngine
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

        engine = self.sync(user_id)["engine"]

        return {
            "points": engine.total,
            **level_progress(engine.total),
            "breakdown": dict(engine.state["breakdown"]),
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

        synced = self.sync(user_id)
        engine = synced["engine"]
        claimed = DailyRepository(self.db).claim_quests(user_id)

        if claimed:
            self._add_quest_points(user_id, engine, claimed)

        words = self._words()
        results = evaluate(engine.snapshot(words))
        earlier = synced["before_answer"] or engine
        before = evaluate(earlier.snapshot(words))

        award = self._award(engine.total, engine.state["last_answer"])
        award["achievements"] = self._announce(user_id, results, before)
        award["cosmetics"] = self._new_cosmetics(
            user_id,
            engine.total,
            award["points_earned"],
            award["achievements"],
        )

        return award

    def award_round(self, user_id: int) -> dict:
        """Return what the latest finished round earned, with new achievements."""

        synced = self.sync(user_id)
        engine = synced["engine"]
        words = self._words()
        results = evaluate(engine.snapshot(words))
        earlier = synced["before_round"] or engine
        before = evaluate(earlier.snapshot(words))

        award = self._award(engine.total, engine.state["last_round"])
        award["achievements"] = self._announce(user_id, results, before)
        award["cosmetics"] = self._new_cosmetics(
            user_id,
            engine.total,
            award["points_earned"],
            award["achievements"],
        )

        return award

    def sync(self, user_id: int) -> dict:
        """Bring the user's saved points state up to date and return it.

        Only the answers and rounds after the saved state are applied. A
        user without a saved state, or with one from an older version of
        the rules, is rebuilt from the whole history once.
        """

        row = self.db.fetch_one(
            "SELECT version, state FROM user_points_state WHERE user_id = ?",
            (user_id,),
        )
        rebuilding = row is None or row["version"] != STATE_VERSION
        engine = PointsEngine() if rebuilding else PointsEngine(json.loads(row["state"]))

        attempts, rounds = self._load_after(
            user_id,
            engine.state["last_attempt_id"],
            engine.state["last_round_id"],
        )
        before_answer = before_round = None
        ledger = []

        for index, attempt in enumerate(attempts):
            if index == len(attempts) - 1:
                before_answer = engine.copy()

            entry = engine.apply_attempt(attempt)
            ledger.append((attempt["id"], user_id, json.dumps(entry["parts"])))

        for index, round_row in enumerate(rounds):
            if index == len(rounds) - 1:
                before_round = engine.copy()

            engine.apply_round(round_row)

        if rebuilding or attempts or rounds:
            if rebuilding:
                self.db.execute("DELETE FROM answer_awards WHERE user_id = ?", (user_id,))

            self.db.execute_many(
                """
                INSERT INTO answer_awards (attempt_id, user_id, parts)
                VALUES (?, ?, ?)
                ON CONFLICT (attempt_id) DO UPDATE SET parts = excluded.parts
                """,
                ledger,
            )
            self._save_state(user_id, engine)

        return {"engine": engine, "before_answer": before_answer, "before_round": before_round}

    def _save_state(self, user_id: int, engine: PointsEngine) -> None:
        """Store the engine's state."""

        self.db.execute(
            """
            INSERT INTO user_points_state (user_id, version, state)
            VALUES (?, ?, ?)
            ON CONFLICT (user_id) DO UPDATE SET
                version = excluded.version,
                state = excluded.state,
                updated_at = to_char(timezone('utc', clock_timestamp()), 'YYYY-MM-DD HH24:MI:SS')
            """,
            (user_id, STATE_VERSION, json.dumps(engine.state)),
        )

    def _add_quest_points(self, user_id: int, engine: PointsEngine, points: int) -> None:
        """Add the points of a quest that was just completed."""

        engine.add_quest_points(points)
        attempt_id = engine.state["last_attempt_id"]
        row = self.db.fetch_one(
            "SELECT parts FROM answer_awards WHERE attempt_id = ?",
            (attempt_id,),
        )
        parts = json.loads(row["parts"]) if row else {}
        parts["quests"] = parts.get("quests", 0) + points

        self.db.execute(
            """
            INSERT INTO answer_awards (attempt_id, user_id, parts)
            VALUES (?, ?, ?)
            ON CONFLICT (attempt_id) DO UPDATE SET parts = excluded.parts
            """,
            (attempt_id, user_id, json.dumps(parts)),
        )
        self._save_state(user_id, engine)

    def _words(self):
        """Return the vocabulary rows the achievements need."""

        return self.db.fetch_all("SELECT id, article, level FROM vocabulary")

    def _load_after(self, user_id: int, attempt_id: int, round_id: int):
        """Read the answers and rounds after the given ids (oldest first)."""

        attempts = self.db.fetch_all(
            """
            SELECT id, word_id, is_correct, created_at, (
                SELECT SUM(points) FROM user_quest_rewards AS reward
                WHERE reward.user_id = article_attempts.user_id
                    AND reward.attempt_id = article_attempts.id
            ) AS quest_points
            FROM article_attempts
            WHERE user_id = ? AND id > ?
            ORDER BY id ASC
            """,
            (user_id, attempt_id),
        )
        rounds = self.db.fetch_all(
            """
            SELECT id, total, correct
            FROM practice_rounds
            WHERE user_id = ? AND id > ?
            ORDER BY id ASC
            """,
            (user_id, round_id),
        )
        days = DailyRepository(self.db).local_days(user_id, attempts)
        attempts = [
            {**dict(attempt), "day": day} for attempt, day in zip(attempts, days)
        ]

        return attempts, rounds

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

        engine = self.sync(user_id)["engine"]
        results = evaluate(engine.snapshot(self._words()))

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