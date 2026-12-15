from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query

from app.deps import CurrentUser, DbSession, Now
from app.errors import error_response_doc
from app.schemas.foods import FoodCategoryResponse, FoodDetail, FoodInput, FoodPage, RecentFood
from app.services import favorites, foods, own_foods, recent_foods
from app.services.foods import FOOD_NOT_FOUND_MESSAGE, FoodFilters
from app.services.own_foods import (
    CATALOG_FOOD_MESSAGE,
    KCAL_MISMATCH_MESSAGE,
    NAME_TAKEN_MESSAGE,
)
from app.services.profiles import user_today

MAX_PAGE_SIZE = 50
MAX_RECENT = 50

INVALID_FOOD_ID = {"food_id": "Debe ser un identificador válido."}
FOOD_NOT_FOUND_DOC = {
    404: error_response_doc(404, FOOD_NOT_FOUND_MESSAGE),
    422: error_response_doc(422, details=INVALID_FOOD_ID),
}
OWN_FOOD_DOCS = FOOD_NOT_FOUND_DOC | {403: error_response_doc(403, CATALOG_FOOD_MESSAGE)}
LABEL_DOCS = {
    409: error_response_doc(409, NAME_TAKEN_MESSAGE, {"name": NAME_TAKEN_MESSAGE}),
    422: error_response_doc(422, details={"confirm_kcal_mismatch": KCAL_MISMATCH_MESSAGE}),
}

router = APIRouter(prefix="/foods", tags=["foods"], responses={401: error_response_doc(401)})


@router.get(
    "/categories",
    response_model=list[FoodCategoryResponse],
    summary="Categorías de alimentos, en orden",
)
def read_categories(db: DbSession, _user: CurrentUser) -> list[FoodCategoryResponse]:
    return foods.list_categories(db)


@router.get(
    "",
    response_model=FoodPage,
    summary="Buscar alimentos",
    responses={422: error_response_doc(422, details={"limit": "Debe ser menor o igual que 50."})},
)
def read_foods(
    db: DbSession,
    user: CurrentUser,
    q: Annotated[
        str | None,
        Query(max_length=100, description="Texto a buscar. Ignora tildes, mayúsculas y signos."),
    ] = None,
    category: Annotated[str | None, Query(description="Id de una categoría.")] = None,
    high_protein: Annotated[bool | None, Query(description="Solo altos en proteína.")] = None,
    favorite: Annotated[bool, Query(description="Solo tus favoritos.")] = False,
    mine: Annotated[bool, Query(description="Solo los alimentos que creaste.")] = False,
    limit: Annotated[int, Query(ge=1, le=MAX_PAGE_SIZE)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> FoodPage:
    filters = FoodFilters(
        viewer_id=user.id,
        query=q,
        category_id=category,
        high_protein=high_protein,
        favorites_only=favorite,
        own_only=mine,
    )
    return foods.search_foods(db, filters, limit=limit, offset=offset)


@router.get(
    "/recent",
    response_model=list[RecentFood],
    summary="Alimentos que usaste hace poco",
    description="De tus registros de los últimos 90 días, el más reciente primero.",
    responses={422: error_response_doc(422, details={"limit": "Debe ser menor o igual que 50."})},
)
def read_recent_foods(
    db: DbSession,
    user: CurrentUser,
    now: Now,
    limit: Annotated[int, Query(ge=1, le=MAX_RECENT)] = 15,
) -> list[RecentFood]:
    return recent_foods.list_recent_foods(db, user.id, user_today(db, user.id, now), limit)


@router.post(
    "",
    status_code=201,
    response_model=FoodDetail,
    summary="Crear un alimento propio",
    description=(
        "Con los valores de su etiqueta, por porción o por 100 g. Si las kcal no cuadran "
        "con los macros, responde 422 en `confirm_kcal_mismatch`; para guardarlo igual, "
        "se envía de nuevo con `confirm_kcal_mismatch: true`."
    ),
    responses=LABEL_DOCS,
)
def create_food(body: FoodInput, db: DbSession, user: CurrentUser) -> FoodDetail:
    food = own_foods.create_food(db, user.id, body)
    db.commit()
    return food


@router.get(
    "/{food_id}",
    response_model=FoodDetail,
    summary="Detalle de un alimento",
    responses={
        404: error_response_doc(404, FOOD_NOT_FOUND_MESSAGE),
        422: error_response_doc(422, details={"food_id": "Debe ser un identificador válido."}),
    },
)
def read_food(food_id: UUID, db: DbSession, user: CurrentUser) -> FoodDetail:
    return foods.get_food_detail(db, food_id, user.id)


@router.put(
    "/{food_id}",
    response_model=FoodDetail,
    summary="Cambiar un alimento propio",
    description="Recibe el alimento completo, como al crearlo. El diario no cambia.",
    responses=OWN_FOOD_DOCS | LABEL_DOCS,
)
def replace_food(food_id: UUID, body: FoodInput, db: DbSession, user: CurrentUser) -> FoodDetail:
    food = own_foods.replace_food(db, user.id, food_id, body)
    db.commit()
    return food


@router.delete(
    "/{food_id}",
    status_code=204,
    summary="Eliminar un alimento propio",
    description="Lo archiva: sale de la búsqueda, pero el diario lo conserva.",
    responses=OWN_FOOD_DOCS,
)
def archive_food(food_id: UUID, db: DbSession, user: CurrentUser) -> None:
    own_foods.archive_food(db, user.id, food_id)
    db.commit()


@router.post(
    "/{food_id}/restore",
    response_model=FoodDetail,
    summary="Deshacer la eliminación de un alimento propio",
    responses=OWN_FOOD_DOCS | {409: LABEL_DOCS[409]},
)
def restore_food(food_id: UUID, db: DbSession, user: CurrentUser) -> FoodDetail:
    food = own_foods.restore_food(db, user.id, food_id)
    db.commit()
    return food


@router.put(
    "/{food_id}/favorite",
    status_code=204,
    summary="Marcar como favorito",
    responses=FOOD_NOT_FOUND_DOC,
)
def add_favorite(food_id: UUID, db: DbSession, user: CurrentUser) -> None:
    favorites.add_favorite(db, user.id, food_id)
    db.commit()


@router.delete(
    "/{food_id}/favorite",
    status_code=204,
    summary="Quitar de favoritos",
    responses=FOOD_NOT_FOUND_DOC,
)
def remove_favorite(food_id: UUID, db: DbSession, user: CurrentUser) -> None:
    favorites.remove_favorite(db, user.id, food_id)
    db.commit()
