from datetime import date, datetime, timedelta, timezone

import pytest

from src.gamification.daily import DailyRepository, InvalidDailySettingError, streaks
from src.gamification.repository import GamificationRepository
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


def answer(db, user_id: int, count: int, day: str) -> None:
    """Add correct answers to the first word on the given day."""

    word_id = db.fetch_one("SELECT id FROM vocabulary")["id"]

    for minute in range(count):
        add_attempt(db, user_id, word_id, True, f"{day} 10:{minute:02d}:00")


def test_quests_pay_once_a_day(db, user_id, other_user_id, words):
    """A completed quest adds points once and only for its owner."""

    gamification = GamificationRepository(db)
    answer(db, user_id, 15, "2026-12-17")

    first = gamification.award_answer(user_id)
    total = first["points_total"]

    assert first["parts"]["quests"] == 10
    assert gamification.award_answer(user_id)["points_total"] == total
    assert gamification.get_summary(user_id)["breakdown"]["quests"] == 10
    assert gamification.get_summary(other_user_id)["points"] == 0


def test_quest_points_survive_a_time_zone_change(db, user_id, words):
    """Changing the time zone never takes quest points away."""

    gamification = GamificationRepository(db)
    answer(db, user_id, 15, "2026-12-17")
    total = gamification.award_answer(user_id)["points_total"]
    DailyRepository(db).update_settings(user_id, timezone_name="Pacific/Auckland")

    assert gamification.award_answer(user_id)["points_total"] == total


def test_streak_achievement(db, user_id, words):
    """Three practised days in a row unlock the first streak achievement."""

    for day in ("2026-12-14", "2026-12-15", "2026-12-16"):
        answer(db, user_id, 1, day)

    achievements = GamificationRepository(db).get_achievements(user_id)["achievements"]
    unlocked = {item["id"] for item in achievements if item["unlocked"]}

    assert "streak_3" in unlocked
    assert "streak_7" not in unlocked


def test_weekly_quest_pays_once_a_week(db, user_id, words):
    """Practising on four days of a week pays the weekly reward once."""

    gamification = GamificationRepository(db)

    for day in ("2026-12-14", "2026-12-15", "2026-12-16"):
        answer(db, user_id, 1, day)
        assert "quests" not in gamification.award_answer(user_id)["parts"]

    answer(db, user_id, 1, "2026-12-17")

    assert gamification.award_answer(user_id)["parts"]["quests"] == 15

    answer(db, user_id, 1, "2026-12-18")

    assert "quests" not in gamification.award_answer(user_id)["parts"]


def test_time_left(db, user_id):
    """The day ends at local midnight and the week on Monday."""

    daily = DailyRepository(db).get_daily(
        user_id,
        datetime(2026, 12, 17, 23, 0, tzinfo=timezone.utc),
    )

    assert daily["day_seconds_left"] == 3600
    assert daily["week_seconds_left"] == 3600 + 3 * 86400