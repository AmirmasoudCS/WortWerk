import math
import sys
from datetime import datetime

from src.database.database import Database
from src.progress.fsrs_schedule import retrievability, review
from src.progress.srs import TIMESTAMP_FORMAT

GUESS_CHANCE = 1 / 3  # three articles to choose from
BINS = [(0.0, 0.5), (0.5, 0.7), (0.7, 0.8), (0.8, 0.9), (0.9, 1.0001)]
EPSILON = 1e-6


def log_loss(pairs: list[tuple[float, int]]) -> float:
    """Return the mean log loss of (predicted chance, outcome) pairs."""

    total = 0.0

    for chance, outcome in pairs:
        chance = min(max(chance, EPSILON), 1 - EPSILON)
        total -= math.log(chance if outcome else 1 - chance)

    return total / len(pairs)


def collect(histories: dict[int, list[dict]]) -> list[tuple[float, int]]:
    """Return the predicted recall and the outcome of every repeated answer.

    Each history (one per user, oldest answer first) is replayed word by
    word. The first answer to a word is skipped, because there is nothing
    to predict from yet.
    """

    pairs = []

    for attempts in histories.values():
        cards: dict[int, dict] = {}

        for attempt in attempts:
            answered_at = datetime.strptime(attempt["created_at"], TIMESTAMP_FORMAT)
            card = cards.get(attempt["word_id"])
            correct = bool(attempt["is_correct"])

            if card is not None:
                pairs.append((retrievability(card, answered_at), int(correct)))

            cards[attempt["word_id"]] = review(card, attempt["word_id"], answered_at, correct)

    return pairs


def evaluate(histories: dict[int, list[dict]]) -> dict:
    """Compare the model's predictions with what users really answered.

    Two predictions are scored. The raw recall chance, and the same chance
    adjusted for guessing (a forgotten word is still right a third of the
    time). Both are compared with the plain average accuracy, which is the
    best you can do without any model. Lower log loss is better.
    """

    pairs = collect(histories)

    if not pairs:
        return {"answers": 0}

    accuracy = sum(outcome for _, outcome in pairs) / len(pairs)
    adjusted = [(GUESS_CHANCE + (1 - GUESS_CHANCE) * chance, outcome) for chance, outcome in pairs]
    calibration = []

    for low, high in BINS:
        inside = [(chance, outcome) for chance, outcome in adjusted if low <= chance < high]

        if inside:
            calibration.append(
                {
                    "range": f"{low:.1f}-{min(high, 1.0):.1f}",
                    "answers": len(inside),
                    "predicted": sum(chance for chance, _ in inside) / len(inside),
                    "observed": sum(outcome for _, outcome in inside) / len(inside),
                }
            )

    return {
        "answers": len(pairs),
        "accuracy": accuracy,
        "log_loss_average": log_loss([(accuracy, outcome) for _, outcome in pairs]),
        "log_loss_recall": log_loss(pairs),
        "log_loss_guess_adjusted": log_loss(adjusted),
        "calibration": calibration,
    }


def main() -> int:
    """Evaluate the schedule on the answers in the database."""

    histories: dict[int, list[dict]] = {}

    with Database() as db:
        rows = db.fetch_all(
            "SELECT user_id, word_id, is_correct, created_at FROM article_attempts ORDER BY id"
        )

    for row in rows:
        histories.setdefault(row["user_id"], []).append(row)

    result = evaluate(histories)

    if not result["answers"]:
        print("Not enough repeated answers yet.")
        return 0

    print(f"Repeated answers: {result['answers']}   accuracy: {result['accuracy']:.1%}")
    print(f"Log loss, plain average:           {result['log_loss_average']:.3f}")
    print(f"Log loss, FSRS recall:             {result['log_loss_recall']:.3f}")
    print(f"Log loss, FSRS adjusted for guess: {result['log_loss_guess_adjusted']:.3f}")
    print("\nCalibration (guess-adjusted prediction vs what happened):")

    for item in result["calibration"]:
        print(
            f"  {item['range']}: {item['answers']:>5} answers, "
            f"predicted {item['predicted']:.0%}, observed {item['observed']:.0%}"
        )

    return 0


if __name__ == "__main__":
    sys.exit(main())