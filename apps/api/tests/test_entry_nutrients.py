from decimal import Decimal

import pytest

from app.services.nutrition import (
    EntryNutrients,
    Nutrients,
    entry_nutrients,
    rescale_entry,
    servings_to_grams,
)

PAN_FRANCES = Nutrients(
    kcal=Decimal("293"),
    protein_g=Decimal("9.9"),
    carbs_g=Decimal("52.7"),
    fat_g=Decimal("4.3"),
    fiber_g=Decimal("2.3"),
    alcohol_g=Decimal("0"),
)
LOMO_SALTADO = Nutrients(
    kcal=Decimal("174.3"),
    protein_g=Decimal("7.76"),
    carbs_g=Decimal("18.78"),
    fat_g=Decimal("7.56"),
    fiber_g=Decimal("1.31"),
    alcohol_g=Decimal("0"),
)


@pytest.mark.parametrize(
    ("servings", "serving_g", "grams"),
    [("2", "30", "60.0"), ("0.25", "22.5", "5.6"), ("0.5", "30.5", "15.3")],
)
def test_servings_become_grams_with_one_decimal(servings: str, serving_g: str, grams: str) -> None:
    assert servings_to_grams(Decimal(servings), Decimal(serving_g)) == Decimal(grams)


def test_two_panes_franceses_from_the_spec() -> None:
    assert entry_nutrients(PAN_FRANCES, 0, Decimal("60")) == EntryNutrients(
        kcal=Decimal("175.8"),
        protein_g=Decimal("5.94"),
        carbs_g=Decimal("31.62"),
        fat_g=Decimal("2.58"),
        fiber_g=Decimal("1.38"),
        alcohol_g=Decimal("0"),
        animal_protein_g=Decimal("0"),
    )


def test_animal_protein_is_its_share_of_the_protein() -> None:
    snapshot = entry_nutrients(LOMO_SALTADO, 75, Decimal("598"))

    assert snapshot.protein_g == Decimal("46.4048")
    assert snapshot.animal_protein_g == Decimal("34.8036")


def test_the_snapshot_keeps_four_decimals_half_up() -> None:
    food = Nutrients(*[Decimal("0.01")] * 6)

    # 0.01 x 0.5 / 100 = 0.00005, which half-to-even would round to 0.0000.
    assert entry_nutrients(food, 100, Decimal("0.5")).kcal == Decimal("0.0001")


def test_rescales_from_the_snapshot() -> None:
    two_panes = entry_nutrients(PAN_FRANCES, 0, Decimal("60"))

    three_panes = rescale_entry(two_panes, Decimal("60"), Decimal("90"))

    assert three_panes.kcal == Decimal("263.7")
    assert three_panes == entry_nutrients(PAN_FRANCES, 0, Decimal("90"))
