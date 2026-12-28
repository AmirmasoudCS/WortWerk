import argparse
import subprocess
import sys
from datetime import datetime
from pathlib import Path
from urllib.parse import urlparse

from config.paths import database_url
from scripts.backup import BACKUP_FOLDER, BackupError, backup, find_tool


LOCAL_HOSTS = {"localhost", "127.0.0.1", "::1"}


def list_backups(folder: Path = BACKUP_FOLDER) -> list[Path]:
    """Return the backup files, newest first."""

    return sorted(folder.glob("*.dump"), key=lambda path: path.stat().st_mtime, reverse=True)


def is_local(url: str) -> bool:
    """Check whether a database address points to this computer."""

    return urlparse(url).hostname in LOCAL_HOSTS


def harmful_errors(stderr: str) -> list[str]:
    """Return the pg_restore errors that matter.

    A dump made by a newer PostgreSQL than the server it is restored into
    contains settings the older server does not know (for example
    transaction_timeout). Failing SET commands like that change nothing in
    the data, so they are not counted.
    """

    blocks = [block for block in stderr.split("pg_restore: error:") if block.strip()][
        1 if not stderr.lstrip().startswith("pg_restore: error:") else 0 :
    ]

    return [
        block.strip()
        for block in blocks
        if not (
            "unrecognized configuration parameter" in block and "Command was: SET " in block
        )
        and "errors ignored on restore" not in block
    ]


def describe(path: Path) -> str:
    """Return a short line with the file name, date and size."""

    stamp = datetime.fromtimestamp(path.stat().st_mtime)

    return f"{path.name}  ({stamp:%Y-%m-%d %H:%M}, {path.stat().st_size // 1024} KB)"


def restore(url: str, dump: Path, folder: Path = BACKUP_FOLDER) -> Path:
    """Replace the database contents with a dump; return the safety copy made first."""

    safety = backup(url, folder=folder, prefix="before-restore")

    result = subprocess.run(
        [
            find_tool("pg_restore"),
            "--clean",
            "--if-exists",
            "--no-owner",
            "--dbname",
            url,
            str(dump),
        ],
        capture_output=True,
        text=True,
    )

    if result.returncode != 0 and harmful_errors(result.stderr):
        raise BackupError(
            f"pg_restore reported problems: {result.stderr.strip()}\n"
            f"Your data before the restore is saved in {safety}."
        )

    return safety


def choose(files: list[Path]) -> Path | None:
    """Show the backups and let the user pick one by number."""

    print("Backups (newest first):")

    for number, path in enumerate(files, start=1):
        print(f"  {number}. {describe(path)}")

    answer = input("Number to restore (Enter to cancel): ").strip()

    if not answer.isdigit() or not 1 <= int(answer) <= len(files):
        return None

    return files[int(answer) - 1]


def main() -> int:
    """Pick a backup and restore it into the local database."""

    parser = argparse.ArgumentParser(description="Restore a WortWerk backup.")
    parser.add_argument("--folder", type=Path, default=BACKUP_FOLDER)
    parser.add_argument("--latest", action="store_true", help="Use the newest backup.")
    parser.add_argument(
        "--allow-remote",
        action="store_true",
        help="Allow restoring into a database that is not on this computer.",
    )
    arguments = parser.parse_args()

    url = database_url()
    files = list_backups(arguments.folder)

    if not files:
        print(f"No backups found in {arguments.folder}.", file=sys.stderr)
        return 1

    if not is_local(url) and not arguments.allow_remote:
        print(
            "DATABASE_URL points to another computer, so nothing was restored.\n"
            "Close this PowerShell window to forget it, or use --allow-remote.",
            file=sys.stderr,
        )
        return 1

    dump = files[0] if arguments.latest else choose(files)

    if dump is None:
        print("Cancelled.")
        return 0

    target = urlparse(url)
    print(f"This replaces everything in '{target.path.lstrip('/')}' on {target.hostname}")
    print(f"with {describe(dump)}.")

    if input("Type yes to continue: ").strip().lower() != "yes":
        print("Cancelled.")
        return 0

    try:
        safety = restore(url, dump, arguments.folder)
    except BackupError as error:
        print(f"Restore problem: {error}", file=sys.stderr)
        return 1

    print(f"Done. The data from before is saved in {safety.name}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())