from fastapi import APIRouter, Depends, HTTPException, Request, status

from src.users.rate_limit import LoginGuard
from src.users.repository import (
    IncorrectPasswordError,
    InvalidRecoveryCodeError,
    UserRepository,
)
from web.api.deps import (
    get_current_user,
    get_login_guard,
    get_user_repository,
)
from web.api.schemas import (
    AuthResponse,
    ChangePasswordRequest,
    DeleteAccountRequest,
    LoginRequest,
    RegisterRequest,
    RecoveryCodeRequest,
    ResetWithCodeRequest,
    UserOut,
)
from web.api.security import create_token


router = APIRouter()


def _user_out(user) -> UserOut:
    """Convert a user row to its public representation."""

    return UserOut(
        id=user["id"],
        username=user["username"],
        display_name=user["display_name"],
        created_at=user["created_at"],
    )


def _client_address(request: Request) -> str:
    """Return the address the request came from."""

    return request.client.host if request.client else "unknown"


def _auth_response(user, recovery_code: str | None = None) -> AuthResponse:
    """Build a token response for a user row."""

    return AuthResponse(
        token=create_token(user["id"]),
        user=_user_out(user),
        recovery_code=recovery_code,
    )


@router.post(
    "/register",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
)
async def register(
    body: RegisterRequest,
    users: UserRepository = Depends(get_user_repository),
) -> AuthResponse:
    """Create a profile and log the user in.

    The answer includes a recovery code, which is shown only this once.
    """

    user_id = users.create_user(
        body.username,
        body.password,
        body.display_name,
    )

    return _auth_response(users.get_user(user_id), users.create_recovery_code(user_id))


@router.post("/login", response_model=AuthResponse)
async def login(
    body: LoginRequest,
    request: Request,
    users: UserRepository = Depends(get_user_repository),
    guard: LoginGuard = Depends(get_login_guard),
) -> AuthResponse:
    """Log in with a username and password.

    Too many failed attempts block the username and the client address
    for a while (429), even if the next password is correct.
    """

    address = _client_address(request)

    guard.check(body.username, address)

    user = users.authenticate(body.username, body.password)

    if user is None:
        guard.record_failure(body.username, address)

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password.",
        )

    guard.record_success(body.username)

    return _auth_response(user)


@router.get("/me", response_model=UserOut)
async def me(user=Depends(get_current_user)) -> UserOut:
    """Return the logged-in user's profile."""

    return _user_out(user)


@router.post("/change-password")
async def change_password(
    body: ChangePasswordRequest,
    request: Request,
    user=Depends(get_current_user),
    users: UserRepository = Depends(get_user_repository),
    guard: LoginGuard = Depends(get_login_guard),
) -> dict:
    """Change the logged-in user's password.

    A wrong current password counts as a failed login attempt, so a
    stolen session cannot be used to guess the password.
    """

    address = _client_address(request)

    guard.check(user["username"], address)

    try:
        users.change_password(
            user["id"],
            body.current_password,
            body.new_password,
        )
    except IncorrectPasswordError:
        guard.record_failure(user["username"], address)
        raise

    guard.record_success(user["username"])

    return {"status": "ok"}


@router.post("/delete-account")
async def delete_account(
    body: DeleteAccountRequest,
    request: Request,
    user=Depends(get_current_user),
    users: UserRepository = Depends(get_user_repository),
    guard: LoginGuard = Depends(get_login_guard),
) -> dict:
    """Permanently delete the logged-in user and all their progress."""

    address = _client_address(request)

    guard.check(user["username"], address)

    try:
        users.delete_user(user["id"], body.password)
    except IncorrectPasswordError:
        guard.record_failure(user["username"], address)
        raise

    guard.record_success(user["username"])

    return {"status": "deleted"}



@router.get("/recovery-code")
async def get_recovery_code(
    user=Depends(get_current_user),
    users: UserRepository = Depends(get_user_repository),
) -> dict:
    """Tell whether the user has a recovery code (the code itself is never shown again)."""

    return {"has_code": users.has_recovery_code(user["id"])}


@router.post("/recovery-code")
async def new_recovery_code(
    body: RecoveryCodeRequest,
    request: Request,
    user=Depends(get_current_user),
    users: UserRepository = Depends(get_user_repository),
    guard: LoginGuard = Depends(get_login_guard),
) -> dict:
    """Create a new recovery code after checking the password; the old code stops working."""

    address = _client_address(request)

    guard.check(user["username"], address)

    if users.authenticate(user["username"], body.password) is None:
        guard.record_failure(user["username"], address)
        raise IncorrectPasswordError("The password is incorrect.")

    guard.record_success(user["username"])

    return {"recovery_code": users.create_recovery_code(user["id"])}


@router.post("/reset-with-code")
async def reset_with_code(
    body: ResetWithCodeRequest,
    request: Request,
    users: UserRepository = Depends(get_user_repository),
    guard: LoginGuard = Depends(get_login_guard),
) -> dict:
    """Choose a new password with a recovery code.

    Wrong codes count like failed logins, so they cannot be guessed. A
    used code stops working and a new one is returned.
    """

    address = _client_address(request)

    guard.check(body.username, address)
    users.check_password_rules(body.new_password)

    try:
        new_code = users.reset_with_code(body.username, body.recovery_code, body.new_password)
    except InvalidRecoveryCodeError:
        guard.record_failure(body.username, address)
        raise

    guard.record_success(body.username)

    return {"status": "ok", "recovery_code": new_code}