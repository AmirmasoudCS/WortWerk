import argparse
import sys
from pathlib import Path

import psycopg

from config.paths import DEFAULT_DATABASE_URL
from scripts.backup import DEFAULT_ENV_FILE, BackupError, read_database_url
from src.database.database import Database


COLUMNS = ("german", "english", "article", "plural", "level", "created_at")


def missing_words(source_rows: list[dict], existing: set[str]) -> list[dict]:
    """Return the source words whose German form is not in the target yet."""

    return [row for row in source_rows if row["german"] not in existing]


def sync(source_rows: list[dict], target: Database) -> list[dict]:
    """Add the words that the target database lacks and return them."""

    existing = {row["german"] for row in target.fetch_all("SELECT german FROM vocabulary")}
    added = missing_words(source_rows, existing)

    for row in added:
        target.execute(
            """
            INSERT INTO vocabulary (german, english, article, plural, level, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT (german) DO NOTHING
            """,
            tuple(row[column] for column in COLUMNS),
        )

    return added


def main() -> int:
    """Copy words that exist locally but not in the hosted database."""

    parser = argparse.ArgumentParser(description="Add missing words to another database.")
    parser.add_argument("--source", default=DEFAULT_DATABASE_URL, help="Defaults to the local database.")
    parser.add_argument("--env-file", type=Path, default=DEFAULT_ENV_FILE)
    parser.add_argument("--dry-run", action="store_true", help="Only list the words.")
    arguments = parser.parse_args()

    try:
        target_url = read_database_url(arguments.env_file)

        if target_url == arguments.source:
            raise BackupError("The source and the target are the same database.")

        with Database(arguments.source) as source, Database(target_url) as target:
            rows = source.fetch_all(f"SELECT {', '.join(COLUMNS)} FROM vocabulary ORDER BY id")

            if arguments.dry_run:
                existing = {row["german"] for row in target.fetch_all("SELECT german FROM vocabulary")}
                added = missing_words(rows, existing)
            else:
                added = sync(rows, target)
    except (BackupError, psycopg.Error) as error:
        print(f"Could not sync: {error}", file=sys.stderr)
        return 1

    verb = "Would add" if arguments.dry_run else "Added"
    print(f"{verb} {len(added)} word(s): " + ", ".join(row["german"] for row in added))
    return 0


if __name__ == "__main__":
    sys.exit(main())