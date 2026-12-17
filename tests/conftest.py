import os

import pytest

from src.database.database import Database
from src.gamification.repository import GamificationRepository
from src.progress.repository import ProgressRepository
from src.users.rate_limit import LoginGuard
from src.users.repository import UserRepository
from src.vocabulary.repository import VocabularyRepository
from tests.helpers import FakeClock, seed_words


TEST_URL = os.environ.get(
    "TEST_DATABASE_URL",
    "postgresql://wortwerk:wortwerk@127.0.0.1:5432/wortwerk_test",
)


def fresh_database() -> Database:
    """Empty the test database and create the schema again."""

    database = Database(TEST_URL)
    name = database.fetch_one("SELECT current_database() AS name")["name"]

    # The tables are dropped, so never run against a real database.
    assert name.endswith("_test"), f"Refusing to wipe the database '{name}'."

    database.execute("DROP SCHEMA public CASCADE")
    database.execute("CREATE SCHEMA public")
    database.initialize_schema()

    return database


@pytest.fixture
def db():
    """A fresh, empty database with the full schema."""

    database = fresh_database()

    yield database

    database.close()


@pytest.fixture
def vocabulary(db):
    """The vocabulary repository."""

    return VocabularyRepository(db)


@pytest.fixture
def users(db):
    """The user repository."""

    return UserRepository(db)


@pytest.fixture
def progress(db):
    """The progress repository."""

    return ProgressRepository(db)


@pytest.fixture
def gamification(db):
    """A gamification repository on the temporary database."""

    return GamificationRepository(db)


@pytest.fixture
def words(db):
    """Sample vocabulary: German word -> ID (see tests/helpers.py)."""

    return seed_words(db)


@pytest.fixture
def user_id(users):
    """A registered user."""

    return users.create_user("anna", "geheim123")


@pytest.fixture
def other_user_id(users):
    """A second registered user, to check that data stays separate."""

    return users.create_user("ben_k", "geheim123")


@pytest.fixture
def api_db_url():
    """Address of a fresh database used by the API tests."""

    fresh_database().close()

    return TEST_URL


@pytest.fixture
def api_words(api_db_url):
    """Sample vocabulary stored in the API test database."""

    with Database(api_db_url) as database:
        return seed_words(database)


@pytest.fixture
def fake_clock():
    """A clock the tests move by hand, used by the login guard."""

    return FakeClock()


@pytest.fixture
def login_guard(fake_clock):
    """A fresh login guard for each API test, driven by the fake clock."""

    return LoginGuard(clock=fake_clock)


@pytest.fixture
def client(api_db_url, api_words, login_guard, monkeypatch):
    """A test client whose API uses a temporary database.

    The client is deliberately not used as a context manager, so the
    app's start-up step (which opens the real database) does not run.
    """

    from fastapi.testclient import TestClient

    from web.api import security
    from web.api.deps import get_db, get_login_guard
    from web.api.main import app

    monkeypatch.setenv("WORTWERK_SECRET", "test-secret")
    monkeypatch.setattr(security, "_secret", None)

    async def override_get_db():
        database = Database(api_db_url)
        database.connect()

        try:
            yield database
        finally:
            database.close()

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_login_guard] = lambda: login_guard

    yield TestClient(app)

    app.dependency_overrides.clear()