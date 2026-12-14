from datetime import date
from typing import Annotated

from fastapi import APIRouter, Query

from app.deps import CurrentUser, DbSession, Now
from app.errors import error_response_doc
from app.schemas.stats import DayStats, StatsSummary, SummaryDays
from app.services import stats
from app.services.profiles import user_today
from app.services.stats import TOO_MANY_DAYS_MESSAGE

router = APIRouter(prefix="/stats", tags=["stats"], responses={401: error_response_doc(401)})


@router.get(
    "/daily",
    response_model=list[DayStats],
    summary="Consumo y metas de cada día",
    description="Un elemento por día, también los que no tienen registros. Máximo 92 días.",
    responses={422: error_response_doc(422, details={"from": TOO_MANY_DAYS_MESSAGE})},
)
def read_daily(
    user: CurrentUser,
    db: DbSession,
    first: Annotated[date, Query(alias="from", examples=["2026-09-17"])],
    last: Annotated[date, Query(alias="to", examples=["2026-09-24"])],
) -> list[DayStats]:
    return stats.daily_stats(db, user.id, first, last)


@router.get(
    "/summary",
    response_model=StatsSummary,
    summary="Promedios y cumplimiento",
    description="De los 7 o 30 días anteriores a hoy, contando solo los que tienen registros.",
    responses={
        422: error_response_doc(422, details={"days": "Elige uno de los valores permitidos."})
    },
)
def read_summary(
    user: CurrentUser, db: DbSession, now: Now, days: SummaryDays = SummaryDays.WEEK
) -> StatsSummary:
    return stats.summary(db, user.id, days, user_today(db, user.id, now))
