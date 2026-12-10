"""Loads data/alimentos_peru.json into the database.

Usage, from apps/api: uv run python -m app.scripts.seed_foods
"""

import io
import sys

from app.config import get_settings
from app.db import SessionLocal
from app.services.food_catalog import (
    InvalidDatasetError,
    SeedSummary,
    load_food_dataset,
    seed_food_catalog,
)


def format_summary(version: str, summary: SeedSummary) -> str:
    return (
        f"Base de alimentos {version}: {summary.inserted} insertados, "
        f"{summary.updated} actualizados, {summary.unchanged} sin cambios "
        f"y {summary.archived} archivados."
    )


def _force_utf8_output() -> None:
    """The Windows console would otherwise garble accents."""
    for stream in (sys.stdout, sys.stderr):
        if isinstance(stream, io.TextIOWrapper):
            stream.reconfigure(encoding="utf-8")


def main() -> int:
    _force_utf8_output()
    path = get_settings().foods_data_path
    try:
        dataset = load_food_dataset(path)
    except InvalidDatasetError as error:
        print(f"{path} no es válido; no se aplicó ningún cambio.", file=sys.stderr)
        for field, message in error.problems.items():
            print(f"  {field}: {message}", file=sys.stderr)
        return 1

    with SessionLocal.begin() as session:
        summary = seed_food_catalog(session, dataset)
    print(format_summary(dataset.meta.version, summary))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
