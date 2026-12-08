"""Check which public RSS feeds work and are fresh: python -m backend.feed_check [extra feed URLs]"""
import sys
import xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime

import requests

CANDIDATES = [
    "https://www.vanmag.com/feed",
    "https://dailyhive.com/vancouver/feed",
    "https://dailyhive.com/feed",
    "https://www.straight.com/feed",
    "https://www.straight.com/food-drink/feed",
    "https://vancouverfoodster.com/feed",
    "https://www.vancitybuzz.com/feed",
    "https://vancouversun.com/category/life/food/feed",
    "https://www.westender.com/feed",
    "https://vancouver.eater.com/rss/index.xml",
    "https://www.timeout.com/vancouver/restaurants/rss",
    "https://www.tastingtable.com/feed",
]


def check(url):
    try:
        r = requests.get(url, headers={"User-Agent": "Nabby/0.1 (Douglas College student project)"}, timeout=20)
    except requests.RequestException as ex:
        return f"{url}\n    ERROR {type(ex).__name__}"
    if r.status_code != 200:
        return f"{url}\n    HTTP {r.status_code}"
    try:
        items = list(ET.fromstring(r.content).iter("item"))
    except ET.ParseError:
        return f"{url}\n    200 but not an RSS feed"
    dates = []
    for i in items:
        try:
            dates.append(parsedate_to_datetime(i.findtext("pubDate") or ""))
        except (TypeError, ValueError):
            pass
    newest = max(dates).date() if dates else "?"
    title = (items[0].findtext("title") or "")[:70] if items else ""
    return f"{url}\n    OK  {len(items)} items, newest {newest} | {title}"


if __name__ == "__main__":
    for u in (sys.argv[1:] or CANDIDATES):
        print(check(u))
