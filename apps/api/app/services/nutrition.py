"""Pure nutrition calculations (spec section 4). Every rounding is half up, never banker's."""

from collections.abc import Mapping, Sequence
from dataclasses import asdict, dataclass, fields
from datetime import date
from decimal import ROUND_HALF_UP, Decimal
from typing import Literal

GRAMS_PER_REFERENCE = Decimal(100)
API_NUTRIENT_PLACES = Decimal("0.01")
ENTRY_NUTRIENT_PLACES = Decimal("0.0001")
QUANTITY_PLACES = Decimal("0.1")
WHOLE = Decimal(1)

Sex = Literal["male", "female"]
ActivityLevel = Literal["sedentary", "light", "moderate", "high", "very_high"]
Goal = Literal["lose", "maintain", "gain"]
TargetsWarning = Literal["targets_inconsistent"]

ACTIVITY_FACTORS: dict[ActivityLevel, Decimal] = {
    "sedentary": Decimal("1.2"),
    "light": Decimal("1.375"),
    "moderate": Decimal("1.55"),
    "high": Decimal("1.725"),
    "very_high": Decimal("1.9"),
}
GOAL_RATES_KG_WEEK: dict[Goal, tuple[Decimal, ...]] = {
    "lose": (Decimal("0.25"), Decimal("0.5"), Decimal("0.75")),
    "maintain": (Decimal("0"),),
    "gain": (Decimal("0.25"), Decimal("0.5")),
}
DEFAULT_PROTEIN_G_PER_KG: dict[Goal, Decimal] = {
    "lose": Decimal("2.0"),
    "maintain": Decimal("1.6"),
    "gain": Decimal("1.8"),
}
DEFAULT_FAT_PCT = Decimal(25)
# 1 kg is about 7700 kcal, so each weekly kg is 1100 kcal a day.
KCAL_PER_WEEKLY_KG = Decimal(1100)
MAX_DEFICIT_SHARE = Decimal("0.25")
MAX_SURPLUS_SHARE = Decimal("0.15")
KCAL_FLOOR: dict[Sex, Decimal] = {"male": Decimal(1500), "female": Decimal(1200)}
MIN_FAT_G_PER_KG = Decimal("0.6")
MEAL_PROTEIN_G_PER_KG = Decimal("0.4")
WEIGHT_WINDOW_DAYS = 7
KCAL_TARGET_TOLERANCE = Decimal("0.1")
FIBER_G_PER_1000_KCAL = Decimal(14)
KCAL_PER_G_PROTEIN = KCAL_PER_G_CARBS = 4
KCAL_PER_G_FAT = 9


@dataclass(frozen=True)
class Nutrients:
    kcal: Decimal
    protein_g: Decimal
    carbs_g: Decimal
    fat_g: Decimal
    fiber_g: Decimal
    alcohol_g: Decimal


def round_half_up(value: Decimal, places: Decimal) -> Decimal:
    return value.quantize(places, rounding=ROUND_HALF_UP)


def scale_nutrients(
    per_100g: Nutrients, grams: Decimal, places: Decimal = API_NUTRIENT_PLACES
) -> Nutrients:
    """Nutrients of `grams` of a food whose values are given per 100 g."""
    factor = grams / GRAMS_PER_REFERENCE
    scaled = {
        field.name: round_half_up(getattr(per_100g, field.name) * factor, places)
        for field in fields(Nutrients)
    }
    return Nutrients(**scaled)


@dataclass(frozen=True)
class EntryNutrients(Nutrients):
    """What a diary entry stores (spec 4.2), so editing the food never changes the past."""

    animal_protein_g: Decimal


def servings_to_grams(servings: Decimal, serving_g: Decimal) -> Decimal:
    return round_half_up(servings * serving_g, QUANTITY_PLACES)


def entry_nutrients(
    per_100g: Nutrients, animal_protein_pct: int, quantity_g: Decimal
) -> EntryNutrients:
    per_100g_with_animal = EntryNutrients(
        **asdict(per_100g),
        animal_protein_g=per_100g.protein_g * animal_protein_pct / 100,
    )
    return rescale_entry(per_100g_with_animal, GRAMS_PER_REFERENCE, quantity_g)


def rescale_entry(entry: EntryNutrients, from_g: Decimal, to_g: Decimal) -> EntryNutrients:
    """Multiplies before dividing, so the division never adds a rounding of its own."""
    return EntryNutrients(
        **{
            field.name: round_half_up(
                getattr(entry, field.name) * to_g / from_g, ENTRY_NUTRIENT_PLACES
            )
            for field in fields(EntryNutrients)
        }
    )


def meal_protein_reference(weight_kg: Decimal) -> Decimal:
    """Protein to aim for in a main meal (spec 4.4). It is a guide, not a target."""
    return weight_kg * MEAL_PROTEIN_G_PER_KG


def percentage(part: Decimal, total: Decimal) -> int:
    return to_whole(part * 100 / total) if total else 0


def mean(values: Sequence[Decimal]) -> Decimal:
    return sum(values, Decimal(0)) / len(values)


def average_weight(weights: Mapping[date, Decimal], day: date) -> Decimal | None:
    """Mean of the weights of the 7 days that end on `day`, that day included (spec 4.3).
    The daily changes in body water cancel out, so it shows the real trend."""
    window = [
        weight
        for logged, weight in weights.items()
        if 0 <= (day - logged).days < WEIGHT_WINDOW_DAYS
    ]
    return mean(window) if window else None


def is_near_kcal_target(kcal: Decimal, target: int) -> bool:
    return abs(kcal - target) <= target * KCAL_TARGET_TOLERANCE


def reaches_protein_target(protein_g: Decimal, target: int) -> bool:
    return protein_g >= target


@dataclass(frozen=True)
class TargetInputs:
    sex: Sex
    birth_date: date
    height_cm: Decimal
    weight_kg: Decimal
    activity_level: ActivityLevel
    goal: Goal
    goal_rate_kg_week: Decimal
    protein_g_per_kg: Decimal
    fat_pct: Decimal


@dataclass(frozen=True)
class SuggestedTargets:
    """Daily targets from spec 4.3. bmr, tdee and adjustment come rounded to 2 decimals."""

    bmr: Decimal
    tdee: Decimal
    adjustment: Decimal
    kcal: int
    protein_g: int
    carbs_g: int
    fat_g: int
    fiber_g: int
    floor_applied: bool
    warning: TargetsWarning | None


def to_whole(value: Decimal) -> int:
    return int(round_half_up(value, WHOLE))


def round_to_ten(kcal: Decimal) -> int:
    return to_whole(kcal / 10) * 10


def fiber_reference(kcal: int) -> int:
    return to_whole(FIBER_G_PER_1000_KCAL * kcal / 1000)


def age_on(birth_date: date, today: date) -> int:
    """Completed years. Someone born on 29 February turns a year older on 1 March."""
    had_birthday = (today.month, today.day) >= (birth_date.month, birth_date.day)
    return today.year - birth_date.year - (0 if had_birthday else 1)


def basal_metabolic_rate(inputs: TargetInputs, today: date) -> Decimal:
    """Mifflin-St Jeor."""
    sex_constant = Decimal(5) if inputs.sex == "male" else Decimal(-161)
    return (
        10 * inputs.weight_kg
        + Decimal("6.25") * inputs.height_cm
        - 5 * age_on(inputs.birth_date, today)
        + sex_constant
    )


def goal_adjustment(goal: Goal, rate_kg_week: Decimal, tdee: Decimal) -> Decimal:
    wanted = rate_kg_week * KCAL_PER_WEEKLY_KG
    if goal == "lose":
        return -min(wanted, tdee * MAX_DEFICIT_SHARE)
    if goal == "gain":
        return min(wanted, tdee * MAX_SURPLUS_SHARE)
    return Decimal(0)


def calculate_targets(inputs: TargetInputs, today: date) -> SuggestedTargets:
    if inputs.goal_rate_kg_week not in GOAL_RATES_KG_WEEK[inputs.goal]:
        raise ValueError(f"Rate {inputs.goal_rate_kg_week} is not valid for goal {inputs.goal}")

    bmr = basal_metabolic_rate(inputs, today)
    tdee = bmr * ACTIVITY_FACTORS[inputs.activity_level]
    adjustment = goal_adjustment(inputs.goal, inputs.goal_rate_kg_week, tdee)
    # The floor only limits a deficit: it never lifts the target above the TDEE.
    lowest_kcal = min(KCAL_FLOOR[inputs.sex], tdee)
    floor_applied = tdee + adjustment < lowest_kcal
    kcal = round_to_ten(max(tdee + adjustment, lowest_kcal))

    protein_g = to_whole(inputs.protein_g_per_kg * inputs.weight_kg)
    min_fat_g = MIN_FAT_G_PER_KG * inputs.weight_kg
    fat_g = to_whole(max(inputs.fat_pct / 100 * kcal / KCAL_PER_G_FAT, min_fat_g))
    carbs_kcal = kcal - KCAL_PER_G_PROTEIN * protein_g - KCAL_PER_G_FAT * fat_g
    warning: TargetsWarning | None = None
    if carbs_kcal < 0:
        fat_g = to_whole(min_fat_g)
        carbs_kcal = kcal - KCAL_PER_G_PROTEIN * protein_g - KCAL_PER_G_FAT * fat_g
    if carbs_kcal < 0:
        carbs_kcal = 0
        warning = "targets_inconsistent"

    return SuggestedTargets(
        bmr=round_half_up(bmr, API_NUTRIENT_PLACES),
        tdee=round_half_up(tdee, API_NUTRIENT_PLACES),
        adjustment=round_half_up(adjustment, API_NUTRIENT_PLACES),
        kcal=kcal,
        protein_g=protein_g,
        carbs_g=to_whole(Decimal(carbs_kcal) / KCAL_PER_G_CARBS),
        fat_g=fat_g,
        fiber_g=fiber_reference(kcal),
        floor_applied=floor_applied,
        warning=warning,
    )
