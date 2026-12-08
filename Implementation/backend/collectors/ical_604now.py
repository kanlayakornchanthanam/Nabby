"""Collector for the public 604 Now events calendar (iCal feed).

The feed is the same subscription link calendar apps use, so we make one polite
request per run instead of scraping HTML pages. Every item keeps its url so the
dashboard links back to the original listing. Credit: 604 Now (604now.com).

The feed has no price and no coordinates, so items are stored as "price not
listed" with no lat/lng until a geocoding step is added.
"""
import re
from datetime import date, datetime, timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

import requests
from icalendar import Calendar

from backend.textutil import clean_text

FEED_URL = "https://604now.com/events/?ical=1"
USER_AGENT = "Nabby/0.1 (Douglas College student project)"
VANCOUVER = ZoneInfo("America/Vancouver")

IMAGE_RE = re.compile(r"\.(jpe?g|png|webp|gif)(\?|$)", re.IGNORECASE)
FREE_RE = re.compile(
    r"\bfree (admission|entry|event|to attend|to enter|to the public|to join)\b"
    r"|\badmission (is )?free\b|\bfree!",
    re.IGNORECASE,
)


def _wall_clock_to_utc_text(prop):
    """Turn a DTSTART/DTEND property into a naive UTC string like 2026-12-08T03:00:00.

    Local times are read with the IANA zone named in TZID (America/Vancouver,
    UTC-7 all year since BC moved to permanent daylight time in March 2026) and
    converted to UTC, which is how the database stores every start time.
    """
    if prop is None:
        return None
    value = prop.dt
    if isinstance(value, datetime):
        tzid = getattr(prop, "params", {}).get("TZID")
        if tzid:
            try:
                zone = ZoneInfo(str(tzid))
            except ZoneInfoNotFoundError:
                zone = VANCOUVER
            aware = value.replace(tzinfo=None).replace(tzinfo=zone)
        elif value.tzinfo is None:
            aware = value.replace(tzinfo=VANCOUVER)
        else:
            aware = value
    elif isinstance(value, date):  # all-day event
        aware = datetime(value.year, value.month, value.day, tzinfo=VANCOUVER)
    else:
        return None
    return aware.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S")


def _categories(component):
    raw = component.get("categories")
    if not raw:
        return []
    raw = raw if isinstance(raw, list) else [raw]
    found = []
    for entry in raw:
        found += [str(c).strip() for c in getattr(entry, "cats", [entry])]
    return [c for c in found if c]


def _image_url(component):
    raw = component.get("attach")
    if not raw:
        return None
    for entry in raw if isinstance(raw, list) else [raw]:
        url = str(entry)
        if url.startswith("http") and IMAGE_RE.search(url):
            return url
    return None


def parse_feed(ics_bytes, source="604now"):
    """Convert iCal bytes into Nabby item dicts. `source` tags where they came from."""
    calendar = Calendar.from_ical(ics_bytes)
    items = []
    for event in calendar.walk("VEVENT"):
        title = str(event.get("summary", "")).strip()
        url = str(event.get("url", "")).strip() or None
        start = _wall_clock_to_utc_text(event.get("dtstart"))
        if not title or not start:
            continue

        description = str(event.get("description", "")).replace("\\n", " ")
        categories = _categories(event)
        location = str(event.get("location", "")).strip() or None

        items.append({
            "title": title,
            "type": "event",
            "category": categories[0] if categories else "general",
            "is_free": bool(FREE_RE.search(f"{title} {description}")),
            "price": None,
            "conditions": None,
            "date_start": start,
            "date_end": _wall_clock_to_utc_text(event.get("dtend")),
            "lat": None,
            "lng": None,
            "source": source,
            "url": url,
            "venue": location[:150] if location else None,
            "image_url": _image_url(event),
            "description": clean_text(description),
            "timezone": "America/Vancouver",
        })
    return items


def fetch_604now_events(feed_url=FEED_URL):
    response = requests.get(feed_url, headers={"User-Agent": USER_AGENT}, timeout=30)
    response.raise_for_status()
    return parse_feed(response.content)


if __name__ == "__main__":
    results = fetch_604now_events()
    print(f"Found {len(results)} events")
    for r in results[:5]:
        print("-", r["title"], "|", r["date_start"], "|", r["venue"])
