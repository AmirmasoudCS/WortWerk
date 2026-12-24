from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from src.database.database import Database
from src.progress.srs import TIMESTAMP_FORMAT
from src.gamification.rules import (
    DAILY_QUESTS,
    QUEST_POINTS,
    WEEKLY_QUEST_POINTS,
    WEEKLY_QUESTS,
)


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

    def local_days(self, user_id: int, attempts) -> list[date]:
        """Return the local date of each attempt in the user's time zone."""

        row = self._settings(user_id)
        zone = ZoneInfo((row["timezone"] if row else None) or "UTC")

        return [
            datetime.fromisoformat(attempt["created_at"])
            .replace(tzinfo=timezone.utc)
            .astimezone(zone)
            .date()
            for attempt in attempts
        ]

    def claim_quests(self, user_id: int) -> int:
        """Store the reward of each quest completed on the latest answer's day.

        A quest is only paid for a day after its last paid day, so moving
        between time zones cannot pay it twice. Returns the points paid now.
        Only the last few days of answers are read.
        """

        latest = self.db.fetch_one(
            "SELECT created_at FROM article_attempts WHERE user_id = ? ORDER BY id DESC LIMIT 1",
            (user_id,),
        )

        if latest is None:
            return 0

        anchor = datetime.strptime(latest["created_at"], TIMESTAMP_FORMAT)
        attempts = self._recent_attempts(user_id, anchor)
        days = self.local_days(user_id, attempts)
        today = days[-1]
        paid_now = 0

        for quests, start, reward in self._periods(today):
            values = self._quest_values(attempts, days, start, today)

            for quest_id, _, target in quests:
                last = self.db.fetch_one(
                    """
                    SELECT MAX(day) AS day FROM user_quest_rewards
                    WHERE user_id = ? AND quest_id = ?
                    """,
                    (user_id, quest_id),
                )["day"]

                if values[quest_id] < target or (last and last >= start.isoformat()):
                    continue

                self.db.execute(
                    """
                    INSERT INTO user_quest_rewards
                        (user_id, quest_id, day, attempt_id, points)
                    VALUES (?, ?, ?, ?, ?)
                    """,
                    (user_id, quest_id, start.isoformat(), attempts[-1]["id"], reward),
                )
                paid_now += reward

        return paid_now

    def get_daily(self, user_id: int, now: datetime | None = None) -> dict:
        """Return the settings, today's progress and the streaks."""

        row = self._settings(user_id)
        zone_name = row["timezone"] if row else None
        goal = row["daily_goal"] if row else DEFAULT_GOAL
        zone = ZoneInfo(zone_name or "UTC")
        today = (now or datetime.now(timezone.utc)).astimezone(zone).date()

        current_time = now or datetime.now(timezone.utc)
        attempts = self._recent_attempts(user_id, current_time.replace(tzinfo=None))
        days = self.local_days(user_id, attempts)
        daily_quests, weekly_quests = (
            self._describe(user_id, attempts, days, today, period)
            for period in self._periods(today)
        )
        week_start = today - timedelta(days=today.weekday())

        current, best = streaks(self._all_days(user_id, zone_name or "UTC"), today)

        return {
            "timezone": zone_name,
            "daily_goal": goal,
            "goals": list(DAILY_GOALS),
            "answered_today": days.count(today),
            "streak": current,
            "best_streak": best,
            "quests": daily_quests,
            "weekly_quests": weekly_quests,
            "day_seconds_left": self._seconds_until(
                today + timedelta(days=1), zone, current_time
            ),
            "week_seconds_left": self._seconds_until(
                week_start + timedelta(days=7), zone, current_time
            ),
        }

    @staticmethod
    def _periods(today: date) -> tuple:
        """Return the quests, first day and reward of today and this week."""

        return (
            (DAILY_QUESTS, today, QUEST_POINTS),
            (WEEKLY_QUESTS, today - timedelta(days=today.weekday()), WEEKLY_QUEST_POINTS),
        )

    @staticmethod
    def _seconds_until(day: date, zone: ZoneInfo, now: datetime) -> int:
        """Return the seconds from now until the given local day starts."""

        start = datetime.combine(day, time(), zone).astimezone(timezone.utc)

        return int((start - now).total_seconds())

    def _describe(self, user_id: int, attempts, days, today: date, period) -> list[dict]:
        """Return the progress of each quest of one period."""

        quests, start, reward = period
        values = self._quest_values(attempts, days, start, today)
        paid = {
            row["quest_id"]
            for row in self.db.fetch_all(
                "SELECT quest_id FROM user_quest_rewards WHERE user_id = ? AND day = ?",
                (user_id, start.isoformat()),
            )
        }

        return [
            {
                "id": quest_id,
                "name": name,
                "target": target,
                "value": target if quest_id in paid else min(values[quest_id], target),
                "done": quest_id in paid,
                "points": reward,
            }
            for quest_id, name, target in quests
        ]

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
            INSERT INTO user_daily_settings (user_id, timezone, daily_goal)
            VALUES (?, ?, ?)
            ON CONFLICT (user_id) DO UPDATE SET
                timezone = excluded.timezone,
                daily_goal = excluded.daily_goal
            """,
            (
                user_id,
                timezone_name or (row["timezone"] if row else None),
                daily_goal or (row["daily_goal"] if row else DEFAULT_GOAL),
            ),
        )

        return self.get_daily(user_id)

    def _recent_attempts(self, user_id: int, anchor: datetime):
        """Return the answers of the last 9 days before anchor, oldest first.

        That reaches back to the start of the current week in any time
        zone. Each row says whether the answer was a review (from the
        saved awards), which the review quests count.
        """

        cutoff = (anchor - timedelta(days=9)).strftime(TIMESTAMP_FORMAT)

        return self.db.fetch_all(
            """
            SELECT a.id, a.word_id, a.is_correct, a.created_at,
                (l.parts::jsonb ->> 'reviews') IS NOT NULL AS review
            FROM article_attempts AS a
            LEFT JOIN answer_awards AS l ON l.attempt_id = a.id
            WHERE a.user_id = ? AND a.created_at >= ?
            ORDER BY a.id ASC
            """,
            (user_id, cutoff),
        )

    def _all_days(self, user_id: int, zone_name: str) -> set[date]:
        """Return every local day on which the user answered something."""

        rows = self.db.fetch_all(
            """
            SELECT DISTINCT
                ((created_at::timestamp AT TIME ZONE 'UTC') AT TIME ZONE ?)::date AS day
            FROM article_attempts
            WHERE user_id = ?
            """,
            (zone_name, user_id),
        )

        return {row["day"] for row in rows}

    @staticmethod
    def _quest_values(attempts, days: list[date], start: date, end: date) -> dict[str, int]:
        """Return how far each quest has got between the two days."""

        answers = reviews = run = best_run = 0

        for attempt, day in zip(attempts, days):
            if not start <= day <= end:
                continue

            answers += 1
            reviews += bool(attempt["review"])
            run = run + 1 if attempt["is_correct"] else 0
            best_run = max(best_run, run)

        return {
            "answers": answers,
            "reviews": reviews,
            "in_a_row": best_run,
            "week_days": len({day for day in days if start <= day <= end}),
            "week_answers": answers,
            "week_reviews": reviews,
        }

    def _settings(self, user_id: int):
        """Return the stored settings row, if any."""

        return self.db.fetch_one(
            "SELECT timezone, daily_goal FROM user_daily_settings WHERE user_id = ?",
            (user_id,),
        )