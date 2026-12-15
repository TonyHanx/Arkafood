from uuid import UUID

from sqlalchemy import delete
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.models.food import FoodFavorite
from app.services.foods import find_loggable_food, find_visible_food


def add_favorite(session: Session, user_id: UUID, food_id: UUID) -> None:
    """Adding it twice leaves a single favorite, so a retry is safe."""
    find_loggable_food(session, food_id, user_id)
    session.execute(
        insert(FoodFavorite)
        .values(user_id=user_id, food_id=food_id)
        .on_conflict_do_nothing(index_elements=[FoodFavorite.user_id, FoodFavorite.food_id])
    )


def remove_favorite(session: Session, user_id: UUID, food_id: UUID) -> None:
    """Also works on archived foods, so their star can be taken off."""
    find_visible_food(session, food_id, user_id)
    session.execute(
        delete(FoodFavorite).where(FoodFavorite.user_id == user_id, FoodFavorite.food_id == food_id)
    )
