import os
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent


# Depth 1

DATA = ROOT / "data"
LOG = ROOT / "log"
SRC = ROOT / "src"
CONFIG = ROOT / "config"
HISTORY = ROOT / "history"
TEMPLATES = DATA / "templates"
PROGRESS_DIR = ROOT / "progress"
EXPORTS = ROOT / "exports"

# Depth 2

CHECKLIST = LOG / "checklist"
DATABASE = SRC / "database"
VOCABULARY = SRC / "vocabulary"

# The old SQLite file, only read by scripts/migrate_sqlite.py.
SQLITE_DATABASE = DATA / "german.db"

DEFAULT_DATABASE_URL = "postgresql://wortwerk:wortwerk@127.0.0.1:5432/wortwerk"


def database_url() -> str:
    """Return the PostgreSQL address from DATABASE_URL, or the local default."""

    return os.environ.get("DATABASE_URL") or DEFAULT_DATABASE_URL

SESSIONS_HISTORY = HISTORY / "sessions.json"
ARTICLE_HISTORY = HISTORY / "article_practice_history.json"
ENGLISH_HISTORY = HISTORY / "english_practice_history.json"
GERMAN_HISTORY = HISTORY / "german_practice_history.json"
PLURAL_HISTORY = HISTORY / "plural_practice_history.json"

QUIZ_TEMPLATES = TEMPLATES / "quiz_templates.json"


# Depth 3

DATABASE_SOURCE_CODE = DATABASE / "database.py"
DATABASE_SCHEMA = DATABASE / "schema.sql"