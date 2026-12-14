from dataclasses import replace
from datetime import date
from decimal import Decimal

import pytest

from app.services.nutrition import TargetInputs, age_on, calculate_targets, round_to_ten

TODAY = date(2026, 9, 24)

CASE_A = TargetInputs(
    sex="male",
    birth_date=date(2005, 3, 10),
    height_cm=Decimal("175"),
    weight_kg=Decimal("75"),
    activity_level="high",
    goal="gain",
    goal_rate_kg_week=Decimal("0.25"),
    protein_g_per_kg=Decimal("1.8"),
    fat_pct=Decimal("25"),
)

CASE_B = TargetInputs(
    sex="female",
    birth_date=date(1996, 1, 15),
    height_cm=Decimal("158"),
    weight_kg=Decimal("52"),
    activity_level="sedentary",
    goal="lose",
    goal_rate_kg_week=Decimal("0.5"),
    protein_g_per_kg=Decimal("2.0"),
    fat_pct=Decimal("25"),
)


def macros(inputs: TargetInputs) -> tuple[int, int, int, int, int]:
    targets = calculate_targets(inputs, TODAY)
    return targets.kcal, targets.protein_g, targets.fat_g, targets.carbs_g, targets.fiber_g


def test_case_a_gains_with_the_full_adjustment() -> None:
    targets = calculate_targets(CASE_A, TODAY)

    assert targets.bmr == Decimal("1743.75")
    assert targets.tdee == Decimal("3007.97")
    assert targets.adjustment == Decimal("275")
    assert macros(CASE_A) == (3280, 135, 91, 480, 46)
    assert targets.floor_applied is False
    assert targets.warning is None


def test_case_b_caps_the_deficit_and_applies_the_floor() -> None:
    targets = calculate_targets(CASE_B, TODAY)

    assert targets.bmr == Decimal("1196.5")
    assert targets.tdee == Decimal("1435.8")
    assert targets.adjustment == Decimal("-358.95")
    assert macros(CASE_B) == (1200, 104, 33, 122, 17)
    assert targets.floor_applied is True
    assert targets.warning is None


def test_caps_the_surplus_at_15_percent_of_tdee() -> None:
    targets = calculate_targets(replace(CASE_A, goal_rate_kg_week=Decimal("0.5")), TODAY)

    assert targets.adjustment == Decimal("451.20")
    assert targets.kcal == 3460


def test_keeps_a_deficit_below_the_cap() -> None:
    targets = calculate_targets(
        replace(CASE_A, goal="lose", goal_rate_kg_week=Decimal("0.5")), TODAY
    )

    assert targets.adjustment == Decimal("-550")
    assert targets.kcal == 2460


SMALL_PERSON = replace(
    CASE_B,
    birth_date=date(1966, 1, 15),
    height_cm=Decimal("150"),
    weight_kg=Decimal("40"),
)


@pytest.mark.parametrize(
    ("goal", "rate", "floor_applied"),
    [("lose", Decimal("0.5"), True), ("maintain", Decimal("0"), False)],
)
def test_a_tdee_below_the_floor_is_the_target(
    goal: str, rate: Decimal, floor_applied: bool
) -> None:
    targets = calculate_targets(replace(SMALL_PERSON, goal=goal, goal_rate_kg_week=rate), TODAY)

    assert targets.tdee == Decimal("1051.8")
    assert targets.kcal == 1050
    assert targets.floor_applied is floor_applied


def test_lowers_fat_to_its_minimum_when_carbs_go_negative() -> None:
    # Unreachable with the app's ranges: rescuing carbs this way needs more than
    # 2.5 g/kg of protein with 35 % fat. The rule from the spec is tested anyway.
    inputs = TargetInputs(
        sex="female",
        birth_date=date(1996, 1, 15),
        height_cm=Decimal("160"),
        weight_kg=Decimal("100"),
        activity_level="sedentary",
        goal="lose",
        goal_rate_kg_week=Decimal("0.25"),
        protein_g_per_kg=Decimal("3.0"),
        fat_pct=Decimal("35"),
    )

    targets = calculate_targets(inputs, TODAY)

    assert macros(inputs) == (1750, 300, 60, 3, 25)
    assert targets.warning is None


def test_warns_when_carbs_stay_negative_with_minimum_fat() -> None:
    inputs = replace(
        CASE_B,
        height_cm=Decimal("150"),
        weight_kg=Decimal("200"),
        goal_rate_kg_week=Decimal("0.75"),
        protein_g_per_kg=Decimal("2.4"),
    )

    targets = calculate_targets(inputs, TODAY)

    assert macros(inputs) == (2360, 480, 120, 0, 33)
    assert targets.warning == "targets_inconsistent"


@pytest.mark.parametrize(
    ("value", "expected"),
    [("1075", 1080), ("1074.99", 1070), ("1076.85", 1080), ("3282.97", 3280)],
)
def test_rounds_kcal_to_ten_half_up(value: str, expected: int) -> None:
    assert round_to_ten(Decimal(value)) == expected


@pytest.mark.parametrize(
    ("birth_date", "today", "age"),
    [
        (date(2005, 3, 10), TODAY, 21),
        (date(2005, 9, 24), TODAY, 21),
        (date(2005, 9, 25), TODAY, 20),
        (date(2004, 2, 29), date(2025, 2, 28), 20),
        (date(2004, 2, 29), date(2025, 3, 1), 21),
    ],
)
def test_age_counts_completed_years(birth_date: date, today: date, age: int) -> None:
    assert age_on(birth_date, today) == age


def test_rejects_a_rate_that_does_not_match_the_goal() -> None:
    with pytest.raises(ValueError, match="maintain"):
        calculate_targets(replace(CASE_A, goal="maintain"), TODAY)
