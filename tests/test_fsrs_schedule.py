from datetime import datetime, timedelta

from src.progress.fsrs_schedule import (
    MAX_STAGE,
    card_due,
    card_stage,
    is_card_due,
    retrievability,
    review,
)

START = datetime(2026, 1, 1, 12, 0, 0)


def test_a_card_is_plain_data_that_survives_json():
    """The card can be saved in the points state and loaded again."""

    import json

    card = review(None, 1, START, True)

    assert json.loads(json.dumps(card)) == card
    assert review(json.loads(json.dumps(card)), 1, card_due(card), True)["stability"] > card["stability"]


def test_stability_grows_with_each_remembered_review():
    """The memory of a word lasts longer after each review at its due time."""

    card = review(None, 1, START, True)
    later = review(card, 1, card_due(card), True)

    assert later["stability"] > card["stability"]
    assert card_stage(later) > card_stage(card)


def test_a_mistake_shrinks_the_memory_and_makes_the_word_due():
    """A wrong answer lowers stability and the word is due at once."""

    card = review(None, 1, START, True)
    card = review(card, 1, card_due(card), True)
    missed = review(card, 1, card_due(card), False)

    assert missed["stability"] < card["stability"]
    assert is_card_due(missed, card_due(card))


def test_the_stage_scale_runs_from_zero_to_six():
    """Stages keep the 0 to 6 scale of the old boxes."""

    assert card_stage({"stability": None}) == 0
    assert card_stage({"stability": 0.4}) == 0
    assert card_stage({"stability": 1}) == 1
    assert card_stage({"stability": 59.9}) == MAX_STAGE - 1
    assert card_stage({"stability": 400}) == MAX_STAGE == 6


def test_retrievability_falls_over_time_and_is_ninety_percent_at_the_stability():
    """The predicted chance of remembering drops as days pass."""

    card = review(None, 1, START, True)
    stable_days = timedelta(days=card["stability"])
    now_chance = retrievability(card, START)
    chance_at_stability = retrievability(card, START + stable_days)

    assert now_chance > chance_at_stability
    assert abs(chance_at_stability - 0.9) < 0.01
    assert retrievability(card, START + 10 * stable_days) < chance_at_stability