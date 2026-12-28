import os
import shutil
import time

import pytest

from scripts.backup import backup
from scripts.restore import harmful_errors, is_local, list_backups, restore
from tests.conftest import TEST_URL


def test_backups_are_listed_newest_first(tmp_path):
    """The newest file comes first and other files are ignored."""

    for name, days_old in (("a.dump", 3), ("b.dump", 1), ("c.dump", 2)):
        path = tmp_path / name
        path.write_text("x")
        stamp = time.time() - days_old * 86400
        os.utime(path, (stamp, stamp))

    (tmp_path / "notes.txt").write_text("x")

    assert [path.name for path in list_backups(tmp_path)] == ["b.dump", "c.dump", "a.dump"]


@pytest.mark.parametrize(
    ("url", "expected"),
    [
        ("postgresql://u:p@127.0.0.1:5432/wortwerk", True),
        ("postgresql://u:p@localhost/wortwerk", True),
        ("postgresql://u:p@ep-cool-123.eu-central-1.aws.neon.tech/neondb", False),
    ],
)
def test_local_addresses(url, expected):
    """Only addresses on this computer count as local."""

    assert is_local(url) is expected


@pytest.mark.skipif(shutil.which("pg_restore") is None, reason="PostgreSQL tools are missing")
def test_restore_brings_the_data_back(db, words, tmp_path):
    """Deleted rows return after restoring, and a safety copy is made first."""

    count = db.fetch_one("SELECT COUNT(*) AS count FROM vocabulary")["count"]
    dump = backup(TEST_URL, folder=tmp_path)
    db.execute("DELETE FROM vocabulary")

    safety = restore(TEST_URL, dump, folder=tmp_path)

    assert safety.name.startswith("before-restore-")
    assert db.fetch_one("SELECT COUNT(*) AS count FROM vocabulary")["count"] == count


NEWER_CLIENT = """pg_restore: error: could not execute query: ERROR:  unrecognized configuration parameter "transaction_timeout"
Command was: SET transaction_timeout = 0;
pg_restore: warning: errors ignored on restore: 1"""


def test_settings_unknown_to_an_older_server_are_not_harmful():
    """A dump from a newer PostgreSQL still restores into an older one."""

    assert harmful_errors(NEWER_CLIENT) == []


def test_real_restore_errors_are_still_reported():
    """Only the harmless SET errors are ignored."""

    stderr = NEWER_CLIENT + """
pg_restore: error: could not execute query: ERROR:  relation "users" already exists
Command was: CREATE TABLE public.users (id integer);"""

    problems = harmful_errors(stderr)

    assert len(problems) == 1 and "already exists" in problems[0]