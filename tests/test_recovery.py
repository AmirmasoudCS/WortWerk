import pytest

from src.users.repository import (
    InvalidPasswordError,
    InvalidRecoveryCodeError,
    UserRepository,
)


@pytest.fixture
def users(db):
    """The user repository on the test database."""

    return UserRepository(db)


def test_codes_look_like_four_groups(users, user_id):
    """The code is 16 characters in four groups without look-alike letters."""

    code = users.create_recovery_code(user_id)

    assert len(code) == 19 and code.count("-") == 3
    assert not set(code) & set("ILO01")


def test_only_a_hash_is_stored(db, users, user_id):
    """The database never holds the code itself."""

    code = users.create_recovery_code(user_id)

    assert code.replace("-", "") not in db.fetch_one("SELECT code_hash FROM user_recovery")["code_hash"]


def test_reset_changes_the_password_and_replaces_the_code(users, user_id):
    """A used code stops working and a new one is returned."""

    username = users.get_user(user_id)["username"]
    code = users.create_recovery_code(user_id)

    new_code = users.reset_with_code(username, code.lower().replace("-", " "), "neues-passwort")

    assert users.authenticate(username, "neues-passwort") is not None
    assert new_code != code

    with pytest.raises(InvalidRecoveryCodeError):
        users.reset_with_code(username, code, "wieder-neu-123")


def test_wrong_codes_and_unknown_users_get_the_same_error(users, user_id):
    """Nobody can tell whether a username exists."""

    username = users.get_user(user_id)["username"]

    with pytest.raises(InvalidRecoveryCodeError):
        users.reset_with_code(username, "AAAA-AAAA-AAAA-AAAA", "neues-passwort")

    with pytest.raises(InvalidRecoveryCodeError):
        users.reset_with_code("nobody", "AAAA-AAAA-AAAA-AAAA", "neues-passwort")


def test_a_weak_password_keeps_the_code(users, user_id):
    """A refused password does not use up the code."""

    username = users.get_user(user_id)["username"]
    code = users.create_recovery_code(user_id)

    with pytest.raises(InvalidPasswordError):
        users.reset_with_code(username, code, "x")

    users.reset_with_code(username, code, "gutes-passwort")


def test_a_new_code_replaces_the_old_one(users, user_id):
    """Only the newest code works."""

    username = users.get_user(user_id)["username"]
    old = users.create_recovery_code(user_id)
    users.create_recovery_code(user_id)

    with pytest.raises(InvalidRecoveryCodeError):
        users.reset_with_code(username, old, "neues-passwort")