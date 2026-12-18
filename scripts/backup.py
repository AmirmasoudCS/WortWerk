import argparse
import glob
import os
import shutil
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path

from config.paths import ROOT


BACKUP_FOLDER = ROOT / "backups"
DEFAULT_ENV_FILE = ROOT / ".env.neon"
DEFAULT_KEEP_DAYS = 30
ALWAYS_KEEP = 5


class BackupError(Exception):
    """Raised when a backup cannot be made."""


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


def main() -> int:
    """Make one backup and report where it was saved."""

    parser = argparse.ArgumentParser(description="Save a backup of the WortWerk database.")
    parser.add_argument("--env-file", type=Path, default=DEFAULT_ENV_FILE)
    parser.add_argument("--keep-days", type=int, default=DEFAULT_KEEP_DAYS)
    arguments = parser.parse_args()

    try:
        path = backup(read_database_url(arguments.env_file), keep_days=arguments.keep_days)
    except BackupError as error:
        print(f"Backup failed: {error}", file=sys.stderr)
        return 1

    print(f"Backup saved: {path} ({path.stat().st_size // 1024} KB)")
    return 0


if __name__ == "__main__":
    sys.exit(main())