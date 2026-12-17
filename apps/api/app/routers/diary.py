from datetime import date
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Path

from app.deps import CurrentUser, DbSession, Now
from app.errors import error_response_doc
from app.schemas.diary import (
    ONE_AMOUNT_MESSAGE,
    DiaryCopy,
    DiaryDay,
    DiaryEntryResponse,
    EntryCreate,
    EntryUpdate,
)
from app.services import diary
from app.services.diary import (
    ENTRY_NOT_FOUND_MESSAGE,
    FUTURE_DATE_MESSAGE,
    NOTHING_TO_COPY_MESSAGE,
    SAME_DAY_MESSAGE,
)
from app.services.foods import FOOD_NOT_FOUND_MESSAGE
from app.services.profiles import user_today

router = APIRouter(prefix="/diary", tags=["diary"], responses={401: error_response_doc(401)})

ENTRY_NOT_FOUND_DOC = {404: error_response_doc(404, ENTRY_NOT_FOUND_MESSAGE)}
INVALID_ENTRY_ID_DOC = {
    422: error_response_doc(422, details={"entry_id": "Debe ser un identificador válido."})
}


@router.get(
    "/{date}",
    response_model=DiaryDay,
    summary="Resumen y registros de un día",
    responses={
        422: error_response_doc(
            422, details={"date": "Debe ser una fecha con el formato AAAA-MM-DD."}
        )
    },
)
def read_day(
    day: Annotated[date, Path(alias="date", examples=["2026-09-24"])],
    user: CurrentUser,
    db: DbSession,
) -> DiaryDay:
    return diary.get_day(db, user.id, day)


@router.post(
    "/{date}/copy",
    status_code=201,
    response_model=list[DiaryEntryResponse],
    summary="Copiar los registros de otro día",
    description=(
        "Copia a esta fecha los registros de `from_date`, cada uno en su tiempo de comida, "
        "o solo los de `meal`. Repite cada registro tal cual, aunque el alimento ya esté "
        "archivado: es lo que se comió."
    ),
    responses={
        404: error_response_doc(404, NOTHING_TO_COPY_MESSAGE),
        422: error_response_doc(422, details={"from_date": SAME_DAY_MESSAGE}),
    },
)
def copy_entries(
    day: Annotated[date, Path(alias="date", examples=["2026-09-24"])],
    body: DiaryCopy,
    user: CurrentUser,
    db: DbSession,
    now: Now,
) -> list[DiaryEntryResponse]:
    entries = diary.copy_entries(db, user.id, day, body, user_today(db, user.id, now))
    db.commit()
    return entries


@router.post(
    "/entries",
    status_code=201,
    response_model=DiaryEntryResponse,
    summary="Registrar un alimento",
    description="Con `servings` o con `quantity_g`, exactamente uno de los dos.",
    responses={
        404: error_response_doc(404, FOOD_NOT_FOUND_MESSAGE),
        422: error_response_doc(422, details={"quantity_g": ONE_AMOUNT_MESSAGE}),
    },
)
def create_entry(
    body: EntryCreate, user: CurrentUser, db: DbSession, now: Now
) -> DiaryEntryResponse:
    entry = diary.create_entry(db, user.id, body, user_today(db, user.id, now))
    db.commit()
    return entry


@router.patch(
    "/entries/{entry_id}",
    response_model=DiaryEntryResponse,
    summary="Cambiar la cantidad, el tiempo de comida o la fecha",
    responses=ENTRY_NOT_FOUND_DOC
    | {422: error_response_doc(422, details={"date": FUTURE_DATE_MESSAGE})},
)
def update_entry(
    entry_id: UUID, body: EntryUpdate, user: CurrentUser, db: DbSession, now: Now
) -> DiaryEntryResponse:
    entry = diary.update_entry(db, user.id, entry_id, body, user_today(db, user.id, now))
    db.commit()
    return entry


@router.delete(
    "/entries/{entry_id}",
    status_code=204,
    summary="Eliminar un registro",
    description="Deja de contar al instante. `restore` lo devuelve tal como estaba.",
    responses=ENTRY_NOT_FOUND_DOC | INVALID_ENTRY_ID_DOC,
)
def delete_entry(entry_id: UUID, user: CurrentUser, db: DbSession, now: Now) -> None:
    diary.delete_entry(db, user.id, entry_id, now)
    db.commit()


@router.post(
    "/entries/{entry_id}/restore",
    response_model=DiaryEntryResponse,
    summary="Deshacer la eliminación de un registro",
    responses=ENTRY_NOT_FOUND_DOC | INVALID_ENTRY_ID_DOC,
)
def restore_entry(entry_id: UUID, user: CurrentUser, db: DbSession) -> DiaryEntryResponse:
    entry = diary.restore_entry(db, user.id, entry_id)
    db.commit()
    return entry
