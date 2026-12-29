import argparse
import glob
import os
import shutil
import subprocess
import sys
import time
from contextlib import contextmanager
from datetime import datetime
from pathlib import Path

from config.paths import ROOT


BACKUP_FOLDER = ROOT / "backups"
DEFAULT_ENV_FILE = ROOT / ".env.neon"
DEFAULT_KEEP_DAYS = 30
ALWAYS_KEEP = 5
LOCK_NAME = ".backup.lock"
LOCK_STALE_SECONDS = 2 * 3600
DEFAULT_ATTEMPTS = 3
DEFAULT_WAIT_SECONDS = 60


class BackupError(Exception):
    """Raised when a backup cannot be made."""


class BackupBusyError(BackupError):
    """Raised when another backup is running at the moment."""


def find_tool(name: str) -> str:
    """Return the path of a PostgreSQL command-line tool such as pg_dump."""

    found = shutil.which(name)

    if found:
        return found

    candidates = glob.glob(rf"C:\Program Files\PostgreSQL\*\bin\{name}.exe")
    candidates.sort(key=lambda path: int(Path(path).parts[-3]), reverse=True)

    if not candidates:
        raise BackupError(f"{name} was not found. Install the PostgreSQL command-line tools.")

    return candidates[0]


def read_database_url(env_file: Path = DEFAULT_ENV_FILE) -> str:
    """Return the address of the database to save, from the env file or DATABASE_URL."""

    if env_file.exists():
        for line in env_file.read_text(encoding="utf-8").splitlines():
            if line.startswith("DATABASE_URL="):
                return line.removeprefix("DATABASE_URL=").strip().strip("\"'")

    url = os.environ.get("DATABASE_URL")

    if not url:
        raise BackupError(f"No database address found in {env_file} or DATABASE_URL.")

    return url


def prune(folder: Path, keep_days: int = DEFAULT_KEEP_DAYS) -> list[Path]:
    """Delete backups older than keep_days, but always keep the newest few."""

    dumps = sorted(folder.glob("wortwerk-*.dump"), key=lambda path: path.stat().st_mtime)
    limit = time.time() - keep_days * 86400
    removed = []

    for path in dumps[:-ALWAYS_KEEP]:
        if path.stat().st_mtime < limit:
            path.unlink()
            removed.append(path)

    return removed


def backup(
    url: str,
    folder: Path = BACKUP_FOLDER,
    keep_days: int = DEFAULT_KEEP_DAYS,
    prefix: str = "wortwerk",
) -> Path:
    """Save a compressed dump of the database and return its path."""

    folder.mkdir(parents=True, exist_ok=True)
    target = folder / f"{prefix}-{datetime.now():%Y-%m-%d-%H%M}.dump"
    partial = target.with_suffix(".partial")

    result = subprocess.run(
        [find_tool("pg_dump"), url, "-Fc", "-f", str(partial)],
        capture_output=True,
        text=True,
    )

    if result.returncode != 0:
        partial.unlink(missing_ok=True)
        raise BackupError(f"pg_dump failed: {result.stderr.strip()}")

    # A dump that pg_restore cannot list is not a usable backup.
    check = subprocess.run(
        [find_tool("pg_restore"), "--list", str(partial)],
        capture_output=True,
        text=True,
    )

    if check.returncode != 0:
        partial.unlink(missing_ok=True)
        raise BackupError(f"The dump could not be read back: {check.stderr.strip()}")

    partial.replace(target)
    prune(folder, keep_days)

    return target


def newest_backup_age_hours(folder: Path) -> float | None:
    """Return the age of the newest finished backup in hours, or None if there is none."""

    dumps = list(folder.glob("wortwerk-*.dump"))

    if not dumps:
        return None

    return (time.time() - max(path.stat().st_mtime for path in dumps)) / 3600


def clean_partials(folder: Path) -> int:
    """Delete unfinished backups left behind by a run that was cut off."""

    leftovers = list(folder.glob("*.partial"))

    for path in leftovers:
        path.unlink(missing_ok=True)

    return len(leftovers)


@contextmanager
def backup_lock(folder: Path):
    """Allow only one backup at a time; a lock left by a crashed run expires."""

    folder.mkdir(parents=True, exist_ok=True)
    lock = folder / LOCK_NAME

    for _ in range(2):
        try:
            handle = os.open(lock, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
            break
        except FileExistsError:
            if time.time() - lock.stat().st_mtime < LOCK_STALE_SECONDS:
                raise BackupBusyError("Another backup is running.") from None

            lock.unlink(missing_ok=True)
    else:
        raise BackupBusyError("Another backup is running.")

    try:
        os.close(handle)
        yield
    finally:
        lock.unlink(missing_ok=True)


def run(
    url: str,
    folder: Path = BACKUP_FOLDER,
    if_due_hours: float | None = None,
    attempts: int = DEFAULT_ATTEMPTS,
    wait_seconds: float = DEFAULT_WAIT_SECONDS,
    keep_days: int = DEFAULT_KEEP_DAYS,
) -> Path | None:
    """Make a backup unless a recent one exists, trying again if it fails.

    A run that was cut off (power, network, closed window) leaves at most a
    .partial file, which the next run removes. Returns the new backup, or
    None when no backup was needed.
    """

    with backup_lock(folder):
        clean_partials(folder)

        age = newest_backup_age_hours(folder)

        if if_due_hours is not None and age is not None and age < if_due_hours:
            return None

        for attempt in range(1, attempts + 1):
            try:
                return backup(url, folder=folder, keep_days=keep_days)
            except BackupError:
                if attempt == attempts:
                    raise

                time.sleep(wait_seconds)

    return None


def main() -> int:
    """Make one backup and report where it was saved."""

    parser = argparse.ArgumentParser(description="Save a backup of the WortWerk database.")
    parser.add_argument("--env-file", type=Path, default=DEFAULT_ENV_FILE)
    parser.add_argument("--keep-days", type=int, default=DEFAULT_KEEP_DAYS)
    parser.add_argument(
        "--if-due",
        type=float,
        metavar="HOURS",
        help="Only back up when the newest backup is older than this (for scheduled runs).",
    )
    arguments = parser.parse_args()

    try:
        path = run(
            read_database_url(arguments.env_file),
            if_due_hours=arguments.if_due,
            keep_days=arguments.keep_days,
        )
    except BackupBusyError as error:
        print(f"Skipped: {error}")
        return 0
    except BackupError as error:
        print(f"Backup failed: {error}", file=sys.stderr)
        return 1

    if path is None:
        print(f"A backup newer than {arguments.if_due:g} hours exists; nothing to do.")
        return 0

    print(f"Backup saved: {path} ({path.stat().st_size // 1024} KB)")
    return 0


if __name__ == "__main__":
    sys.exit(main())