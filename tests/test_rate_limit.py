import pytest

from src.users import rate_limit
from src.users.rate_limit import (
    MAX_FAILURES_PER_ADDRESS,
    MAX_FAILURES_PER_USER,
    WINDOW_SECONDS,
    FailureLimiter,
    LoginGuard,
    TooManyAttemptsError,
)


@pytest.fixture
def limiter(fake_clock):
    """A limiter that blocks a key after three failures."""

    return FailureLimiter(3, clock=fake_clock)


def fail(limiter, key, times):
    for _ in range(times):
        limiter.record_failure(key)


def test_key_is_allowed_below_the_limit(limiter):
    fail(limiter, "anna", 2)

    assert limiter.retry_after("anna") == 0


def test_key_is_blocked_at_the_limit(limiter):
    fail(limiter, "anna", 3)

    assert limiter.retry_after("anna") == WINDOW_SECONDS


def test_retry_after_counts_down(limiter, fake_clock):
    fail(limiter, "anna", 3)
    fake_clock.advance(100)

    assert limiter.retry_after("anna") == WINDOW_SECONDS - 100


def test_block_ends_when_the_window_has_passed(limiter, fake_clock):
    fail(limiter, "anna", 3)
    fake_clock.advance(WINDOW_SECONDS)

    assert limiter.retry_after("anna") == 0


def test_old_failures_do_not_count(limiter, fake_clock):
    fail(limiter, "anna", 2)
    fake_clock.advance(WINDOW_SECONDS)
    fail(limiter, "anna", 2)

    assert limiter.retry_after("anna") == 0


def test_keys_are_counted_separately(limiter):
    fail(limiter, "anna", 3)

    assert limiter.retry_after("anna") > 0
    assert limiter.retry_after("ben_k") == 0


def test_reset_forgets_the_failures(limiter):
    fail(limiter, "anna", 3)

    limiter.reset("anna")

    assert limiter.retry_after("anna") == 0


def test_reset_of_unknown_key_is_harmless(limiter):
    limiter.reset("niemand")

    assert limiter.retry_after("niemand") == 0


def test_expired_keys_are_swept(limiter, fake_clock, monkeypatch):
    """Keys that are no longer blocked do not pile up in memory."""

    monkeypatch.setattr(rate_limit, "MAX_TRACKED_KEYS", 5)

    for number in range(5):
        limiter.record_failure(f"user{number}")

    fake_clock.advance(WINDOW_SECONDS)
    limiter.record_failure("one_more")

    assert list(limiter._failures) == ["one_more"]


def test_error_message_names_the_wait():
    assert "1 minute." in str(TooManyAttemptsError(30))
    assert "5 minutes." in str(TooManyAttemptsError(5 * 60))
    assert "2 minutes." in str(TooManyAttemptsError(61))
    assert TooManyAttemptsError(61).retry_after == 61


def guard_fail(guard, username, address, times):
    for _ in range(times):
        guard.record_failure(username, address)


def test_guard_blocks_a_username_after_repeated_failures(login_guard):
    guard_fail(login_guard, "anna", "1.1.1.1", MAX_FAILURES_PER_USER)

    with pytest.raises(TooManyAttemptsError):
        login_guard.check("anna", "1.1.1.1")


def test_guard_blocks_the_username_from_any_address(login_guard):
    guard_fail(login_guard, "anna", "1.1.1.1", MAX_FAILURES_PER_USER)

    with pytest.raises(TooManyAttemptsError):
        login_guard.check("anna", "2.2.2.2")


def test_guard_ignores_username_case_and_spaces(login_guard):
    guard_fail(login_guard, "ANNA", "1.1.1.1", MAX_FAILURES_PER_USER)

    with pytest.raises(TooManyAttemptsError):
        login_guard.check("  anna ", "2.2.2.2")


def test_guard_does_not_block_other_usernames(login_guard):
    guard_fail(login_guard, "anna", "1.1.1.1", MAX_FAILURES_PER_USER)

    login_guard.check("ben_k", "2.2.2.2")


def test_guard_blocks_an_address_that_tries_many_usernames(login_guard):
    for number in range(MAX_FAILURES_PER_ADDRESS):
        login_guard.record_failure(f"user{number}", "1.1.1.1")

    with pytest.raises(TooManyAttemptsError):
        login_guard.check("someone_new", "1.1.1.1")

    login_guard.check("someone_new", "2.2.2.2")


def test_guard_success_clears_the_username_only(login_guard):
    guard_fail(login_guard, "anna", "1.1.1.1", MAX_FAILURES_PER_USER - 1)

    login_guard.record_success("anna")
    login_guard.check("anna", "1.1.1.1")
    guard_fail(login_guard, "anna", "1.1.1.1", MAX_FAILURES_PER_USER - 1)
    login_guard.check("anna", "1.1.1.1")

    assert login_guard.addresses._failures["1.1.1.1"]
    assert len(login_guard.addresses._failures["1.1.1.1"]) == (
        2 * (MAX_FAILURES_PER_USER - 1)
    )


def test_guard_block_reports_the_wait(login_guard, fake_clock):
    guard_fail(login_guard, "anna", "1.1.1.1", MAX_FAILURES_PER_USER)
    fake_clock.advance(60)

    with pytest.raises(TooManyAttemptsError) as error:
        login_guard.check("anna", "1.1.1.1")

    assert error.value.retry_after == WINDOW_SECONDS - 60


def test_guard_works_with_its_default_clock():
    guard = LoginGuard()

    guard.record_failure("anna", "1.1.1.1")
    guard.check("anna", "1.1.1.1")