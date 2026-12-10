import pytest

from app.services.search import build_search_text, normalize_search_text


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("Ají de Gallina", "aji de gallina"),
        ("Ñoquis con queso", "noquis con queso"),
        ("Pingüino", "pinguino"),
        ("¿Pan   francés?", "pan frances"),
        ("lomo-saltado", "lomo saltado"),
        ("Leche evaporada (lata)", "leche evaporada lata"),
        ("  café\tcon\nleche  ", "cafe con leche"),
        ("1/2 taza", "1 2 taza"),
        ("¡!¿?", ""),
        ("", ""),
    ],
)
def test_normalize_search_text(raw: str, expected: str) -> None:
    assert normalize_search_text(raw) == expected


def test_build_search_text_joins_name_and_aliases() -> None:
    assert build_search_text("Palta", ["aguacate", "Palta Hass"]) == "palta aguacate palta hass"


def test_build_search_text_without_aliases() -> None:
    assert build_search_text("Pan francés", []) == "pan frances"
