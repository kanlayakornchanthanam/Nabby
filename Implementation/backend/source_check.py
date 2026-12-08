"""Probe public schedule sources: python -m backend.source_check [extra URLs]

For each URL it prints the HTTP status, what kind of data came back (JSON, calendar file, web page)
and, for web pages, any calendar-download links found in them. Nothing is saved.
"""
import json
import re
import sys

import requests

CANDIDATES = [
    # NHL's public JSON schedule for the Canucks
    "https://api-web.nhle.com/v1/club-schedule-season/VAN/now",
    # Vancouver Giants (WHL) and Canucks pages: look for calendar links
    "https://www.vancouvergiants.com/schedule",
    "https://www.nhl.com/canucks/schedule",
    # University basketball (UBC Thunderbirds, SFU Red Leafs)
    "https://gothunderbirds.ca/sports/mens-basketball/schedule",
    "https://gothunderbirds.ca/sports/womens-basketball/schedule",
    "https://gosfu.ca/sports/mens-basketball/schedule",
    "https://gosfu.ca/sports/womens-basketball/schedule",
]
HEADERS = {"User-Agent": "Nabby/0.1 (Douglas College student project)"}
CAL_LINK = re.compile(r'''href=["']([^"']*(?:\.ics|ical|webcal|calendar\.ashx)[^"']*)["']''', re.I)


def check(url, get=requests.get):
    try:
        r = get(url, headers=HEADERS, timeout=25)
    except requests.RequestException as ex:
        return f"{url}\n    ERROR {type(ex).__name__}"
    if r.status_code != 200:
        return f"{url}\n    HTTP {r.status_code}"
    kind = (r.headers.get("Content-Type") or "").lower()
    text = r.text
    if "json" in kind or text.lstrip().startswith(("{", "[")):
        try:
            data = json.loads(text)
            keys = list(data)[:8] if isinstance(data, dict) else f"list of {len(data)}"
            return f"{url}\n    OK JSON, top level: {keys}"
        except ValueError:
            pass
    if "BEGIN:VCALENDAR" in text[:200]:
        return f"{url}\n    OK calendar file, {text.count('BEGIN:VEVENT')} events"
    links = sorted({m.group(1) for m in CAL_LINK.finditer(text)})[:5]
    found = ("calendar links: " + ", ".join(links)) if links else "no calendar links found"
    return f"{url}\n    OK web page ({len(text) // 1000} kB), {found}"


if __name__ == "__main__":
    for u in (sys.argv[1:] or CANDIDATES):
        print(check(u))
