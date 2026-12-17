from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from src.database.database import Database


DAILY_GOALS = (10, 20, 30)
DEFAULT_GOAL = 10

# One missed day is forgiven if no other was forgiven in the days before it.
REST_WINDOW_DAYS = 7


class InvalidDailySettingError(ValueError):
    """Raised when a time zone or daily goal is not allowed."""


def streaks(days: set[date], today: date) -> tuple[int, int]:
    """Return the current and best streak, counted in practised days."""

    current = best = 0
    rested: date | None = None
    day = min(days, default=today)

    while day <= today:
        if day in days:
            current += 1
            best = max(best, current)
        elif day < today and current:
            if rested is None or (day - rested).days >= REST_WINDOW_DAYS:
                rested = day
            else:
                current, rested = 0, None
        day += timedelta(days=1)

    return current, best


class DailyRepository:
    """Daily goal, streaks and time zone of a user."""

    def __init__(self, db: Database):
        self.db = db

    def get_daily(self, user_id: int, now: datetime | None = None) -> dict:
        """Return the settings, today's progress and the streaks."""

        row = self._settings(user_id)
        zone_name = row["timezone"] if row else None
        goal = row["daily_goal"] if row else DEFAULT_GOAL
        zone = ZoneInfo(zone_name or "UTC")
        today = (now or datetime.now(timezone.utc)).astimezone(zone).date()

        attempts = self.db.fetch_all(
            "SELECT created_at FROM article_attempts WHERE user_id = ?",
            (user_id,),
        )
        days = [
            datetime.fromisoformat(attempt["created_at"])
            .replace(tzinfo=timezone.utc)
            .astimezone(zone)
            .date()
            for attempt in attempts
        ]
        current, best = streaks(set(days), today)

        return {
            "timezone": zone_name,
            "daily_goal": goal,
            "goals": list(DAILY_GOALS),
            "answered_today": days.count(today),
            "streak": current,
            "best_streak": best,
        }

    def update_settings(
        self,
        user_id: int,
        timezone_name: str | None = None,
        daily_goal: int | None = None,
    ) -> dict:
        """Save the given settings and return the new daily state."""

        row = self._settings(user_id)

        if timezone_name is not None:
            try:
                ZoneInfo(timezone_name)
            except (KeyError, ValueError, OSError) as error:
                raise InvalidDailySettingError("Unknown time zone.") from error

        if daily_goal is not None and daily_goal not in DAILY_GOALS:
            raise InvalidDailySettingError("The daily goal must be 10, 20 or 30.")

        self.db.execute(
            """
            INSERT OR REPLACE INTO user_daily_settings (user_id, timezone, daily_goal)
            VALUES (?, ?, ?)
            """,
            (
                user_id,
                timezone_name or (row["timezone"] if row else None),
                daily_goal or (row["daily_goal"] if row else DEFAULT_GOAL),
            ),
        )

        return self.get_daily(user_id)

    def _settings(self, user_id: int):
        """Return the stored settings row, if any."""

        return self.db.fetch_one(
            "SELECT timezone, daily_goal FROM user_daily_settings WHERE user_id = ?",
            (user_id,),
        )