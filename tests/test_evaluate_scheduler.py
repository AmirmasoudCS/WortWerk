import random
from datetime import datetime, timedelta

from scripts.evaluate_scheduler import collect, evaluate, log_loss
from src.progress.fsrs_schedule import retrievability, review

START = datetime(2026, 1, 1, 12, 0, 0)


def row(word_id: int, correct: bool, when: datetime) -> dict:
    """Build one answer record."""

    return {
        "word_id": word_id,
        "is_correct": int(correct),
        "created_at": when.strftime("%Y-%m-%d %H:%M:%S"),
    }


def test_log_loss_is_low_for_good_predictions_and_high_for_bad_ones():
    """Confident correct predictions score better than confident wrong ones."""

    assert log_loss([(0.9, 1), (0.1, 0)]) < log_loss([(0.5, 1), (0.5, 0)]) < log_loss([(0.1, 1), (0.9, 0)])


def test_first_answers_are_not_scored():
    """Only repeated answers to a word are predictions."""

    pairs = collect({1: [row(1, True, START), row(2, True, START), row(1, True, START + timedelta(days=3))]})

    assert len(pairs) == 1


def test_users_are_replayed_separately():
    """The same word in two histories does not count as a repeat."""

    pairs = collect({1: [row(1, True, START)], 2: [row(1, True, START + timedelta(days=1))]})

    assert pairs == []


def test_no_repeated_answers_gives_an_empty_result():
    """Nothing is evaluated without repeats."""

    assert evaluate({1: [row(1, True, START)]}) == {"answers": 0}


def test_a_simulated_learner_is_predicted_better_than_by_the_average():
    """For a learner who forgets as the model assumes, the model beats the plain average."""

    rng = random.Random(3)
    cards: dict[int, dict] = {}
    history = []
    moment = START

    for number in range(800):
        moment += timedelta(hours=rng.choice([6, 48, 300, 1500]))
        word_id = rng.randint(1, 4)
        card = cards.get(word_id)
        chance = 1 / 3 + 2 / 3 * (retrievability(card, moment) if card else 0.5)
        correct = rng.random() < chance
        cards[word_id] = review(card, word_id, moment, correct)
        history.append(row(word_id, correct, moment))

    result = evaluate({1: history})

    assert result["answers"] > 700
    assert 0 < result["accuracy"] < 1
    assert sum(item["answers"] for item in result["calibration"]) == result["answers"]
    assert result["log_loss_guess_adjusted"] < result["log_loss_average"]
    assert result["log_loss_recall"] < result["log_loss_average"]