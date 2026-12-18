import argparse
import re
from datetime import date
from pathlib import Path

from config.constants import VALID_LEVELS
import psycopg

from config.paths import ROOT
from src.database.database import Database

README_PATH = ROOT / "README.md"

ARTICLES = ("der", "die", "das")
LEVELS = tuple(sorted(VALID_LEVELS))

TABLE_START = "<!-- vocabulary-table:start -->"
TABLE_END = "<!-- vocabulary-table:end -->"
SNAPSHOT_START = "<!-- vocabulary-snapshot:start -->"
SNAPSHOT_END = "<!-- vocabulary-snapshot:end -->"

MONTHS = (
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
)


class MarkerError(Exception):
    """Raised when the README does not contain the expected markers."""


def count_words(db: Database) -> tuple[dict[tuple[str, str], int], int]:
    """Count the words per article and level.

    Returns the counts and the number of words without a valid level,
    which cannot be shown in the table.
    """

    rows = db.fetch_all(
        """
        SELECT article, level, COUNT(*) AS count
        FROM vocabulary
        GROUP BY article, level
        """
    )

    counts: dict[tuple[str, str], int] = {}
    skipped = 0

    for row in rows:
        if row["level"] in LEVELS and row["article"] in ARTICLES:
            counts[(row["article"], row["level"])] = row["count"]
        else:
            skipped += row["count"]

    return counts, skipped


def build_table(
    counts: dict[tuple[str, str], int],
    newline: str = "\n",
) -> str:
    """Build the Markdown vocabulary table."""

    lines = [
        "| Article | " + " | ".join(LEVELS) + " | Total |",
        "| :------ | " + " | ".join("--:" for _ in LEVELS) + " | ----: |",
    ]

    level_totals = {level: 0 for level in LEVELS}

    for article in ARTICLES:
        values = [counts.get((article, level), 0) for level in LEVELS]

        for level, value in zip(LEVELS, values):
            level_totals[level] += value

        cells = " | ".join(str(value) for value in values)
        lines.append(f"| {article.ljust(7)} | {cells} | {sum(values)} |")

    cells = " | ".join(f"**{level_totals[level]}**" for level in LEVELS)
    grand_total = sum(level_totals.values())
    lines.append(f"| **Total** | {cells} | **{grand_total}** |")

    return newline.join(lines)


def replace_between(
    text: str,
    start_marker: str,
    end_marker: str,
    replacement: str,
) -> str:
    """Replace everything between two markers, keeping the markers."""

    pattern = re.compile(
        re.escape(start_marker) + r".*?" + re.escape(end_marker),
        re.DOTALL,
    )

    if not pattern.search(text):
        raise MarkerError(
            f"Could not find {start_marker} ... {end_marker} in the README."
        )

    return pattern.sub(
        lambda match: start_marker + replacement + end_marker,
        text,
        count=1,
    )


def update_readme(
    readme_path: Path = README_PATH,
    database_url: str | None = None,
    check: bool = False,
    dry_run: bool = False,
    today: date | None = None,
) -> int:
    """Refresh the vocabulary table in the README.

    Returns 0 on success (or when already up to date), 1 when --check
    finds an outdated table and 2 when the database cannot be read.
    """

    today = today or date.today()

    # newline="" keeps the file's own line endings (LF or CRLF) untouched.
    with open(readme_path, encoding="utf-8", newline="") as file:
        text = file.read()

    newline = "\r\n" if "\r\n" in text else "\n"

    try:
        with Database(database_url) as db:
            counts, skipped = count_words(db)
    except psycopg.Error as error:
        print(f"Could not read the database: {error}")
        return 2

    table = build_table(counts, newline)

    updated = replace_between(
        text,
        TABLE_START,
        TABLE_END,
        newline * 2 + table + newline * 2,
    )

    if updated == text:
        print("The README vocabulary table is already up to date.")
        return 0

    # The snapshot date only changes when the numbers do.
    try:
        updated = replace_between(
            updated,
            SNAPSHOT_START,
            SNAPSHOT_END,
            f"{MONTHS[today.month - 1]} {today.year}",
        )
    except MarkerError:
        print("Snapshot date markers not found; the date was not updated.")

    if skipped:
        print(
            f"Note: {skipped} word(s) without a valid level are not "
            f"shown in the table."
        )

    if check:
        print("The README vocabulary table is outdated.")
        return 1

    if dry_run:
        print(table)
        print("\nDry run: the README was not changed.")
        return 0

    with open(readme_path, "w", encoding="utf-8", newline="") as file:
        file.write(updated)

    print("README vocabulary table updated.")
    print(table)

    return 0


def main() -> int:
    """Run the README updater from the command line."""

    parser = argparse.ArgumentParser(
        description="Update the vocabulary table in README.md "
        "from the WortWerk database."
    )

    parser.add_argument(
        "--check",
        action="store_true",
        help="do not write; exit with 1 if the table is outdated",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="show the new table without changing the README",
    )

    args = parser.parse_args()

    try:
        return update_readme(check=args.check, dry_run=args.dry_run)
    except MarkerError as error:
        print(error)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())