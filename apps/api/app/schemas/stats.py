from datetime import date
from enum import IntEnum

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.diary import EXAMPLE_DATE, DayTargets
from app.schemas.foods import NutrientValues
from app.schemas.targets import CASE_A_TARGETS

SPEC_DAY_TOTALS = {
    "kcal": 1316.1,
    "protein_g": 59.1,
    "carbs_g": 144.3,
    "fat_g": 55.3,
    "fiber_g": 9.2,
    "alcohol_g": 0.0,
}


class SummaryDays(IntEnum):
    WEEK = 7
    MONTH = 30


class DayStats(BaseModel):
    date: date
    has_entries: bool = Field(description="Falso si ese día no se registró nada.")
    targets: DayTargets | None = Field(description="Metas vigentes ese día.")
    totals: NutrientValues
    animal_g: float
    plant_g: float

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "date": EXAMPLE_DATE,
                    "has_entries": True,
                    "targets": CASE_A_TARGETS,
                    "totals": SPEC_DAY_TOTALS,
                    "animal_g": 41.6,
                    "plant_g": 17.5,
                }
            ]
        }
    )


class DaysOnTarget(BaseModel):
    days: int
    pct: int = Field(description="Porcentaje sobre los días con registros.")


class StatsSummary(BaseModel):
    start_date: date
    end_date: date = Field(description="Ayer: el día en curso todavía no está completo.")
    logged_days: int = Field(description="Días con al menos un registro.")
    averages: NutrientValues | None = Field(
        description="Promedio por día con registros. Null si no hay ninguno."
    )
    kcal_on_target: DaysOnTarget | None = Field(
        description="Días a menos de 10 % de la meta de kcal, por encima o por debajo."
    )
    protein_on_target: DaysOnTarget | None = Field(
        description="Días que llegaron a la meta de proteína."
    )

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "start_date": "2026-09-17",
                    "end_date": "2026-09-23",
                    "logged_days": 6,
                    "averages": SPEC_DAY_TOTALS,
                    "kcal_on_target": {"days": 4, "pct": 67},
                    "protein_on_target": {"days": 3, "pct": 50},
                }
            ]
        }
    )
