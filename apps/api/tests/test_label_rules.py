"""The rules a food of your own goes through (spec 5), checked against the dataset too."""

from decimal import Decimal

import pytest

from app.schemas.food_dataset import DatasetFood, FoodDataset
from app.services.nutrition import (
    Nutrients,
    expected_kcal,
    is_high_protein,
    kcal_match_macros,
    macro_grams,
    per_100g_from_amount,
    protein_group,
    rounded_for_storage,
)
from tests.test_nutrition import per_100g

WHEY_SCOOP = per_100g(kcal="120", protein_g="24", carbs_g="3", fat_g="1.5")


def dataset_nutrients(food: DatasetFood) -> Nutrients:
    return Nutrients(
        kcal=food.kcal,
        protein_g=food.protein_g,
        carbs_g=food.carbs_g,
        fat_g=food.fat_g,
        fiber_g=food.fiber_g,
        alcohol_g=food.alcohol_g,
    )


def test_takes_a_label_per_serving_to_100_g() -> None:
    stored = rounded_for_storage(per_100g_from_amount(WHEY_SCOOP, Decimal(33)))

    assert stored == Nutrients(
        kcal=Decimal("363.6"),
        protein_g=Decimal("72.73"),
        carbs_g=Decimal("9.09"),
        fat_g=Decimal("4.55"),
        fiber_g=Decimal("0.00"),
        alcohol_g=Decimal("0.00"),
    )


def test_a_label_per_100_g_stays_the_same() -> None:
    assert per_100g_from_amount(WHEY_SCOOP, Decimal(100)) == WHEY_SCOOP


def test_the_macro_grams_leave_the_fiber_out_because_the_carbs_include_it() -> None:
    chia = per_100g(protein_g="17", carbs_g="42", fat_g="31", fiber_g="34", alcohol_g="0")

    assert macro_grams(chia) == 90


def test_expected_kcal_counts_the_fiber_at_2_kcal() -> None:
    food = per_100g(protein_g="10", carbs_g="30", fat_g="5", fiber_g="10", alcohol_g="1")

    assert expected_kcal(food) == 4 * 10 + 4 * 20 + 2 * 10 + 9 * 5 + 7 * 1


@pytest.mark.parametrize(
    ("kcal", "matches"),
    [("115", True), ("115.1", False), ("85", True), ("84.9", False)],
)
def test_kcal_may_differ_15_kcal_on_small_foods(kcal: str, matches: bool) -> None:
    # 25 g of carbs: 100 kcal expected, so 15 % and 15 kcal are the same limit.
    assert kcal_match_macros(per_100g(kcal=kcal, carbs_g="25")) is matches


@pytest.mark.parametrize(("kcal", "matches"), [("460", True), ("460.1", False)])
def test_kcal_may_differ_15_percent_on_large_foods(kcal: str, matches: bool) -> None:
    # 100 g of carbs: 400 kcal expected, and 15 % of it is 60 kcal.
    assert kcal_match_macros(per_100g(kcal=kcal, carbs_g="100")) is matches


def test_a_drink_without_energy_matches() -> None:
    assert kcal_match_macros(per_100g(kcal="1", protein_g="0.1")) is True


@pytest.mark.parametrize(
    ("protein_g", "animal_pct", "group"),
    [
        ("0.99", 100, None),
        ("1", 100, "animal"),
        ("1", 80, "animal"),
        ("1", 79, "mixta"),
        ("1", 21, "mixta"),
        ("1", 20, "vegetal"),
        ("1", 0, "vegetal"),
    ],
)
def test_protein_group_limits(protein_g: str, animal_pct: int, group: str | None) -> None:
    assert protein_group(Decimal(protein_g), animal_pct) == group


@pytest.mark.parametrize(
    ("kcal", "serving_g", "high"),
    [
        # 20 g of protein are 80 kcal.
        ("399", "25", True),
        ("400", "25", False),
        ("399", "24.9", False),
        ("0", "100", False),
    ],
)
def test_high_protein_limits(kcal: str, serving_g: str, high: bool) -> None:
    food = per_100g(kcal=kcal, protein_g="20")

    assert is_high_protein(food, Decimal(serving_g)) is high


def test_high_protein_matches_the_dataset(food_dataset: FoodDataset) -> None:
    for food in food_dataset.foods:
        assert is_high_protein(dataset_nutrients(food), food.serving_g) is food.high_protein, (
            food.slug
        )


def test_protein_group_matches_the_dataset(food_dataset: FoodDataset) -> None:
    different = [
        food.slug
        for food in food_dataset.foods
        if protein_group(food.protein_g, food.animal_protein_pct) != food.protein_group
    ]

    # Recipes get their group from the unrounded share, and the file keeps it rounded:
    # ají de gallina has 79.6 % of animal protein, saved as 80 %, so it stays "mixta".
    assert different == ["aji_gallina"]


def test_every_food_of_the_dataset_would_pass_the_label_checks(food_dataset: FoodDataset) -> None:
    for food in food_dataset.foods:
        nutrients = dataset_nutrients(food)
        assert macro_grams(nutrients) <= 100, food.slug
        assert food.fiber_g <= food.carbs_g, food.slug
        assert kcal_match_macros(nutrients), food.slug
