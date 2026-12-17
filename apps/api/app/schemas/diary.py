import uuid
from datetime import date
from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, ValidationInfo, field_validator

from app.models.meal_entry import MAX_QUANTITY_G, Meal
from app.schemas.foods import NutrientValues
from app.schemas.targets import CASE_A_TARGETS

# Inside a class, a field called "date" with a default value hides the type.
LocalDate = date

ONE_AMOUNT_MESSAGE = "Indica la cantidad en porciones o en gramos, solo una de las dos."

Servings = Annotated[Decimal, Field(gt=0, lt=1000, decimal_places=2)]
QuantityG = Annotated[Decimal, Field(ge=Decimal("0.1"), le=MAX_QUANTITY_G, decimal_places=1)]

EXAMPLE_DATE = "2026-09-24"
PAN_FRANCES_ID = "0f6f4c1e-8f0b-4c39-9a55-6f2f6d1f7a10"
PAN_FRANCES_ENTRY = {
    "id": "3b1f8a52-6a0e-4d0c-8a3e-2f6a3d3c5b21",
    "food_id": PAN_FRANCES_ID,
    "food_name": "Pan francés",
    "quantity_g": 60.0,
    "servings": 2.0,
    "serving_label": "1 unidad",
    "serving_g": 30.0,
    "kcal": 175.8,
    "protein_g": 5.94,
    "carbs_g": 31.62,
    "fat_g": 2.58,
    "fiber_g": 1.38,
    "alcohol_g": 0.0,
    "animal_protein_g": 0.0,
}


class EntryCreate(BaseModel):
    date: date
    meal: Meal
    food_id: uuid.UUID
    servings: Servings | None = None
    quantity_g: QuantityG | None = Field(default=None, validate_default=True)
    serving_id: uuid.UUID | None = Field(
        default=None,
        description="Una de las porciones extra del alimento. Sin ella, la porción típica.",
    )

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "date": EXAMPLE_DATE,
                    "meal": "breakfast",
                    "food_id": PAN_FRANCES_ID,
                    "servings": 2,
                }
            ]
        }
    )

    @field_validator("quantity_g")
    @classmethod
    def has_one_amount(cls, quantity_g: Decimal | None, info: ValidationInfo) -> Decimal | None:
        # Without "servings" in the data, that field already has its own error.
        if "servings" in info.data and (quantity_g is None) == (info.data["servings"] is None):
            raise ValueError(ONE_AMOUNT_MESSAGE)
        return quantity_g


class EntryUpdate(BaseModel):
    """Only what changes. Without an amount, the quantity stays as it was."""

    date: LocalDate | None = None
    meal: Meal | None = None
    servings: Servings | None = None
    quantity_g: QuantityG | None = None

    model_config = ConfigDict(json_schema_extra={"examples": [{"servings": 3, "meal": "lunch"}]})

    @field_validator("quantity_g")
    @classmethod
    def has_at_most_one_amount(
        cls, quantity_g: Decimal | None, info: ValidationInfo
    ) -> Decimal | None:
        if quantity_g is not None and info.data.get("servings") is not None:
            raise ValueError(ONE_AMOUNT_MESSAGE)
        return quantity_g


class DiaryCopy(BaseModel):
    from_date: date
    meal: Meal | None = Field(
        default=None, description="Solo ese tiempo de comida. Sin él, el día entero."
    )

    model_config = ConfigDict(
        json_schema_extra={"examples": [{"from_date": "2026-09-23", "meal": "breakfast"}]}
    )


class DiaryEntry(NutrientValues):
    id: uuid.UUID
    food_id: uuid.UUID
    food_name: str
    quantity_g: float
    servings: float | None = Field(description="Null si se registró en gramos.")
    serving_label: str
    serving_g: float = Field(description="Gramos de una porción cuando se registró.")
    animal_protein_g: float


class DiaryEntryResponse(DiaryEntry):
    date: date
    meal: Meal

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [PAN_FRANCES_ENTRY | {"date": EXAMPLE_DATE, "meal": "breakfast"}]
        }
    )


class MacroTotals(BaseModel):
    kcal: float
    protein_g: float
    carbs_g: float
    fat_g: float


class DayTargets(BaseModel):
    kcal: int
    protein_g: int
    carbs_g: int
    fat_g: int
    fiber_g: int

    model_config = ConfigDict(from_attributes=True)


class MealProtein(BaseModel):
    meal: Meal
    protein_g: float


class FoodProtein(BaseModel):
    food_id: uuid.UUID
    name: str
    protein_g: float


class DayProtein(BaseModel):
    animal_g: float
    plant_g: float
    animal_pct: int
    per_meal_reference_g: float | None = Field(
        description="0.4 g por kg de peso, orientativa para las comidas principales."
    )
    by_meal: list[MealProtein] = Field(description="Solo los tiempos de comida con registros.")
    top_foods: list[FoodProtein] = Field(description="Los 5 alimentos que más aportaron.")


class DiaryMeal(BaseModel):
    meal: Meal
    totals: MacroTotals
    entries: list[DiaryEntry]


class DiaryDay(BaseModel):
    date: date
    targets: DayTargets | None = Field(description="Metas vigentes ese día.")
    totals: NutrientValues
    remaining: MacroTotals | None = Field(description="Meta menos consumido; puede ser negativo.")
    protein: DayProtein
    meals: list[DiaryMeal] = Field(description="Los 5 tiempos de comida, aunque estén vacíos.")

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "date": EXAMPLE_DATE,
                    "targets": CASE_A_TARGETS,
                    "totals": {
                        "kcal": 175.8,
                        "protein_g": 5.9,
                        "carbs_g": 31.6,
                        "fat_g": 2.6,
                        "fiber_g": 1.4,
                        "alcohol_g": 0.0,
                    },
                    "remaining": {
                        "kcal": 3104.2,
                        "protein_g": 129.1,
                        "carbs_g": 448.4,
                        "fat_g": 88.4,
                    },
                    "protein": {
                        "animal_g": 0.0,
                        "plant_g": 5.9,
                        "animal_pct": 0,
                        "per_meal_reference_g": 30.0,
                        "by_meal": [{"meal": "breakfast", "protein_g": 5.9}],
                        "top_foods": [
                            {"food_id": PAN_FRANCES_ID, "name": "Pan francés", "protein_g": 5.9}
                        ],
                    },
                    "meals": [
                        {
                            "meal": "breakfast",
                            "totals": {
                                "kcal": 175.8,
                                "protein_g": 5.9,
                                "carbs_g": 31.6,
                                "fat_g": 2.6,
                            },
                            "entries": [PAN_FRANCES_ENTRY],
                        },
                        *(
                            {
                                "meal": meal,
                                "totals": {
                                    "kcal": 0.0,
                                    "protein_g": 0.0,
                                    "carbs_g": 0.0,
                                    "fat_g": 0.0,
                                },
                                "entries": [],
                            }
                            for meal in ("mid_morning", "lunch", "afternoon_snack", "dinner")
                        ),
                    ],
                }
            ]
        }
    )
