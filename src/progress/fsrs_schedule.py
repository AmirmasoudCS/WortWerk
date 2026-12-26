from bisect import bisect_right
from datetime import datetime, timedelta, timezone

from fsrs import Card, Rating, Scheduler

# Random fuzzing is off so that replaying a history always gives the same
# schedule. A zero-length step makes a word that was answered wrongly due
# straight away, and a new word leaves the learning phase after one
# correct answer.
SCHEDULER = Scheduler(
    enable_fuzzing=False,
    learning_steps=(timedelta(0),),
    relearning_steps=(timedelta(0),),
)

# The stability (in days) at which a word reaches stage 1 to 6. Stages keep
# the 0 to 6 scale that points and the word history have always used.
STAGE_STABILITY_DAYS = [1, 3, 7, 14, 30, 60]
MAX_STAGE = len(STAGE_STABILITY_DAYS)


def _aware(moment: datetime) -> datetime:
    """Return a naive UTC time as an aware one."""

    return moment.replace(tzinfo=timezone.utc)


def _naive(moment: datetime) -> datetime:
    """Return an aware time as a naive UTC time."""

    return moment.astimezone(timezone.utc).replace(tzinfo=None)


def review(
    card: dict | None,
    word_id: int,
    answered_at: datetime,
    is_correct: bool,
) -> dict:
    """Return a word's card (plain data) after one answer.

    A correct answer counts as "good" and a wrong one as "again"; the
    library updates the word's stability and difficulty from that.
    """

    current = Card.from_dict(card) if card else Card(card_id=word_id)
    rating = Rating.Good if is_correct else Rating.Again
    updated, _ = SCHEDULER.review_card(current, rating, _aware(answered_at))

    return updated.to_dict()


def card_due(card: dict) -> datetime:
    """Return when a word is next due (naive UTC)."""

    return _naive(datetime.fromisoformat(card["due"]))


def is_card_due(card: dict, at: datetime) -> bool:
    """Check whether a word is due at the given time."""

    return at >= card_due(card)


def card_stage(card: dict) -> int:
    """Return the word's stage from 0 to 6, from how long its memory lasts."""

    stability = card["stability"]

    return 0 if stability is None else bisect_right(STAGE_STABILITY_DAYS, stability)


def retrievability(card: dict, at: datetime) -> float:
    """Return the predicted chance of remembering the word at the given time."""

    return SCHEDULER.get_card_retrievability(Card.from_dict(card), _aware(at))