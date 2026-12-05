import random

from src.progress.repository import ProgressRepository
from src.vocabulary.repository import VocabularyRepository

UNSEEN_WEIGHT = 3.0
MASTERED_WEIGHT = 0.3


def select_questions(
    vocab_repo: VocabularyRepository,
    progress_repo: ProgressRepository,
    user_id: int,
    count: int,
    levels: list[str] | None = None,
) -> list:
    """Pick article questions, favouring unseen and weak words.

    Unseen words are weighted high, words the user often gets
    wrong are weighted by their error rate, and mastered words
    are rarely repeated.
    """

    words = list(vocab_repo.get_practice_words(levels))

    if not words:
        return []

    stats = progress_repo.get_word_stats(user_id)

    def weight(word) -> float:
        word_stats = stats.get(word["id"])

        if word_stats is None:
            return UNSEEN_WEIGHT

        if word_stats["mastered"]:
            return MASTERED_WEIGHT

        accuracy = word_stats["correct"] / word_stats["attempts"]

        return 1.0 + 4.0 * (1.0 - accuracy)

    # Weighted sampling without replacement (Efraimidis-Spirakis).
    keyed = sorted(
        words,
        key=lambda word: random.random() ** (1.0 / weight(word)),
        reverse=True,
    )

    return keyed[:count]