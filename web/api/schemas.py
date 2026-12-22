from pydantic import BaseModel, ConfigDict, Field


class RegisterRequest(BaseModel):
    """Body of a profile registration request."""

    username: str
    password: str
    display_name: str | None = None


class LoginRequest(BaseModel):
    """Body of a login request."""

    username: str
    password: str


class ChangePasswordRequest(BaseModel):
    """Body of a password change request."""

    current_password: str
    new_password: str


class DeleteAccountRequest(BaseModel):
    """Body of an account deletion request."""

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
    recovery_code: str | None = None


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


class HintOut(BaseModel):
    """A short article hint shown after a wrong answer."""

    text: str
    is_exception: bool


class AchievementBrief(BaseModel):
    """An achievement that was just unlocked."""

    id: str
    group: str
    tier: str | None
    name: str
    description: str


class CosmeticBrief(BaseModel):
    """A cosmetic (title, emblem, banner or colour) that was just unlocked."""

    id: str
    type: str
    name: str
    detail: str | None
    icon: str | None


class CosmeticsUpdate(BaseModel):
    """The cosmetics to choose; a field that is left out stays as it is."""

    model_config = ConfigDict(extra="forbid")

    title: str | None = None
    emblem: str | None = None
    banner: str | None = None


class AwardOut(BaseModel):
    """What an answer or a finished round earned."""

    points_earned: int
    parts: dict[str, int]
    points_total: int
    level: int
    leveled_up: bool
    achievements: list[AchievementBrief] = []
    cosmetics: list[CosmeticBrief] = []


class AnswerResponse(BaseModel):
    """Result of a submitted answer."""

    is_correct: bool
    correct_article: str
    german: str
    hint: HintOut | None = None
    award: AwardOut


class RoundRequest(BaseModel):
    """Body of a finished-round submission."""

    mode: str = "regular"
    total: int = Field(ge=1, le=50)
    correct: int = Field(ge=0, le=50)
    duration_ms: int = Field(ge=0, le=10_800_000)


class DailyUpdate(BaseModel):
    """Daily settings to change; a field that is left out stays as it is."""

    model_config = ConfigDict(extra="forbid")

    timezone: str | None = Field(default=None, max_length=64)
    daily_goal: int | None = None



class RecoveryCodeRequest(BaseModel):
    """Body of a request for a new recovery code."""

    password: str


class ResetWithCodeRequest(BaseModel):
    """Body of a password reset with a recovery code."""

    username: str
    recovery_code: str
    new_password: str