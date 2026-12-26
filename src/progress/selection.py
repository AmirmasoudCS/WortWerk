import random

from src.progress.repository import ProgressRepository
from src.progress.fsrs_schedule import retrievability
from src.progress.srs import utc_now
from src.vocabulary.repository import VocabularyRepository

# While reviews are waiting, at most one in this many questions is a new word.
NEW_WORD_SHARE = 4


def _question(word) -> dict:
    """Return the question fields of a vocabulary row."""

    return {
        "id": word["id"],
        "german": word["german"],
        "level": word["level"],
    }


def _split_words(
    vocab_repo: VocabularyRepository,
    progress_repo: ProgressRepository,
    user_id: int,
    levels: list[str] | None,
):
    """Split the practice words into due, upcoming and new words."""

    words = list(vocab_repo.get_practice_words(levels))
    schedule = progress_repo.get_schedule(user_id)
    now = utc_now()

    due = []
    upcoming = []
    new = []

    for word in words:
        state = schedule.get(word["id"])

        if state is None:
            new.append(word)
            continue

        # The word the user is most likely to have forgotten comes first.
        key = (retrievability(state["card"], now), state["due_at"])

        if state["due_at"] <= now:
            due.append((key, word))
        else:
            upcoming.append((key, word))

    due.sort(key=lambda item: item[0])
    upcoming.sort(key=lambda item: item[0])

    return due, upcoming, new, len(words)


def select_questions(
    vocab_repo: VocabularyRepository,
    progress_repo: ProgressRepository,
    user_id: int,
    count: int,
    levels: list[str] | None = None,
    mode: str = "regular",
) -> list[dict]:
    """Pick the next article questions for a user.

    Regular rounds follow the spaced-repetition schedule: words that
    are due come first (the lowest predicted chance of remembering
    first), mixed with a few new words. If too few words are due, new
    words and then the words most likely to be forgotten next fill
    the round. Weak rounds only use words the user has
    answered wrongly and not yet recovered.
    """

    if mode == "weak":
        weak_words = progress_repo.get_weak_words(user_id, limit=count)
        questions = [
            {
                "id": word["word_id"],
                "german": word["german"],
                "level": word["level"],
            }
            for word in weak_words
        ]
        random.shuffle(questions)

        return questions

    due, upcoming, new, _ = _split_words(
        vocab_repo,
        progress_repo,
        user_id,
        levels,
    )

    random.shuffle(new)

    new_quota = count // NEW_WORD_SHARE
    chosen_new = new[:new_quota]
    chosen_due = [word for _, word in due[: count - len(chosen_new)]]
    selected = chosen_new + chosen_due

    if len(selected) < count:
        selected += new[len(chosen_new):][: count - len(selected)]

    if len(selected) < count:
        selected += [word for _, word in upcoming[: count - len(selected)]]

    random.shuffle(selected)

    return [_question(word) for word in selected]


def get_review_overview(
    vocab_repo: VocabularyRepository,
    progress_repo: ProgressRepository,
    user_id: int,
    levels: list[str] | None = None,
) -> dict:
    """Return how many words are due, new and weak for a user."""

    due, _, new, total = _split_words(
        vocab_repo,
        progress_repo,
        user_id,
        levels,
    )

    weak_words = progress_repo.get_weak_words(user_id, limit=10_000)

    return {
        "due": len(due),
        "new": len(new),
        "weak": len(weak_words),
        "total": total,
    }