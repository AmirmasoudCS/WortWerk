import argparse
import sqlite3
from pathlib import Path

from psycopg import sql

from config.paths import SQLITE_DATABASE
from src.database.database import Database


# Parents come before the tables that refer to them.
TABLES = (
    "vocabulary",
    "users",
    "article_attempts",
    "practice_rounds",
    "user_achievements",
    "user_cosmetics",
    "user_daily_settings",
    "user_quest_rewards",
)
ID_TABLES = TABLES[:4]


def migrate(
    source: Path = SQLITE_DATABASE,
    url: str | None = None,
    tables: tuple[str, ...] = TABLES,
) -> dict[str, int]:
    """Copy the given tables (default: all) from SQLite into PostgreSQL.

    The tables in the target database must be empty.

    Everything is copied in one transaction, so a failure changes nothing.
    """

    if not Path(source).exists():
        raise SystemExit(f"SQLite database not found: {source}")

    old = sqlite3.connect(source)
    old.row_factory = sqlite3.Row
    counts = {}

    try:
        with Database(url) as db:
            db.initialize_schema()
            connection = db.connect()

            with connection.transaction():
                for table in tables:
                    if db.fetch_one(f"SELECT 1 FROM {table} LIMIT 1"):
                        raise SystemExit(f"The table {table} is not empty; nothing was copied.")

                for table in tables:
                    exists = old.execute(
                        "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?",
                        (table,),
                    ).fetchone()
                    rows = old.execute(f"SELECT * FROM {table}").fetchall() if exists else []
                    counts[table] = len(rows)

                    if not rows:
                        continue

                    columns = rows[0].keys()
                    insert = sql.SQL("INSERT INTO {} ({}) VALUES ({})").format(
                        sql.Identifier(table),
                        sql.SQL(", ").join(map(sql.Identifier, columns)),
                        sql.SQL(", ").join(sql.Placeholder() * len(columns)),
                    )
                    connection.cursor().executemany(insert, [tuple(row) for row in rows])

                # New rows must get IDs after the copied ones.
                for table in ID_TABLES:
                    if table not in tables:
                        continue

                    connection.execute(
                        f"SELECT setval(pg_get_serial_sequence('{table}', 'id'), "
                        f"COALESCE(MAX(id), 0) + 1, false) FROM {table}"
                    )
    finally:
        old.close()

    return counts


def main() -> None:
    """Run the migration and report what was copied."""

    parser = argparse.ArgumentParser(description="Copy SQLite data to PostgreSQL.")
    parser.add_argument(
        "--tables",
        nargs="+",
        choices=TABLES,
        default=TABLES,
        help="Only copy these tables, for example: --tables vocabulary",
    )
    arguments = parser.parse_args()

    for table, count in migrate(tables=tuple(arguments.tables)).items():
        print(f"{table}: {count} rows")


if __name__ == "__main__":
    main()