from pathlib import Path

import psycopg
from psycopg.rows import dict_row

from config.paths import DATABASE_SCHEMA, database_url


class Database:
    """Handles all raw PostgreSQL operations for WortWerk."""

    def __init__(self, url: str | None = None):
        self.url = url or database_url()
        self.connection: psycopg.Connection | None = None

    def connect(self) -> psycopg.Connection:
        """Open a connection (and reuse it if already open)."""

        if self.connection is None:
            self.connection = psycopg.connect(
                self.url,
                autocommit=True,
                row_factory=dict_row,
            )

        return self.connection

    def close(self) -> None:
        """Close the connection if it is open."""

        if self.connection is not None:
            self.connection.close()
            self.connection = None

    def __enter__(self) -> "Database":
        self.connect()
        return self

    def __exit__(self, exc_type, exc_val, exc_tb) -> None:
        self.close()

    def initialize_schema(self, schema_path: Path = DATABASE_SCHEMA) -> None:
        """Create tables from the .sql schema file if they don't exist."""

        with open(schema_path, "r", encoding="utf-8") as file:
            self.connect().execute(file.read())

    def execute(self, query: str, params: tuple = ()) -> psycopg.Cursor:
        """Run one statement; it is committed immediately."""

        return self.connect().execute(self._translate(query), params)

    def fetch_all(self, query: str, params: tuple = ()) -> list[dict]:
        """Return every row of a query."""

        return self.execute(query, params).fetchall()

    def fetch_one(self, query: str, params: tuple = ()) -> dict | None:
        """Return the first row of a query, if any."""

        return self.execute(query, params).fetchone()

    def table_exists(self, table_name: str) -> bool:
        """Check whether a table exists."""

        row = self.fetch_one("SELECT to_regclass(?) AS name", (table_name,))

        return row["name"] is not None

    @staticmethod
    def _translate(query: str) -> str:
        """Turn the project's ? placeholders into psycopg's %s."""

        return query.replace("%", "%%").replace("?", "%s")