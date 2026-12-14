from collections.abc import Iterable


def one_of(column: str, values: Iterable[object]) -> str:
    """SQL condition that limits a column to a fixed list of values."""
    allowed = ", ".join(f"'{value}'" if isinstance(value, str) else str(value) for value in values)
    return f"{column} IN ({allowed})"
