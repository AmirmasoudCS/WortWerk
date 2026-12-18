import sqlite3

import pytest

from scripts.migrate_sqlite import migrate
from src.users.repository import UserRepository
from tests.conftest import TEST_URL


@pytest.fixture
def old_database(tmp_path):
    """A small SQLite file with one user."""

    path = tmp_path / "old.db"
    connection = sqlite3.connect(path)
    connection.execute(
        "CREATE TABLE users (id INTEGER, username TEXT, display_name TEXT, "
        "password_hash TEXT, created_at TEXT)"
    )
    connection.execute("INSERT INTO users VALUES (7, 'anna', 'Anna', 'x', '2026-12-01 10:00:00')")
    connection.commit()
    connection.close()

    return path


def test_copies_rows_and_continues_the_ids(db, old_database):
    """Rows keep their IDs and new rows come after them."""

    assert migrate(old_database, TEST_URL)["users"] == 1
    assert UserRepository(db).create_user("ben_k", "geheim123") == 8


def test_refuses_a_database_with_data(db, old_database):
    """Running the migration twice does not duplicate anything."""

    migrate(old_database, TEST_URL)

    with pytest.raises(SystemExit):
        migrate(old_database, TEST_URL)

    assert db.fetch_one("SELECT COUNT(*) AS count FROM users")["count"] == 1


def test_copies_only_the_chosen_tables(db, old_database):
    """A fresh start can copy the vocabulary without the users."""

    assert migrate(old_database, TEST_URL, tables=("vocabulary",)) == {"vocabulary": 0}
    assert db.fetch_one("SELECT COUNT(*) AS count FROM users")["count"] == 0