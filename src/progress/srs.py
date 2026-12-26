from datetime import datetime, timedelta, timezone

from src.progress.fsrs_schedule import card_due, card_stage, review

# The original review ladder: days until the next review after a correct
# answer, per box. Only answers given before FSRS_START (see the points
# engine) still use it, so their points never change. Its box count also
# sets the number of stages shown in the word history.
INTERVAL_DAYS = [0, 1, 3, 7, 14, 30, 60]

TIMESTAMP_FORMAT = "%Y-%m-%d %H:%M:%S"


def utc_now() -> datetime:
    """Return the current UTC time without timezone information."""

    return datetime.now(timezone.utc).replace(tzinfo=None)


def is_due(state: dict | None, at: datetime) -> bool:
    """Return True if a word is due at the given time.

    A word that was never answered (no state) counts as due.
    """

    return state is None or at >= state["due_at"]


def apply_answer(
    state: dict | None,
    answered_at: datetime,
    is_correct: bool,
) -> dict:
    """Return a word's schedule state after one answer.

    A correct answer moves the word up one box, but only when the word
    was actually due, so extra practice does not push reviews further
    away. A wrong answer sends the word back to box 0, which makes it
    due immediately.
    """

    if state is None:
        state = {"box": 0, "due_at": answered_at}
    else:
        state = dict(state)

    if is_correct:
        if answered_at < state["due_at"]:
            return state

        state["box"] = min(state["box"] + 1, len(INTERVAL_DAYS) - 1)
    else:
        state["box"] = 0

    state["due_at"] = answered_at + timedelta(
        days=INTERVAL_DAYS[state["box"]],
    )

    return state


def build_schedule(attempts) -> dict[int, dict]:
    """Work out each word's review schedule from the answer history.

    The attempts must be ordered oldest first. Each word gets an FSRS
    card, which predicts when its memory will have faded to 90%. The
    result keeps the shape the rest of the app expects: the word's
    stage (0 to 6) as "box", the time it is due as "due_at", and the
    card itself.
    """

    cards: dict[int, dict] = {}

    for attempt in attempts:
        answered_at = datetime.strptime(attempt["created_at"], TIMESTAMP_FORMAT)

        cards[attempt["word_id"]] = review(
            cards.get(attempt["word_id"]),
            attempt["word_id"],
            answered_at,
            bool(attempt["is_correct"]),
        )

    return {
        word_id: {"box": card_stage(card), "due_at": card_due(card), "card": card}
        for word_id, card in cards.items()
    }