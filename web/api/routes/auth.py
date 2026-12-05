from fastapi import APIRouter, Depends, HTTPException, status

from src.users.repository import UserRepository
from web.api.deps import get_current_user, get_user_repository
from web.api.schemas import (
    AuthResponse,
    LoginRequest,
    RegisterRequest,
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


def _auth_response(user) -> AuthResponse:
    """Build a token response for a user row."""

    return AuthResponse(
        token=create_token(user["id"]),
        user=_user_out(user),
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
    """Create a profile and log the user in."""

    user_id = users.create_user(
        body.username,
        body.password,
        body.display_name,
    )

    return _auth_response(users.get_user(user_id))


@router.post("/login", response_model=AuthResponse)
async def login(
    body: LoginRequest,
    users: UserRepository = Depends(get_user_repository),
) -> AuthResponse:
    """Log in with a username and password."""

    user = users.authenticate(body.username, body.password)

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password.",
        )

    return _auth_response(user)


@router.get("/me", response_model=UserOut)
async def me(user=Depends(get_current_user)) -> UserOut:
    """Return the logged-in user's profile."""

    return _user_out(user)