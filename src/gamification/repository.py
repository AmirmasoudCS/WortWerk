from src.database.database import Database
from src.gamification.levels import level_for_points, level_progress
from src.gamification.points import replay_points
from src.gamification.rules import POINT_RULES


class GamificationRepository:
    """Works out a user's points and level from their practice history."""

    def __init__(self, db: Database):
        self.db = db

    def get_summary(self, user_id: int) -> dict:
        """Return the user's points, level, progress and point sources."""

        replay = self._replay(user_id)

        return {
            "points": replay["total"],
            **level_progress(replay["total"]),
            "breakdown": replay["breakdown"],
            "rules": POINT_RULES,
        }

    def get_answer_award(self, user_id: int) -> dict:
        """Return what the user's latest answer earned."""

        replay = self._replay(user_id)
        latest = replay["answers"][-1] if replay["answers"] else None

        return self._award(replay["total"], latest)

    def get_round_award(self, user_id: int) -> dict:
        """Return what the user's latest finished round earned."""

        replay = self._replay(user_id)
        latest = replay["rounds"][-1] if replay["rounds"] else None

        return self._award(replay["total"], latest)

    def _replay(self, user_id: int) -> dict:
        """Replay all of the user's answers and rounds."""

        attempts = self.db.fetch_all(
            """
            SELECT id, word_id, is_correct, created_at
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

        return replay_points(attempts, rounds)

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