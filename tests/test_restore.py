import os
import shutil
import time

import pytest

from scripts.backup import backup
from scripts.restore import is_local, list_backups, restore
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