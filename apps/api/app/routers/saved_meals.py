from uuid import UUID

from fastapi import APIRouter

from app.deps import CurrentUser, DbSession, Now
from app.errors import error_response_doc
from app.schemas.saved_meals import (
    SavedMealCreate,
    SavedMealLog,
    SavedMealLogResult,
    SavedMealRename,
    SavedMealResponse,
)
from app.services import saved_meals
from app.services.diary import FUTURE_DATE_MESSAGE
from app.services.profiles import user_today
from app.services.saved_meals import (
    NAME_TAKEN_MESSAGE,
    NOTHING_TO_LOG_MESSAGE,
    NOTHING_TO_SAVE_MESSAGE,
    SAVED_MEAL_NOT_FOUND_MESSAGE,
)

router = APIRouter(
    prefix="/saved-meals", tags=["saved-meals"], responses={401: error_response_doc(401)}
)

NOT_FOUND_DOC = {
    404: error_response_doc(404, SAVED_MEAL_NOT_FOUND_MESSAGE),
    422: error_response_doc(422, details={"meal_id": "Debe ser un identificador válido."}),
}
NAME_TAKEN_DOC = {409: error_response_doc(409, NAME_TAKEN_MESSAGE, {"name": NAME_TAKEN_MESSAGE})}


@router.get("", response_model=list[SavedMealResponse], summary="Tus comidas guardadas")
def list_saved_meals(user: CurrentUser, db: DbSession) -> list[SavedMealResponse]:
    return saved_meals.list_saved_meals(db, user.id)


@router.post(
    "",
    status_code=201,
    response_model=SavedMealResponse,
    summary="Guardar una comida del diario",
    description=(
        "Guarda los alimentos de ese tiempo de comida con sus cantidades, salvo los archivados."
    ),
    responses=NAME_TAKEN_DOC
    | {
        404: error_response_doc(404, NOTHING_TO_SAVE_MESSAGE),
        422: error_response_doc(422, details={"name": "Este campo es obligatorio."}),
    },
)
def create_saved_meal(body: SavedMealCreate, user: CurrentUser, db: DbSession) -> SavedMealResponse:
    meal = saved_meals.create_saved_meal(db, user.id, body)
    db.commit()
    return meal


@router.patch(
    "/{meal_id}",
    response_model=SavedMealResponse,
    summary="Cambiar el nombre de una comida guardada",
    responses=NOT_FOUND_DOC | NAME_TAKEN_DOC,
)
def rename_saved_meal(
    meal_id: UUID, body: SavedMealRename, user: CurrentUser, db: DbSession
) -> SavedMealResponse:
    meal = saved_meals.rename_saved_meal(db, user.id, meal_id, body)
    db.commit()
    return meal


@router.delete(
    "/{meal_id}",
    status_code=204,
    summary="Eliminar una comida guardada",
    description="`restore` la devuelve tal como estaba.",
    responses=NOT_FOUND_DOC,
)
def delete_saved_meal(meal_id: UUID, user: CurrentUser, db: DbSession, now: Now) -> None:
    saved_meals.delete_saved_meal(db, user.id, meal_id, now)
    db.commit()


@router.post(
    "/{meal_id}/restore",
    response_model=SavedMealResponse,
    summary="Deshacer la eliminación de una comida guardada",
    responses=NOT_FOUND_DOC | NAME_TAKEN_DOC,
)
def restore_saved_meal(meal_id: UUID, user: CurrentUser, db: DbSession) -> SavedMealResponse:
    meal = saved_meals.restore_saved_meal(db, user.id, meal_id)
    db.commit()
    return meal


@router.post(
    "/{meal_id}/log",
    status_code=201,
    response_model=SavedMealLogResult,
    summary="Registrar una comida guardada",
    description=(
        "Registra cada alimento con sus valores actuales. Los archivados no se agregan "
        "y vuelven en `skipped`."
    ),
    responses=NOT_FOUND_DOC
    | {
        409: error_response_doc(409, NOTHING_TO_LOG_MESSAGE),
        422: error_response_doc(422, details={"date": FUTURE_DATE_MESSAGE}),
    },
)
def log_saved_meal(
    meal_id: UUID, body: SavedMealLog, user: CurrentUser, db: DbSession, now: Now
) -> SavedMealLogResult:
    result = saved_meals.log_saved_meal(db, user.id, meal_id, body, user_today(db, user.id, now))
    db.commit()
    return result
