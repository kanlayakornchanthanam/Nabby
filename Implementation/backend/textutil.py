"""Small helpers for cleaning text that comes from feeds and open-data files."""
import re
import warnings

from bs4 import BeautifulSoup, MarkupResemblesLocatorWarning

warnings.filterwarnings("ignore", category=MarkupResemblesLocatorWarning)

BLANKS = {"", "nan", "none", "null", "n/a", "na", "undefined"}


def is_blank(value):
    """True for empty values and the placeholder words spreadsheets leave behind ("nan", "None"...)."""
    return value is None or str(value).strip().lower() in BLANKS


def clean_text(value, limit=500):
    """Plain text from a field that may hold HTML; None if there is nothing useful."""
    if is_blank(value):
        return None
    text = BeautifulSoup(str(value).replace("\\n", " "), "html.parser").get_text(" ", strip=True)
    text = re.sub(r"\s+", " ", text).strip()
    text = re.sub(r"\s+([.,;:!?])", r"\1", text)  # tags leave a stray space before punctuation
    if is_blank(text) or re.fullmatch(r"https?://\S+", text):
        return None  # some calendars put only the event link in the description field
    if len(text) > limit:
        text = text[: limit - 1].rsplit(" ", 1)[0].rstrip(" ,;:.") + "…"
    return text
