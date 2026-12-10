import math
import time
from collections import deque
from collections.abc import Callable


MAX_FAILURES_PER_USER = 5
MAX_FAILURES_PER_ADDRESS = 20
WINDOW_SECONDS = 15 * 60
MAX_TRACKED_KEYS = 10_000
MAX_KEY_LENGTH = 50


class TooManyAttemptsError(Exception):
    """Raised when too many failed password attempts were made recently."""

    def __init__(self, retry_after: int):
        self.retry_after = retry_after

        minutes = max(1, math.ceil(retry_after / 60))
        unit = "minute" if minutes == 1 else "minutes"

        super().__init__(
            f"Too many failed attempts. Try again in {minutes} {unit}."
        )


class FailureLimiter:
    """Counts recent failures per key and blocks keys with too many."""

    def __init__(
        self,
        max_failures: int,
        window_seconds: int = WINDOW_SECONDS,
        clock: Callable[[], float] = time.monotonic,
    ):
        self.max_failures = max_failures
        self.window_seconds = window_seconds
        self.clock = clock
        self._failures: dict[str, deque[float]] = {}

    def retry_after(self, key: str) -> int:
        """Return the seconds until the key may try again (0 if allowed)."""

        failures = self._recent(key)

        if len(failures) < self.max_failures:
            return 0

        # The key is free again once enough old failures have expired.
        expires_at = (
            failures[len(failures) - self.max_failures]
            + self.window_seconds
        )

        return max(1, math.ceil(expires_at - self.clock()))

    def record_failure(self, key: str) -> None:
        """Remember one failed attempt for the key."""

        self._failures.setdefault(key, deque()).append(self.clock())

        if len(self._failures) > MAX_TRACKED_KEYS:
            self._sweep()

    def reset(self, key: str) -> None:
        """Forget all failures of the key."""

        self._failures.pop(key, None)

    def _recent(self, key: str) -> deque[float]:
        """Return the failures of the key inside the time window."""

        failures = self._failures.get(key)

        if failures is None:
            return deque()

        cutoff = self.clock() - self.window_seconds

        while failures and failures[0] <= cutoff:
            failures.popleft()

        if not failures:
            del self._failures[key]

        return failures

    def _sweep(self) -> None:
        """Drop keys whose failures have all expired."""

        for key in list(self._failures):
            self._recent(key)


class LoginGuard:
    """Blocks password guessing by username and by client address.

    Both limits count failed attempts only. The username limit stops
    guessing one account's password; the address limit stops one client
    from trying many usernames. The counters live in memory, so they
    start from zero when the server restarts.
    """

    def __init__(self, clock: Callable[[], float] = time.monotonic):
        self.users = FailureLimiter(MAX_FAILURES_PER_USER, clock=clock)
        self.addresses = FailureLimiter(MAX_FAILURES_PER_ADDRESS, clock=clock)

    def check(self, username: str, address: str) -> None:
        """Raise TooManyAttemptsError if the username or address is blocked."""

        wait = max(
            self.users.retry_after(self._user_key(username)),
            self.addresses.retry_after(address),
        )

        if wait > 0:
            raise TooManyAttemptsError(wait)

    def record_failure(self, username: str, address: str) -> None:
        """Count a failed attempt against the username and the address."""

        self.users.record_failure(self._user_key(username))
        self.addresses.record_failure(address)

    def record_success(self, username: str) -> None:
        """Clear the username's failures after a correct password.

        The address counter is kept, so a client cannot reset it by
        logging in to an account of its own.
        """

        self.users.reset(self._user_key(username))

    @staticmethod
    def _user_key(username: str) -> str:
        """Normalise a username the way the login does (case, spaces)."""

        return username.strip().lower()[:MAX_KEY_LENGTH]