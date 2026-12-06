from datetime import datetime, timedelta, timezone

# Days until the next review after a correct answer, per box.
# Box 0 means "due right away" (new or just answered wrongly).
INTERVAL_DAYS = [0, 1, 3, 7, 14, 30, 60]

TIMESTAMP_FORMAT = "%Y-%m-%d %H:%M:%S"


def utc_now() -> datetime:
    """Return the current UTC time without timezone information."""

    return datetime.now(timezone.utc).replace(tzinfo=None)


def build_schedule(attempts) -> dict[int, dict]:
    """Work out each word's review schedule from the answer history.

    The attempts must be ordered oldest first. A correct answer moves a
    word up one box, but only when the word was actually due, so extra
    practice does not push reviews further away. A wrong answer sends
    the word back to box 0, which makes it due immediately.
    """

    schedule: dict[int, dict] = {}

    for attempt in attempts:
        answered_at = datetime.strptime(
            attempt["created_at"],
            TIMESTAMP_FORMAT,
        )

        state = schedule.get(attempt["word_id"])

        if state is None:
            state = {"box": 0, "due_at": answered_at}
            schedule[attempt["word_id"]] = state

        if attempt["is_correct"]:
            if answered_at < state["due_at"]:
                continue

            state["box"] = min(state["box"] + 1, len(INTERVAL_DAYS) - 1)
        else:
            state["box"] = 0

        state["due_at"] = answered_at + timedelta(
            days=INTERVAL_DAYS[state["box"]],
        )

    return schedule