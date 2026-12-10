"""Pure nutrition calculations (spec section 4). Every rounding is half up, never banker's."""

from dataclasses import dataclass, fields
from decimal import ROUND_HALF_UP, Decimal

GRAMS_PER_REFERENCE = Decimal(100)
API_NUTRIENT_PLACES = Decimal("0.01")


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
