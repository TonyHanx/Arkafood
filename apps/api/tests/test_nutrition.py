from datetime import date
from decimal import Decimal

import pytest

from app.services.nutrition import (
    Nutrients,
    average_weight,
    is_near_kcal_target,
    reaches_protein_target,
    scale_nutrients,
)


def per_100g(**values: str) -> Nutrients:
    defaults = dict.fromkeys(("kcal", "protein_g", "carbs_g", "fat_g", "fiber_g", "alcohol_g"), "0")
    return Nutrients(**{name: Decimal(value) for name, value in (defaults | values).items()})


LOMO_SALTADO = per_100g(
    kcal="174.3", protein_g="7.76", carbs_g="18.78", fat_g="7.56", fiber_g="1.31"
)


def test_scales_a_serving_of_lomo_saltado() -> None:
    serving = scale_nutrients(LOMO_SALTADO, Decimal("598"))

    assert serving == Nutrients(
        kcal=Decimal("1042.31"),
        protein_g=Decimal("46.40"),
        carbs_g=Decimal("112.30"),
        fat_g=Decimal("45.21"),
        fiber_g=Decimal("7.83"),
        alcohol_g=Decimal("0.00"),
    )


def test_spec_example_two_french_breads() -> None:
    bread = per_100g(kcal="293")

    assert scale_nutrients(bread, Decimal("60")).kcal == Decimal("175.80")


def test_rounds_half_up_not_to_even() -> None:
    food = per_100g(protein_g="0.25")

    assert scale_nutrients(food, Decimal("2")).protein_g == Decimal("0.01")


def test_keeps_the_requested_precision() -> None:
    bread = per_100g(kcal="293")

    assert scale_nutrients(bread, Decimal("5.6"), Decimal("0.0001")).kcal == Decimal("16.4080")


WEIGHTS = {
    date(2026, 9, 17): Decimal("80"),
    date(2026, 9, 18): Decimal("74"),
    date(2026, 9, 24): Decimal("75"),
    date(2026, 9, 25): Decimal("90"),
}


@pytest.mark.parametrize(
    ("day", "expected"),
    [
        (date(2026, 9, 24), "74.5"),
        (date(2026, 9, 23), "77"),
        (date(2026, 9, 17), "80"),
        (date(2026, 10, 1), "90"),
    ],
)
def test_the_average_covers_the_7_days_that_end_that_day(day: date, expected: str) -> None:
    assert average_weight(WEIGHTS, day) == Decimal(expected)


def test_there_is_no_average_without_weights_in_those_days() -> None:
    assert average_weight(WEIGHTS, date(2026, 10, 2)) is None
    assert average_weight(WEIGHTS, date(2026, 9, 16)) is None


@pytest.mark.parametrize(
    ("kcal", "expected"),
    [("2951.9999", False), ("2952", True), ("3608", True), ("3608.0001", False)],
)
def test_near_the_kcal_target_is_up_to_10_percent_away(kcal: str, expected: bool) -> None:
    assert is_near_kcal_target(Decimal(kcal), 3280) is expected


def test_the_protein_target_needs_all_of_it() -> None:
    assert reaches_protein_target(Decimal("135"), 135)
    assert not reaches_protein_target(Decimal("134.9999"), 135)
