import atexit
from pathlib import Path

import psycopg
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from config.paths import DATABASE_SCHEMA, database_url


# One pool per address. Opening a connection is slow, so they are reused.
_pools: dict[str, ConnectionPool] = {}


def _get_pool(url: str) -> ConnectionPool:
    """Return the connection pool for an address, creating it on first use."""

    if url not in _pools:
        # A wrong address fails here at once, instead of the pool retrying.
        psycopg.connect(url, connect_timeout=5).close()

        _pools[url] = ConnectionPool(
            url,
            min_size=1,
            max_size=5,
            timeout=5,
            kwargs={"autocommit": True, "row_factory": dict_row},
            check=ConnectionPool.check_connection,
            open=True,
        )

    return _pools[url]


@atexit.register
def close_pools() -> None:
    """Close every pooled connection."""

    for pool in _pools.values():
        pool.close()

    _pools.clear()


class Database:
    """Handles all raw PostgreSQL operations for WortWerk."""

    def __init__(self, url: str | None = None):
        self.url = url or database_url()
        self.connection: psycopg.Connection | None = None

    def connect(self) -> psycopg.Connection:
        """Borrow a connection from the pool (and reuse it if already held)."""

        if self.connection is None:
            self.connection = _get_pool(self.url).getconn()

        return self.connection

    def close(self) -> None:
        """Give the connection back to the pool."""

        if self.connection is not None:
            _get_pool(self.url).putconn(self.connection)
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

    def execute_many(self, query: str, rows: list[tuple]) -> None:
        """Run one statement for many rows at once."""

        with self.connect().cursor() as cursor:
            cursor.executemany(self._translate(query), rows)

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