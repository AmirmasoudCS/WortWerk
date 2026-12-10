from datetime import timedelta

from src.progress.srs import TIMESTAMP_FORMAT, utc_now
from src.vocabulary.repository import VocabularyRepository

# (german, english, article, level)
SAMPLE_WORDS = [
    ("Hund", "dog", "der", "A1"),
    ("Katze", "cat", "die", "A1"),
    ("Haus", "house", "das", "A1"),
    ("Tisch", "table", "der", "A1"),
    ("Lampe", "lamp", "die", "A2"),
    ("Buch", "book", "das", "A2"),
    ("Freiheit", "freedom", "die", "B1"),
    ("Mädchen", "girl", "das", "B1"),
]


class FakeClock:
    """A clock that only moves when told to, for rate-limit tests."""

    def __init__(self, start: float = 1000.0):
        self.now = start

    def __call__(self) -> float:
        return self.now

    def advance(self, seconds: float) -> None:
        """Move the clock forward."""

        self.now += seconds


def seed_words(db) -> dict[str, int]:
    """Add the sample words and return their IDs by German word."""

    repository = VocabularyRepository(db)

    return {
        german: repository.add_word(german, english, article, None, level)
        for german, english, article, level in SAMPLE_WORDS
    }


def timestamp_ago(days: int = 0, hours: int = 0) -> str:
    """Return a database timestamp in the past (UTC)."""

    return (utc_now() - timedelta(days=days, hours=hours)).strftime(
        TIMESTAMP_FORMAT
    )


def add_attempt(
    db,
    user_id: int,
    word_id: int,
    is_correct: bool,
    when: str | None = None,
    response_ms: int | None = None,
) -> None:
    """Insert an answer with an explicit time, to simulate past practice."""

    db.execute(
        """
        INSERT INTO article_attempts (
            user_id,
            word_id,
            chosen_article,
            is_correct,
            response_ms,
            created_at
        )
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        (
            user_id,
            word_id,
            "der",
            int(is_correct),
            response_ms,
            when or timestamp_ago(),
        ),
    )