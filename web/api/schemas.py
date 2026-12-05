from pydantic import BaseModel, Field


class RegisterRequest(BaseModel):
    """Body of a profile registration request."""

    username: str
    password: str
    display_name: str | None = None


class LoginRequest(BaseModel):
    """Body of a login request."""

    username: str
    password: str


class UserOut(BaseModel):
    """Public information about a user profile."""

    id: int
    username: str
    display_name: str
    created_at: str | None = None


class AuthResponse(BaseModel):
    """Session token and the profile it belongs to."""

    token: str
    user: UserOut


class QuestionOut(BaseModel):
    """One article question.

    The correct article and the English translation are
    deliberately not included.
    """

    word_id: int
    german: str
    level: str | None


class AnswerRequest(BaseModel):
    """Body of an answer submission."""

    word_id: int
    article: str
    response_ms: int | None = Field(default=None, ge=0, le=600_000)


class AnswerResponse(BaseModel):
    """Result of a submitted answer."""

    is_correct: bool
    correct_article: str
    german: str