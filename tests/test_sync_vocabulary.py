from scripts.sync_vocabulary import missing_words, sync


def row(german: str) -> dict:
    """Return a vocabulary row for the given word."""

    return {
        "german": german,
        "english": "x",
        "article": "das",
        "plural": None,
        "level": "A1",
        "created_at": "2026-12-01 10:00:00",
    }


def test_only_unknown_words_are_listed():
    """Words the target already has are skipped."""

    rows = [row("Haus"), row("Baum")]

    assert [item["german"] for item in missing_words(rows, {"Haus"})] == ["Baum"]


def test_sync_adds_missing_words_once(db, words):
    """New words are added, and running it again adds nothing."""

    before = db.fetch_one("SELECT COUNT(*) AS count FROM vocabulary")["count"]
    existing = db.fetch_one("SELECT german FROM vocabulary LIMIT 1")["german"]
    rows = [row(existing), row("Zwiebelkuchen")]

    assert [item["german"] for item in sync(rows, db)] == ["Zwiebelkuchen"]
    assert sync(rows, db) == []
    assert db.fetch_one("SELECT COUNT(*) AS count FROM vocabulary")["count"] == before + 1