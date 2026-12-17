from datetime import date, datetime, timedelta, timezone

import pytest

from src.gamification.daily import DailyRepository, InvalidDailySettingError, streaks
from tests.helpers import add_attempt


TODAY = date(2026, 12, 17)


def days_ago(*numbers: int) -> set[date]:
    """Return the dates that many days before TODAY."""

    return {TODAY - timedelta(days=number) for number in numbers}


@pytest.mark.parametrize(
    ("practised", "expected"),
    [
        ((), (0, 0)),
        ((0, 1, 2), (3, 3)),
        ((1, 2), (2, 2)),
        ((0, 2, 3), (3, 3)),
        ((0, 3, 4), (1, 2)),
        ((0, 2, 4), (1, 2)),
        ((0, 2, 3, 4, 5, 6, 7, 8, 10), (9, 9)),
    ],
)
def test_streaks(practised, expected):
    """One missed day per week is forgiven and rest days are not counted."""

    assert streaks(days_ago(*practised), TODAY) == expected


def test_today_follows_the_time_zone(db, user_id, words):
    """An answer late in the UTC day belongs to the next day further east."""

    daily = DailyRepository(db)
    word_id = db.fetch_one("SELECT id FROM vocabulary")["id"]
    add_attempt(db, user_id, word_id, True, "2026-12-16 22:00:00")
    now = datetime(2026, 12, 17, 9, tzinfo=timezone.utc)

    assert daily.get_daily(user_id, now)["answered_today"] == 0

    daily.update_settings(user_id, timezone_name="Asia/Tehran")

    assert daily.get_daily(user_id, now)["answered_today"] == 1


def test_settings_are_kept_per_user(db, user_id, other_user_id):
    """Changing one setting keeps the other and leaves other users alone."""

    daily = DailyRepository(db)
    daily.update_settings(user_id, daily_goal=30)
    daily.update_settings(user_id, timezone_name="Europe/Berlin")

    assert daily.get_daily(user_id)["daily_goal"] == 30
    assert daily.get_daily(other_user_id)["daily_goal"] == 10


@pytest.mark.parametrize("change", [{"daily_goal": 15}, {"timezone_name": "Mars/Base"}])
def test_invalid_settings_are_rejected(db, user_id, change):
    """Unknown time zones and goals are refused."""

    with pytest.raises(InvalidDailySettingError):
        DailyRepository(db).update_settings(user_id, **change)