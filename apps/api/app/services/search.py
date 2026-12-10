import re
import unicodedata
from collections.abc import Iterable

_NOT_ALPHANUMERIC = re.compile(r"[^a-z0-9]+")


def normalize_search_text(text: str) -> str:
    """Lowercase text without accents, signs or repeated spaces, so "Ají" matches "aji".

    NFKD splits each accented letter into its base letter plus a combining mark, and
    dropping the marks turns "ñ" into "n" and "ü" into "u".
    """
    decomposed = unicodedata.normalize("NFKD", text.lower())
    without_marks = "".join(char for char in decomposed if not unicodedata.combining(char))
    return " ".join(_NOT_ALPHANUMERIC.sub(" ", without_marks).split())


def build_search_text(name: str, aliases: Iterable[str]) -> str:
    return normalize_search_text(" ".join([name, *aliases]))
