from datetime import date
from typing import Annotated

from fastapi import APIRouter, Path, Query

from app.deps import CurrentUser, DbSession, Now
from app.errors import error_response_doc
from app.schemas.weights import WeightDeleted, WeightPoint, WeightSaved, WeightUpdate
from app.services import weights
from app.services.dates import REVERSED_RANGE_MESSAGE
from app.services.profiles import PROFILE_NOT_FOUND_MESSAGE, user_today
from app.services.weights import (
    FUTURE_WEIGHT_MESSAGE,
    ONLY_WEIGHT_MESSAGE,
    WEIGHT_NOT_FOUND_MESSAGE,
)

router = APIRouter(prefix="/weights", tags=["weights"], responses={401: error_response_doc(401)})

# The average looks a few days back, and Python has no dates before year 1.
EARLIEST_DATE = date(1900, 1, 1)

WeightDate = Annotated[date, Path(alias="date", ge=EARLIEST_DATE, examples=["2026-09-24"])]


@router.get(
    "",
    response_model=list[WeightPoint],
    summary="Tus pesos y su promedio de 7 días",
    description="Del más antiguo al más reciente. Sin fechas, los últimos 90 días.",
    responses={422: error_response_doc(422, details={"from": REVERSED_RANGE_MESSAGE})},
)
def read_weights(
    user: CurrentUser,
    db: DbSession,
    now: Now,
    first: Annotated[date | None, Query(alias="from", ge=EARLIEST_DATE)] = None,
    last: Annotated[date | None, Query(alias="to", ge=EARLIEST_DATE)] = None,
) -> list[WeightPoint]:
    return weights.list_weights(db, user.id, first, last, user_today(db, user.id, now))


@router.put(
    "/{date}",
    response_model=WeightSaved,
    summary="Registrar o corregir el peso de un día",
    description=(
        "Si las metas no son personalizadas, se recalculan desde hoy con el promedio de los "
        "últimos 7 días."
    ),
    responses={
        404: error_response_doc(404, PROFILE_NOT_FOUND_MESSAGE),
        422: error_response_doc(422, details={"date": FUTURE_WEIGHT_MESSAGE}),
    },
)
def save_weight(
    day: WeightDate, body: WeightUpdate, user: CurrentUser, db: DbSession, now: Now
) -> WeightSaved:
    saved = weights.save_weight(db, user.id, day, body.weight_kg, user_today(db, user.id, now))
    db.commit()
    return saved


@router.delete(
    "/{date}",
    response_model=WeightDeleted,
    summary="Eliminar el peso de un día",
    description="Responde 200 y no 204 porque borrar un peso también puede cambiar la meta.",
    responses={
        404: error_response_doc(404, WEIGHT_NOT_FOUND_MESSAGE),
        409: error_response_doc(409, ONLY_WEIGHT_MESSAGE),
        422: error_response_doc(
            422, details={"date": "Debe ser una fecha con el formato AAAA-MM-DD."}
        ),
    },
)
def delete_weight(day: WeightDate, user: CurrentUser, db: DbSession, now: Now) -> WeightDeleted:
    deleted = weights.delete_weight(db, user.id, day, user_today(db, user.id, now))
    db.commit()
    return deleted
