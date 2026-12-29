import os
import shutil
import time

import pytest

from scripts.backup import (
    BackupBusyError,
    BackupError,
    LOCK_NAME,
    backup,
    backup_lock,
    clean_partials,
    newest_backup_age_hours,
    prune,
    read_database_url,
    run,
)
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


# ---------- scheduled runs: due check, leftovers, lock, retries ----------


def test_the_newest_backup_age(tmp_path):
    """The age comes from the newest finished backup only."""

    assert newest_backup_age_hours(tmp_path) is None

    make_dump(tmp_path, "wortwerk-old.dump", days_old=3)
    make_dump(tmp_path, "wortwerk-new.dump", days_old=0)
    (tmp_path / "x.partial").write_text("x")

    assert newest_backup_age_hours(tmp_path) < 0.1


def test_leftover_partial_files_are_removed(tmp_path):
    """Unfinished files go, finished backups stay."""

    (tmp_path / "a.partial").write_text("x")
    keep = make_dump(tmp_path, "wortwerk-keep.dump", days_old=1)

    assert clean_partials(tmp_path) == 1
    assert keep.exists() and not list(tmp_path.glob("*.partial"))


def test_a_second_backup_cannot_start_while_one_runs(tmp_path):
    """The lock keeps two backups apart and is released afterwards."""

    with backup_lock(tmp_path):
        with pytest.raises(BackupBusyError):
            with backup_lock(tmp_path):
                pass

    assert not (tmp_path / LOCK_NAME).exists()

    with backup_lock(tmp_path):
        pass


def test_a_lock_left_by_a_crashed_run_expires(tmp_path):
    """A lock that is hours old does not block backups forever."""

    lock = tmp_path / LOCK_NAME
    lock.write_text("")
    old = time.time() - 5 * 3600
    os.utime(lock, (old, old))

    with backup_lock(tmp_path):
        pass


def test_a_recent_backup_means_nothing_to_do(tmp_path, monkeypatch):
    """With --if-due, a fresh backup stops the run before it starts a dump."""

    make_dump(tmp_path, "wortwerk-recent.dump", days_old=0)
    monkeypatch.setattr("scripts.backup.backup", lambda *a, **k: pytest.fail("must not run"))

    assert run("postgresql://x", folder=tmp_path, if_due_hours=20) is None


def test_an_old_backup_is_replaced_and_partials_are_cleaned(tmp_path, monkeypatch):
    """A due backup runs, and files from a cut-off run are removed first."""

    make_dump(tmp_path, "wortwerk-old.dump", days_old=3)
    (tmp_path / "wortwerk-cut-off.partial").write_text("x")
    made = tmp_path / "wortwerk-new.dump"
    monkeypatch.setattr("scripts.backup.backup", lambda *a, **k: made)

    assert run("postgresql://x", folder=tmp_path, if_due_hours=20) == made
    assert not list(tmp_path.glob("*.partial"))


def test_a_failed_dump_is_tried_again(tmp_path, monkeypatch):
    """A flaky connection gets a few attempts before the run gives up."""

    calls = []

    def flaky(*args, **kwargs):
        calls.append(1)

        if len(calls) < 3:
            raise BackupError("connection lost")

        return tmp_path / "wortwerk-ok.dump"

    monkeypatch.setattr("scripts.backup.backup", flaky)

    assert run("postgresql://x", folder=tmp_path, attempts=3, wait_seconds=0).name == "wortwerk-ok.dump"
    assert len(calls) == 3


def test_it_gives_up_after_the_last_attempt(tmp_path, monkeypatch):
    """After all attempts fail the error is raised so the task can run again later."""

    monkeypatch.setattr("scripts.backup.backup", lambda *a, **k: (_ for _ in ()).throw(BackupError("down")))

    with pytest.raises(BackupError):
        run("postgresql://x", folder=tmp_path, attempts=2, wait_seconds=0)

    assert not (tmp_path / LOCK_NAME).exists()