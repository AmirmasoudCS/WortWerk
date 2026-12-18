import hashlib
import hmac
import os
import secrets
import time

from config.paths import DATA


SECRET_FILE = DATA / "secret.key"
TOKEN_LIFETIME_SECONDS = 30 * 24 * 60 * 60

_secret: bytes | None = None


def _get_secret() -> bytes:
    """Return the token signing secret.

    Uses the WORTWERK_SECRET environment variable when set,
    otherwise a key file that is created on first use.
    """

    global _secret

    if _secret is not None:
        return _secret

    from_env = os.environ.get("WORTWERK_SECRET")

    if from_env:
        _secret = from_env.encode("utf-8")
        return _secret

    # A hosted server's files are lost on restart, which would log everyone out.
    if os.environ.get("WORTWERK_ENV") == "production":
        raise RuntimeError("WORTWERK_SECRET must be set in production.")

    if not SECRET_FILE.exists():
        SECRET_FILE.parent.mkdir(parents=True, exist_ok=True)
        SECRET_FILE.write_text(
            secrets.token_hex(32),
            encoding="utf-8",
        )

    _secret = (
        SECRET_FILE.read_text(encoding="utf-8")
        .strip()
        .encode("utf-8")
    )

    return _secret


def ensure_secret() -> None:
    """Fail at start-up, not at the first login, when the secret is missing."""

    _get_secret()


def _sign(payload: str) -> str:
    """Return the HMAC signature of a token payload."""

    return hmac.new(
        _get_secret(),
        payload.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def create_token(user_id: int) -> str:
    """Create a signed session token for a user."""

    expires_at = int(time.time()) + TOKEN_LIFETIME_SECONDS
    payload = f"{user_id}.{expires_at}"

    return f"{payload}.{_sign(payload)}"


def verify_token(token: str) -> int | None:
    """Return the user ID for a valid, unexpired token, otherwise None."""

    parts = token.split(".")

    if len(parts) != 3:
        return None

    user_id, expires_at, signature = parts

    if not hmac.compare_digest(
        signature,
        _sign(f"{user_id}.{expires_at}"),
    ):
        return None

    try:
        if int(expires_at) < time.time():
            return None

        return int(user_id)
    except ValueError:
        return None