"""Turn venue addresses into coordinates with OpenStreetMap Nominatim.

Nominatim's usage policy: identify the app, at most 1 request per second, and
do not repeat lookups. So the collector only geocodes addresses it has not seen
(stored coordinates are reused) and each run is capped.
"""
import time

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


def _lookup(query, session):
    _throttle()
    response = session.get(
        NOMINATIM_URL,
        params={"q": query, "format": "jsonv2", "limit": 1, "countrycodes": "ca"},
        headers={"User-Agent": USER_AGENT},
        timeout=20,
    )
    response.raise_for_status()
    results = response.json()
    if not results:
        return None
    lat, lng = float(results[0]["lat"]), float(results[0]["lon"])
    return (lat, lng) if in_bounds(lat, lng) else None


def geocode(address, session=requests):
    """Return (lat, lng) for an address, or None when nothing sensible is found."""
    for query in candidate_queries(address or ""):
        point = _lookup(query, session)
        if point:
            return point
    return None
