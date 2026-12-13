from fastapi import APIRouter, Depends, Query

from src.gamification.repository import GamificationRepository
from src.hints.article_rules import get_article_hint
from src.progress.repository import ProgressRepository
from src.progress.selection import get_review_overview, select_questions
from src.vocabulary.repository import VocabularyRepository
from web.api.deps import (
    get_current_user,
    get_gamification_repository,
    get_progress_repository,
    get_vocabulary_repository,
)
from web.api.schemas import (
    AnswerRequest,
    AnswerResponse,
    AwardOut,
    QuestionOut,
    RoundRequest,
)


router = APIRouter()


def _parse_levels(levels: str | None) -> list[str] | None:
    """Turn a comma-separated level string into a list."""

    if not levels:
        return None

    return [level for level in levels.split(",") if level.strip()]


@router.get("/questions", response_model=list[QuestionOut])
async def get_questions(
    count: int = Query(default=10, ge=1, le=50),
    levels: str | None = Query(
        default=None,
        description="Comma-separated CEFR levels, e.g. A1,A2",
    ),
    mode: str = Query(default="regular", pattern="^(regular|weak)$"),
    user=Depends(get_current_user),
    vocabulary: VocabularyRepository = Depends(get_vocabulary_repository),
    progress: ProgressRepository = Depends(get_progress_repository),
) -> list[QuestionOut]:
    """Return the next article questions for the logged-in user."""

    questions = select_questions(
        vocabulary,
        progress,
        user["id"],
        count,
        _parse_levels(levels),
        mode,
    )

    return [
        QuestionOut(
            word_id=question["id"],
            german=question["german"],
            level=question["level"],
        )
        for question in questions
    ]


@router.get("/overview")
async def get_overview(
    levels: str | None = Query(default=None),
    user=Depends(get_current_user),
    vocabulary: VocabularyRepository = Depends(get_vocabulary_repository),
    progress: ProgressRepository = Depends(get_progress_repository),
) -> dict:
    """Return how many words are due, new and weak for the user."""

    return get_review_overview(
        vocabulary,
        progress,
        user["id"],
        _parse_levels(levels),
    )


@router.post("/answer", response_model=AnswerResponse)
async def submit_answer(
    body: AnswerRequest,
    user=Depends(get_current_user),
    progress: ProgressRepository = Depends(get_progress_repository),
    gamification: GamificationRepository = Depends(get_gamification_repository),
) -> AnswerResponse:
    """Record an answer and return whether it was correct and what it earned."""

    result = progress.record_attempt(
        user["id"],
        body.word_id,
        body.article,
        body.response_ms,
    )

    hint = None

    if not result["is_correct"]:
        hint = get_article_hint(
            result["german"],
            result["correct_article"],
        )

    award = gamification.get_answer_award(user["id"])

    return AnswerResponse(**result, hint=hint, award=AwardOut(**award))


@router.post("/rounds", status_code=201)
async def save_round(
    body: RoundRequest,
    user=Depends(get_current_user),
    progress: ProgressRepository = Depends(get_progress_repository),
    gamification: GamificationRepository = Depends(get_gamification_repository),
) -> dict:
    """Record a finished practice round and return what it earned."""

    progress.record_round(
        user["id"],
        body.mode,
        body.total,
        body.correct,
        body.duration_ms,
    )

    return {
        "status": "saved",
        "award": gamification.get_round_award(user["id"]),
    }