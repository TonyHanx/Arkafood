from datetime import date
from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, ValidationInfo, field_validator

from app.services.nutrition import DEFAULT_FAT_PCT, GOAL_RATES_KG_WEEK, ActivityLevel, Goal, Sex

INVALID_RATE_MESSAGE = "Elige un ritmo válido para tu objetivo."

WeightKg = Annotated[Decimal, Field(ge=25, le=350, decimal_places=2)]

CASE_A_PROFILE = {
    "sex": "male",
    "birth_date": "2005-03-10",
    "height_cm": 175,
    "activity_level": "high",
    "goal": "gain",
    "goal_rate_kg_week": 0.25,
    "protein_g_per_kg": 1.8,
    "fat_pct": 25,
}


class ProfileInputs(BaseModel):
    """Everything the targets are computed from, except the weight."""

    sex: Sex = Field(description="Sexo para el cálculo: solo se usa en la fórmula de la TMB.")
    birth_date: date
    height_cm: Decimal = Field(ge=100, le=250, decimal_places=1)
    activity_level: ActivityLevel
    goal: Goal
    goal_rate_kg_week: Decimal = Field(
        ge=0, le=Decimal("0.75"), decimal_places=2, description="Depende del objetivo (4.3)."
    )
    protein_g_per_kg: Decimal = Field(ge=Decimal("1.2"), le=Decimal("2.4"), decimal_places=1)
    fat_pct: Decimal = Field(default=DEFAULT_FAT_PCT, ge=20, le=35, decimal_places=1)

    @field_validator("goal_rate_kg_week")
    @classmethod
    def rate_matches_goal(cls, rate: Decimal, info: ValidationInfo) -> Decimal:
        goal = info.data.get("goal")
        if goal is not None and rate not in GOAL_RATES_KG_WEEK[goal]:
            raise ValueError(INVALID_RATE_MESSAGE)
        return rate


class ProfileUpdate(ProfileInputs):
    weight_kg: WeightKg | None = Field(
        default=None,
        description="Peso de hoy. Obligatorio la primera vez; si llega, se guarda como el de hoy.",
    )

    model_config = ConfigDict(json_schema_extra={"examples": [CASE_A_PROFILE | {"weight_kg": 75}]})


class ProfileResponse(BaseModel):
    sex: Sex
    birth_date: date
    height_cm: float
    activity_level: ActivityLevel
    goal: Goal
    goal_rate_kg_week: float
    protein_g_per_kg: float
    fat_pct: float
    timezone: str
    weight_kg: float | None = Field(description="El peso más reciente.")

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [CASE_A_PROFILE | {"timezone": "America/Lima", "weight_kg": 75.0}]
        }
    )
