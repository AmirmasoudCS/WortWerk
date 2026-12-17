from datetime import date

import pytest

from scripts.update_readme import (
    MarkerError,
    build_table,
    count_words,
    replace_between,
    update_readme,
)

README = """# WortWerk

<!-- vocabulary-table:start -->

old table

<!-- vocabulary-table:end -->

> **Dataset snapshot:** <!-- vocabulary-snapshot:start -->October 2026<!-- vocabulary-snapshot:end -->

Text after the table.
"""
from tests.conftest import TEST_URL


@pytest.fixture
def readme(tmp_path):
    """A README with the markers, in a temporary folder."""

    path = tmp_path / "README.md"
    path.write_text(README, encoding="utf-8", newline="")

    return path


@pytest.fixture
def db_url(db, words):
    """The address of the seeded test database."""

    return TEST_URL


def test_count_words_groups_by_article_and_level(db, words):
    counts, skipped = count_words(db)

    assert counts[("der", "A1")] == 2
    assert counts[("die", "A1")] == 1
    assert counts[("das", "A1")] == 1
    assert counts[("die", "A2")] == 1
    assert counts[("das", "A2")] == 1
    assert counts[("die", "B1")] == 1
    assert counts[("das", "B1")] == 1
    assert skipped == 0


def test_words_without_a_level_are_reported_not_counted(db, words):
    db.execute(
        "INSERT INTO vocabulary (german, english, article, plural, level) "
        "VALUES ('Ohne', 'without', 'die', NULL, NULL)"
    )

    counts, skipped = count_words(db)

    assert skipped == 1
    assert sum(counts.values()) == len(words)


def test_build_table_has_the_readme_format():
    table = build_table({("der", "A1"): 97, ("die", "A1"): 146, ("das", "A1"): 136})

    assert table.splitlines() == [
        "| Article | A1 | A2 | B1 | B2 | C1 | C2 | Total |",
        "| :------ | --: | --: | --: | --: | --: | --: | ----: |",
        "| der     | 97 | 0 | 0 | 0 | 0 | 0 | 97 |",
        "| die     | 146 | 0 | 0 | 0 | 0 | 0 | 146 |",
        "| das     | 136 | 0 | 0 | 0 | 0 | 0 | 136 |",
        "| **Total** | **379** | **0** | **0** | **0** | **0** | **0** | **379** |",
    ]


def test_build_table_for_an_empty_vocabulary():
    table = build_table({})

    assert table.splitlines()[-1] == (
        "| **Total** | **0** | **0** | **0** | **0** | **0** | **0** | **0** |"
    )


def test_build_table_uses_the_requested_line_ending():
    assert "\r\n" in build_table({}, "\r\n")


def test_replace_between_keeps_everything_else():
    text = "before <a>old</a> after"

    assert replace_between(text, "<a>", "</a>", "new") == "before <a>new</a> after"


def test_replace_between_without_markers_fails():
    with pytest.raises(MarkerError):
        replace_between("no markers here", "<a>", "</a>", "new")


def test_update_writes_the_table_and_the_date(readme, db_url):
    status = update_readme(readme, db_url, today=date(2026, 12, 9))
    text = readme.read_text(encoding="utf-8")

    assert status == 0
    assert "old table" not in text
    assert "| der     | 2 | 0 | 0 | 0 | 0 | 0 | 2 |" in text
    assert "| **Total** | **4** | **2** | **2** |" in text
    assert "<!-- vocabulary-snapshot:start -->December 2026<!-- vocabulary-snapshot:end -->" in text
    assert text.startswith("# WortWerk")
    assert text.endswith("Text after the table.\n")


def test_running_again_changes_nothing_and_keeps_the_date(readme, db_url):
    update_readme(readme, db_url, today=date(2026, 12, 9))
    first = readme.read_text(encoding="utf-8")

    status = update_readme(readme, db_url, today=date(2027, 3, 1))

    assert status == 0
    assert readme.read_text(encoding="utf-8") == first


def test_date_changes_when_new_words_are_added(readme, db_url, vocabulary):
    update_readme(readme, db_url, today=date(2026, 12, 9))
    vocabulary.add_word("Stuhl", "chair", "der", None, "A1")

    update_readme(readme, db_url, today=date(2027, 1, 5))
    text = readme.read_text(encoding="utf-8")

    assert "| der     | 3 | 0 | 0 | 0 | 0 | 0 | 3 |" in text
    assert "January 2027" in text


def test_check_reports_an_outdated_table_without_writing(readme, db_url):
    before = readme.read_text(encoding="utf-8")

    status = update_readme(readme, db_url, check=True)

    assert status == 1
    assert readme.read_text(encoding="utf-8") == before


def test_check_passes_when_up_to_date(readme, db_url):
    update_readme(readme, db_url)

    assert update_readme(readme, db_url, check=True) == 0


def test_dry_run_does_not_write(readme, db_url, capsys):
    before = readme.read_text(encoding="utf-8")

    status = update_readme(readme, db_url, dry_run=True)

    assert status == 0
    assert readme.read_text(encoding="utf-8") == before
    assert "| Article |" in capsys.readouterr().out


def test_windows_line_endings_are_preserved(tmp_path, db_url):
    path = tmp_path / "README.md"
    path.write_text(README.replace("\n", "\r\n"), encoding="utf-8", newline="")

    update_readme(path, db_url)
    raw = path.read_bytes()

    assert b"\r\n" in raw
    assert b"\n" not in raw.replace(b"\r\n", b"")


def test_missing_database_is_reported(readme):
    assert update_readme(readme, "postgresql://nobody@localhost:1/missing") == 2


def test_readme_without_markers_fails_clearly(tmp_path, db_url):
    path = tmp_path / "README.md"
    path.write_text("# No markers\n", encoding="utf-8")

    with pytest.raises(MarkerError):
        update_readme(path, db_url)