from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query

from app.deps import CurrentUser, DbSession
from app.errors import error_response_doc
from app.schemas.foods import FoodCategoryResponse, FoodDetail, FoodPage
from app.services import foods
from app.services.foods import FOOD_NOT_FOUND_MESSAGE, FoodFilters

MAX_PAGE_SIZE = 50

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
    limit: Annotated[int, Query(ge=1, le=MAX_PAGE_SIZE)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> FoodPage:
    filters = FoodFilters(
        viewer_id=user.id, query=q, category_id=category, high_protein=high_protein
    )
    return foods.search_foods(db, filters, limit=limit, offset=offset)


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
