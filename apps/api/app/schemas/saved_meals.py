import uuid
from datetime import date
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from app.models.meal_entry import Meal
from app.schemas.diary import (
    EXAMPLE_DATE,
    PAN_FRANCES_ENTRY,
    PAN_FRANCES_ID,
    DiaryEntryResponse,
    MacroTotals,
)

MealName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]

EXAMPLE_NAME = "Desayuno de gym"
EXAMPLE_ID = "7d4c1a2e-5b8f-4e3a-9c61-0a2b3c4d5e6f"
PAN_FRANCES_ITEM = {
    "food_id": PAN_FRANCES_ID,
    "food_name": "Pan francés",
    "quantity_g": 60.0,
    "servings": 2.0,
    "serving_label": "1 unidad",
    "serving_g": 30.0,
    "kcal": 175.8,
    "protein_g": 5.94,
    "available": True,
}


class SavedMealCreate(BaseModel):
    """Saves the foods of one meal of the diary, with their amounts."""

    name: MealName
    date: date
    meal: Meal

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [{"name": EXAMPLE_NAME, "date": EXAMPLE_DATE, "meal": "breakfast"}]
        }
    )


class SavedMealRename(BaseModel):
    name: MealName

    model_config = ConfigDict(json_schema_extra={"examples": [{"name": "Desayuno de semana"}]})


class SavedMealLog(BaseModel):
    date: date
    meal: Meal

    model_config = ConfigDict(
        json_schema_extra={"examples": [{"date": EXAMPLE_DATE, "meal": "breakfast"}]}
    )


class SavedMealItemResponse(BaseModel):
    food_id: uuid.UUID
    food_name: str = Field(description="El nombre actual del alimento.")
    quantity_g: float
    servings: float | None = Field(description="Null si se guardó en gramos.")
    serving_label: str
    serving_g: float
    kcal: float = Field(description="Con los valores actuales del alimento.")
    protein_g: float
    available: bool = Field(
        description="False si el alimento se archivó: no se registra ni cuenta en los totales."
    )


class SavedMealResponse(BaseModel):
    id: uuid.UUID
    name: str
    items: list[SavedMealItemResponse]
    totals: MacroTotals = Field(description="De los alimentos disponibles, con sus valores de hoy.")

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "id": EXAMPLE_ID,
                    "name": EXAMPLE_NAME,
                    "items": [PAN_FRANCES_ITEM],
                    "totals": {"kcal": 175.8, "protein_g": 5.9, "carbs_g": 31.6, "fat_g": 2.6},
                }
            ]
        }
    )


class SkippedFood(BaseModel):
    food_id: uuid.UUID
    food_name: str


class SavedMealLogResult(BaseModel):
    entries: list[DiaryEntryResponse]
    skipped: list[SkippedFood] = Field(description="Los alimentos archivados, que no se agregaron.")

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "entries": [PAN_FRANCES_ENTRY | {"date": EXAMPLE_DATE, "meal": "breakfast"}],
                    "skipped": [],
                }
            ]
        }
    )
