"""Turn venue addresses into coordinates with OpenStreetMap Nominatim.

Nominatim's usage policy: identify the app, at most 1 request per second, and
do not repeat lookups. So the collector only geocodes addresses it has not seen
(stored coordinates are reused) and each run is capped.
"""
import time
import unicodedata

import requests

NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
USER_AGENT = "Nabby/0.1 (Douglas College student project)"
MIN_DELAY_SECONDS = 1.1

# south, north, west, east: rejects matches far outside southwest BC
BC_BOUNDS = (48.2, 50.8, -125.5, -121.0)

_last_call = 0.0


def _throttle():
    global _last_call
    wait = MIN_DELAY_SECONDS - (time.monotonic() - _last_call)
    if wait > 0:
        time.sleep(wait)
    _last_call = time.monotonic()


def in_bounds(lat, lng):
    south, north, west, east = BC_BOUNDS
    return south <= lat <= north and west <= lng <= east


def candidate_queries(address):
    """Full text first, then without a leading venue name ("Science World, 1455 Quebec St")."""
    parts = [p.strip() for p in address.split(",") if p.strip()]
    if not parts:
        return []
    queries = [", ".join(parts)]
    if len(parts) > 2:
        queries.append(", ".join(parts[1:]))
    return queries


PLACE_KEYS = ("city", "town", "village", "municipality", "suburb", "city_district", "hamlet")
PROVINCES = {"bc", "b.c.", "british columbia"}


def _plain(text):
    return unicodedata.normalize("NFD", str(text)).encode("ascii", "ignore").decode().lower().strip()


def expected_city(address):
    """City named in the address text ("..., North Vancouver, BC, ..."), or None."""
    parts = [p.strip() for p in (address or "").split(",") if p.strip()]
    for i, part in enumerate(parts):
        if _plain(part) in PROVINCES and i > 0 and not parts[i - 1][:1].isdigit():
            return parts[i - 1]
    return None


def city_matches(result, city):
    """True when a Nominatim result lies in the expected city (or says nothing about its city)."""
    details = result.get("address")
    if not city or not details:
        return True
    want = _plain(city)
    return any(_plain(details.get(k, "")) == want for k in PLACE_KEYS)


def _lookup(query, session, city=None):
    _throttle()
    response = session.get(
        NOMINATIM_URL,
        params={"q": query, "format": "jsonv2", "limit": 5, "countrycodes": "ca", "addressdetails": 1},
        headers={"User-Agent": USER_AGENT},
        timeout=20,
    )
    response.raise_for_status()
    for result in response.json() or []:
        lat, lng = float(result["lat"]), float(result["lon"])
        # a name like "Capilano" exists in several towns: only accept the one the address names
        if in_bounds(lat, lng) and city_matches(result, city):
            return (lat, lng)
    return None


def geocode(address, session=requests):
    """Return (lat, lng) for an address, or None when nothing sensible is found."""
    city = expected_city(address)
    for query in candidate_queries(address or ""):
        point = _lookup(query, session, city)
        if point:
            return point
    return None
