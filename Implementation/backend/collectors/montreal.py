"""Collector for the City of Montreal "Evenements publics" open dataset.

Source: https://donnees.montreal.ca/dataset/evenements-publics (GeoJSON, updated daily,
licence CC BY 4.0, so keep the credit "City of Montreal open data" and the link back).
Only events the City published on its own website are included.

The file already has coordinates and a free/paid flag, but no images or prices.
Times are local Montreal wall-clock time (America/Toronto zone) and are stored as UTC
like every other source.
"""
import re
import unicodedata
from datetime import datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

import requests

from backend.textutil import clean_text, is_blank

DATA_URL = (
    "https://donnees.montreal.ca/dataset/6a4cbf2c-c9b7-413a-86b1-e8f7081e2578"
    "/resource/35307457-a00f-4912-9941-8095ead51f6e/download/evenements.geojson"
)
USER_AGENT = "Nabby/0.1 (Douglas College student project)"
ZONE_NAME = "America/Toronto"  # Montreal's zone (Eastern time)
MONTREAL = ZoneInfo(ZONE_NAME)

LAT_RANGE, LNG_RANGE = (44.5, 47.0), (-75.5, -72.0)  # sanity box around Montreal

CATEGORY_NAMES = {
    "spectacle": "Concerts & Shows",
    "concert": "Concerts & Shows",
    "exposition": "Exhibitions",
    "atelier": "Workshops",
    "marche": "Markets",
    "festival": "Festivals",
    "conference": "Talks",
    "activite sportive": "Sports",
    "seance publique": "Public meetings",
    "visite": "Tours",
    "projection": "Film",
    "cinema": "Film",
}


def _plain(text):
    """Lowercase without accents, for matching French words."""
    decomposed = unicodedata.normalize("NFD", str(text or ""))
    return "".join(c for c in decomposed if unicodedata.category(c) != "Mn").lower().strip()


def _to_utc_text(value, end_of_day=False):
    """'2026-12-08' or '2026-12-08T19:30:00' (local Montreal time) -> naive UTC text."""
    if not value:
        return None
    text = str(value).strip().replace(" ", "T")
    try:
        moment = datetime.fromisoformat(text.replace("Z", "+00:00"))
    except ValueError:
        return None
    if len(text) <= 10:  # a date with no time
        moment = datetime.combine(moment.date(), time(23, 59) if end_of_day else time(0, 0))
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=MONTREAL)
    return moment.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S")


# Council sittings and similar meetings are not events to go to
MEETING_RE = re.compile(r"conseil municipal|conseil d'arrondissement|conseil de ville|seance du conseil|assemblee publique|consultation publique|city council|public meeting", re.I)


def _is_free(cost):
    text = _plain(cost)
    return text.startswith("gratuit") or text in ("free", "gratuite")


def _category(event_type):
    key = _plain(event_type)
    if not key:
        return "general"
    for word, name in CATEGORY_NAMES.items():
        if word in key:
            return name
    return str(event_type).strip().capitalize()


def _coordinates(props, geometry):
    lat, lng = props.get("lat"), props.get("long")
    if lat in (None, "") or lng in (None, ""):
        coords = (geometry or {}).get("coordinates") or []
        if len(coords) >= 2:
            lng, lat = coords[0], coords[1]
    try:
        lat, lng = float(lat), float(lng)
    except (TypeError, ValueError):
        return None, None
    if LAT_RANGE[0] <= lat <= LAT_RANGE[1] and LNG_RANGE[0] <= lng <= LNG_RANGE[1]:
        return lat, lng
    return None, None


def _venue(props):
    parts = [props.get("titre_adresse"), props.get("adresse_principale")]
    parts = [str(p).strip() for p in parts if not is_blank(p)]
    postal = "" if is_blank(props.get("code_postal")) else str(props["code_postal"]).strip()
    # "..., Montréal, QC, H2X 1Y4, Canada" so the website can read the city from it
    parts += ["Montréal", "QC"] + ([postal] if postal else []) + ["Canada"]
    return ", ".join(parts)[:180]


def parse_events(geojson, now=None):
    """Turn the GeoJSON FeatureCollection into Nabby item dicts, skipping past and online events."""
    now = now or datetime.now(timezone.utc)
    cutoff = (now - timedelta(days=1)).strftime("%Y-%m-%dT%H:%M:%S")
    items = []
    for feature in geojson.get("features", []):
        props = feature.get("properties") or {}
        title = "" if is_blank(props.get("titre")) else str(props["titre"]).strip()
        url = "" if is_blank(props.get("url_fiche")) else str(props["url_fiche"]).strip()
        start = _to_utc_text(props.get("date_debut"))
        end = _to_utc_text(props.get("date_fin"), end_of_day=True)
        if not title or not url or not start:
            continue
        if MEETING_RE.search(_plain(title)) or "seance publique" in _plain(props.get("type_evenement")):
            continue
        if "ligne" in _plain(props.get("emplacement")) or "online" in _plain(props.get("emplacement")):
            continue  # online events are not "near you"
        if (end or start) < cutoff:
            continue
        lat, lng = _coordinates(props, feature.get("geometry"))
        items.append({
            "title": title,
            "type": "event",
            "category": _category(props.get("type_evenement")),
            "is_free": _is_free(props.get("cout")),
            "price": None,
            "conditions": None,
            "date_start": start,
            "date_end": end,
            "lat": lat,
            "lng": lng,
            "source": "montreal",
            "url": url,
            "venue": _venue(props),
            "image_url": None,  # not in the dataset; backend/page_details.py can read it from the event page
            "description": clean_text(props.get("description")),
            "timezone": ZONE_NAME,
        })
    return items


def fetch_montreal_events(url=DATA_URL):
    response = requests.get(url, headers={"User-Agent": USER_AGENT}, timeout=60)
    response.raise_for_status()
    return parse_events(response.json())


if __name__ == "__main__":
    found = fetch_montreal_events()
    print(f"Found {len(found)} events")
    for r in found[:5]:
        print("-", r["title"], "|", r["date_start"], "|", r["venue"])
