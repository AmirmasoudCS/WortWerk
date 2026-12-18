import os
import shutil
import time

import pytest

from scripts.backup import BackupError, backup, prune, read_database_url
from tests.conftest import TEST_URL


def make_dump(folder, name: str, days_old: int):
    """Create an empty backup file that looks days_old days old."""

    path = folder / name
    path.write_text("x")
    stamp = time.time() - days_old * 86400
    os.utime(path, (stamp, stamp))

    return path


def test_prune_removes_old_backups_but_keeps_the_newest(tmp_path):
    """Old backups go, but the newest few always stay."""

    old = [make_dump(tmp_path, f"wortwerk-{n}.dump", 60 + n) for n in range(3)]

    assert prune(tmp_path, keep_days=30) == []

    recent = [make_dump(tmp_path, f"wortwerk-new{n}.dump", n) for n in range(5)]

    assert sorted(prune(tmp_path, keep_days=30)) == sorted(old)
    assert all(path.exists() for path in recent)


def test_reads_the_address_from_the_env_file(tmp_path, monkeypatch):
    """The env file wins over DATABASE_URL, and quotes are removed."""

    monkeypatch.setenv("DATABASE_URL", "postgresql://from-env")
    env_file = tmp_path / ".env.neon"

    assert read_database_url(env_file) == "postgresql://from-env"

    env_file.write_text('DATABASE_URL="postgresql://from-file"\n')

    assert read_database_url(env_file) == "postgresql://from-file"


def test_missing_address_is_reported(tmp_path, monkeypatch):
    """Without an address the backup refuses to guess one."""

    monkeypatch.delenv("DATABASE_URL", raising=False)

    with pytest.raises(BackupError):
        read_database_url(tmp_path / "missing")


@pytest.mark.skipif(shutil.which("pg_dump") is None, reason="pg_dump is not installed")
def test_backup_creates_a_readable_dump(db, tmp_path):
    """A backup of the test database is saved and passes the read-back check."""

    path = backup(TEST_URL, folder=tmp_path)

    assert path.exists() and path.stat().st_size > 0
    assert not list(tmp_path.glob("*.partial"))


def test_a_wrong_address_leaves_no_file(tmp_path):
    """A failed dump does not leave a half-written backup behind."""

    with pytest.raises(BackupError):
        backup("postgresql://nobody@127.0.0.1:1/missing", folder=tmp_path)

    assert list(tmp_path.iterdir()) == []