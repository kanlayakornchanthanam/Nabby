"""Collectors for city calendars published as iCal feeds (CivicPlus "CivicEngage" sites).

Each city lists its feeds on its own /iCalendar.aspx page, so adding a city means adding one
entry to CITY_FEEDS after checking that page. We read only the public events calendar,
skip council and committee meetings, make one polite request per feed, and keep each event's
url so the site links back to the city's page. Credit: the city that publishes the calendar.
"""
import re
from datetime import datetime, timedelta, timezone

import requests

from backend.collectors.ical_604now import USER_AGENT, parse_feed

# name -> (city shown on the site, source tag, feed urls)
CITY_FEEDS = {
    "coquitlam": (
        "Coquitlam",
        "coquitlam",
        # "City Calendar" (catID 22). Council & Committees (14) and Special Lighting Feature (26) are left out.
        ["https://www.coquitlam.ca/common/modules/iCalendar/iCalendar.aspx?catID=22&feed=calendar"],
    ),
}

MEETING_RE = re.compile(r"\b(council|committee|public hearing|board meeting|advisory|agenda|closed meeting)\b", re.I)


def _with_city(venue, city):
    """Make sure the venue text names the city, so the site's city filter can find it."""
    venue = re.sub(r"^[\s\-–—:]+", "", (venue or "").strip())  # feeds sometimes start with "- "
    if not venue:
        return None
    if city.lower() not in venue.lower():
        venue = f"{venue}, {city}, BC"
    return venue[:180]


def parse_city_feed(ics_bytes, city, source, now=None):
    now = now or datetime.now(timezone.utc)
    cutoff = (now - timedelta(days=1)).strftime("%Y-%m-%dT%H:%M:%S")
    items = []
    for item in parse_feed(ics_bytes, source=source):
        if not item.get("url") or MEETING_RE.search(item["title"]):
            continue  # no link means no way to avoid duplicates or to credit the city
        if (item.get("date_end") or item["date_start"]) < cutoff:
            continue
        item["venue"] = _with_city(item.get("venue"), city)
        items.append(item)
    return items


def fetch_city_events(name):
    city, source, feeds = CITY_FEEDS[name]
    items = []
    for url in feeds:
        response = requests.get(url, headers={"User-Agent": USER_AGENT}, timeout=30)
        response.raise_for_status()
        items += parse_city_feed(response.content, city, source)
    return items


def fetch_coquitlam_events():
    return fetch_city_events("coquitlam")


if __name__ == "__main__":
    found = fetch_coquitlam_events()
    print(f"Found {len(found)} events")
    for r in found[:5]:
        print("-", r["title"], "|", r["date_start"], "|", r["venue"])
