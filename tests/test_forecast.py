from datetime import datetime, timedelta

from src.progress.forecast import FORECAST_DAYS, build_forecast
from tests.helpers import add_attempt, timestamp_ago

NOW = datetime(2026, 12, 10, 12, 0, 0)


def due_in(**offset) -> dict:
    return {"box": 1, "due_at": NOW + timedelta(**offset)}


def test_nothing_is_due_without_any_answers():
    assert build_forecast([], 10, NOW) == {
        "due_now": 0,
        "days": [0] * FORECAST_DAYS,
        "later": 0,
        "new_words": 10,
    }


def test_words_that_are_due_or_overdue_count_as_due_now():
    forecast = build_forecast(
        [due_in(), due_in(days=-3), due_in(seconds=-1)],
        3,
        NOW,
    )

    assert forecast["due_now"] == 3
    assert sum(forecast["days"]) == 0


def test_words_are_counted_in_24_hour_steps():
    forecast = build_forecast(
        [
            due_in(hours=1),
            due_in(hours=24),
            due_in(hours=25),
            due_in(days=3, hours=1),
            due_in(days=7),
        ],
        5,
        NOW,
    )

    assert forecast["days"] == [2, 1, 0, 1, 0, 0, 1]
    assert forecast["due_now"] == 0
    assert forecast["later"] == 0


def test_words_due_after_the_last_day_are_later():
    forecast = build_forecast(
        [due_in(days=7, seconds=1), due_in(days=30)],
        2,
        NOW,
    )

    assert forecast["days"] == [0] * FORECAST_DAYS
    assert forecast["later"] == 2


def test_new_words_are_the_words_never_answered():
    forecast = build_forecast([due_in(hours=2), due_in(days=2)], 10, NOW)

    assert forecast["new_words"] == 8


def test_new_words_never_go_below_zero():
    assert build_forecast([due_in(), due_in()], 1, NOW)["new_words"] == 0


def test_every_scheduled_word_is_counted_once():
    states = [due_in(days=offset) for offset in (-2, 0, 1, 2, 5, 9, 40)]

    forecast = build_forecast(states, 7, NOW)

    assert (
        forecast["due_now"] + sum(forecast["days"]) + forecast["later"]
        == len(states)
    )


def test_the_number_of_days_can_be_changed():
    forecast = build_forecast([due_in(days=2), due_in(days=4)], 2, NOW, days=3)

    assert forecast["days"] == [0, 1, 0]
    assert forecast["later"] == 1


def test_accepts_the_values_of_a_dict():
    schedule = {1: due_in(hours=3), 2: due_in(days=2)}

    forecast = build_forecast(schedule.values(), 4, NOW)

    assert forecast["days"][0] == 1
    assert forecast["days"][1] == 1


def test_repository_forecast_for_a_new_user(progress, words, user_id):
    forecast = progress.get_forecast(user_id)

    assert forecast["due_now"] == 0
    assert forecast["days"] == [0] * FORECAST_DAYS
    assert forecast["later"] == 0
    assert forecast["new_words"] == len(words)


def test_repository_forecast_follows_the_answers(db, progress, words, user_id):
    add_attempt(db, user_id, words["Hund"], False, timestamp_ago(days=1))
    add_attempt(db, user_id, words["Katze"], True, timestamp_ago(days=5))
    add_attempt(db, user_id, words["Katze"], True, timestamp_ago(days=2))
    add_attempt(db, user_id, words["Haus"], True, timestamp_ago(hours=1))

    forecast = progress.get_forecast(user_id)

    assert forecast["due_now"] == 1
    assert forecast["days"][0] == 2
    assert sum(forecast["days"]) == 2
    assert forecast["later"] == 0
    assert forecast["new_words"] == len(words) - 3


def test_repository_forecast_is_separate_for_each_user(
    db,
    progress,
    words,
    user_id,
    other_user_id,
):
    add_attempt(db, user_id, words["Hund"], False)

    forecast = progress.get_forecast(other_user_id)

    assert forecast["due_now"] == 0
    assert forecast["new_words"] == len(words)