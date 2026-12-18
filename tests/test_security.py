import pytest

from web.api import security


@pytest.fixture(autouse=True)
def fixed_secret(monkeypatch):
    """Use a fixed signing secret instead of the key file."""

    monkeypatch.setenv("WORTWERK_SECRET", "test-secret")
    monkeypatch.setattr(security, "_secret", None)


def test_token_round_trip():
    """A fresh token gives back its user ID."""

    assert security.verify_token(security.create_token(7)) == 7


def test_tampered_signature_is_rejected():
    """Changing the signature invalidates the token."""

    token = security.create_token(7)
    last = "0" if token[-1] != "0" else "1"

    assert security.verify_token(token[:-1] + last) is None


def test_tampered_user_id_is_rejected():
    """A token cannot be reused for another user."""

    user_id, expires_at, signature = security.create_token(7).split(".")

    assert security.verify_token(f"8.{expires_at}.{signature}") is None


def test_expired_token_is_rejected(monkeypatch):
    """Tokens stop working after their lifetime."""

    monkeypatch.setattr(security, "TOKEN_LIFETIME_SECONDS", -10)

    assert security.verify_token(security.create_token(7)) is None


@pytest.mark.parametrize("token", ["", "garbage", "a.b", "7.9999999999.abc"])
def test_malformed_tokens_are_rejected(token):
    """Anything that is not a valid token returns nothing."""

    assert security.verify_token(token) is None


def test_token_signed_with_another_secret_is_rejected(monkeypatch):
    """Tokens only work with the secret that created them."""

    token = security.create_token(7)

    monkeypatch.setenv("WORTWERK_SECRET", "another-secret")
    monkeypatch.setattr(security, "_secret", None)

    assert security.verify_token(token) is None


def test_production_needs_a_secret(monkeypatch):
    """A hosted server refuses to start without WORTWERK_SECRET."""

    monkeypatch.setenv("WORTWERK_ENV", "production")
    monkeypatch.delenv("WORTWERK_SECRET")

    with pytest.raises(RuntimeError):
        security.ensure_secret()


def test_production_accepts_the_environment_secret(monkeypatch):
    """With a secret set, a hosted server starts and signs tokens."""

    monkeypatch.setenv("WORTWERK_ENV", "production")
    security.ensure_secret()

    assert security.verify_token(security.create_token(5)) == 5