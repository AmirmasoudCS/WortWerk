import math
from datetime import datetime

SECONDS_PER_DAY = 86_400

WORD_STATUSES = ("new", "learning", "weak", "mastered")


def word_status(stats: dict | None) -> str:
    """Return a word's status from the user's answers to it.

    A word is new until it was answered once. After that it is mastered
    (the last answers were all correct), weak (answered wrongly at least
    once and not mastered yet, the same words as weak-word practice) or
    learning (answered, but never wrongly and not mastered yet).
    """

    if stats is None:
        return "new"

    if stats["mastered"]:
        return "mastered"

    if stats["correct"] < stats["attempts"]:
        return "weak"

    return "learning"


def days_until_due(state: dict | None, now: datetime) -> int | None:
    """Return the days until a word is due again.

    0 means due now, None means the word was never answered. Part of
    a day counts as a full day, so 1 means "within a day".
    """

    if state is None:
        return None

    remaining = (state["due_at"] - now).total_seconds()

    if remaining <= 0:
        return 0

    return math.ceil(remaining / SECONDS_PER_DAY)


def build_word_list(
    words,
    stats: dict[int, dict],
    schedule: dict[int, dict],
    now: datetime,
) -> list[dict]:
    """Combine vocabulary rows with one user's progress on each word."""

    word_list = []

    for word in words:
        word_stats = stats.get(word["id"])

        word_list.append(
            {
                "word_id": word["id"],
                "german": word["german"],
                "article": word["article"],
                "level": word["level"],
                "status": word_status(word_stats),
                "attempts": word_stats["attempts"] if word_stats else 0,
                "correct": word_stats["correct"] if word_stats else 0,
                "due_in_days": days_until_due(
                    schedule.get(word["id"]),
                    now,
                ),
            }
        )

    return word_list