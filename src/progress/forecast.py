from collections.abc import Iterable
from datetime import datetime

from src.progress.word_list import days_until_due

FORECAST_DAYS = 7


def build_forecast(
    states: Iterable[dict],
    total_words: int,
    now: datetime,
    days: int = FORECAST_DAYS,
) -> dict:
    """Count the reviews that are due now and in each of the next days.

    The days are rolling 24-hour steps from now, not calendar days, so
    the forecast does not depend on the user's time zone. Day 1 holds
    the words that become due within the next 24 hours, day 2 the next
    24 hours after that, and so on. Words due later than the last day
    are counted separately, and words never answered are "new".
    """

    states = list(states)

    due_now = 0
    per_day = [0] * days
    later = 0

    for state in states:
        waiting = days_until_due(state, now)

        if waiting == 0:
            due_now += 1
        elif waiting <= days:
            per_day[waiting - 1] += 1
        else:
            later += 1

    return {
        "due_now": due_now,
        "days": per_day,
        "later": later,
        "new_words": max(0, total_words - len(states)),
    }