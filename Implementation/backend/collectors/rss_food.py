"""New restaurant openings and food deals from a publisher's public RSS feed.

We keep only the headline, a short excerpt, the picture the feed offers and the link back to the
article (the way a feed is meant to be used). Posts stay listed for 30 days. They are stored as
type "deal": date_start is the day it was posted and date_end the day it stops being listed.
"""
import re
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime

import requests

from backend.textutil import clean_text, is_blank

# food_only: every post of the feed is about food, so only the "opening / deal" wording is checked
FEEDS = [
    {"source": "vancouverfoodster", "url": "https://vancouverfoodster.com/feed", "label": "Vancouver Foodster", "food_only": True},
    {"source": "vancitybuzz", "url": "https://www.vancitybuzz.com/feed", "label": "Vancity Buzz", "food_only": False},
]
USER_AGENT = "Nabby/0.1 (Douglas College student project)"
LISTED_DAYS = 30

CONTENT = "{http://purl.org/rss/1.0/modules/content/}encoded"
MEDIA = "{http://search.yahoo.com/mrss/}"

# a post must be about food AND about something opening or on offer
FOOD_RE = re.compile(
    r"\b(restaurants?|caf[eé]s?|bakery|bakeries|bars?|pubs?|brunch|dining|menu|chefs?|hot ?pot|ramen|pizza|"
    r"sushi|coffee|patio|brewery|breweries|bistro|eatery|food|eats|dessert|noodles?|bbq|tacos?|burgers?|"
    r"happy hour|cocktails?)\b", re.I)
NEWS_RE = re.compile(
    r"\b(opens?|opening|opened|now open|grand opening|debuts?|launch(es|ed)?|coming soon|new location|"
    r"deals?|promos?|promotion|discount(s|ed)?|special|specials|free|giveaway|happy hour|bogo|2-for-1|prix fixe)\b", re.I)


def _text(node, tag):
    child = node.find(tag)
    return child.text.strip() if child is not None and child.text and child.text.strip() else None


def _image(item):
    for tag in ("content", "thumbnail"):
        node = item.find(MEDIA + tag)
        if node is not None and (node.get("url") or "").startswith(("http://", "https://")):
            return node.get("url")
    enclosure = item.find("enclosure")
    if enclosure is not None and (enclosure.get("type") or "").startswith("image") and enclosure.get("url"):
        return enclosure.get("url")
    html = (_text(item, CONTENT) or "") + (_text(item, "description") or "")
    match = re.search(r'<img[^>]+src=["\'](https?://[^"\']+)', html)
    return match.group(1) if match else None


# Skip news about other cities (the feeds are Vancouver-based but sometimes cover e.g. a Calgary opening),
# unless the post also names a Metro Vancouver or BC place.
OTHER_CITY_RE = re.compile(
    r"\b(calgary|edmonton|toronto|ottawa|winnipeg|halifax|saskatoon|regina|hamilton|mississauga|brampton|"
    r"montr[eé]al|qu[eé]bec city)\b", re.I)
HOME_RE = re.compile(
    r"\b(vancouver|burnaby|richmond|surrey|coquitlam|langley|delta|new westminster|north shore|port moody|"
    r"maple ridge|metro van|lower mainland|gastown|kitsilano|b\.?c\.?)(?!\w)", re.I)


def _other_city(text):
    return bool(OTHER_CITY_RE.search(text)) and not HOME_RE.search(text)


def parse_feed(xml_bytes, source, label, now=None, food_only=False):
    """Items for the recent posts that are about food openings or deals."""
    now = now or datetime.now(timezone.utc)
    root = ET.fromstring(xml_bytes)
    items = []
    for node in root.iter("item"):
        title, link = _text(node, "title"), _text(node, "link")
        if is_blank(title) or is_blank(link) or not link.startswith(("http://", "https://")):
            continue
        try:
            posted = parsedate_to_datetime(_text(node, "pubDate") or "")
        except (TypeError, ValueError):
            continue
        if posted.tzinfo is None:
            posted = posted.replace(tzinfo=timezone.utc)
        posted = posted.astimezone(timezone.utc)
        if now - posted > timedelta(days=LISTED_DAYS):
            continue
        tags = " ".join(c.text or "" for c in node.findall("category"))
        summary = clean_text(_text(node, "description") or _text(node, CONTENT), limit=240)
        text = f"{title} {tags} {summary or ''}"
        is_food = food_only or FOOD_RE.search(text) or re.search(r"food|restaurant|drink", tags, re.I)
        if not is_food or not NEWS_RE.search(f"{title} {summary or ''}"):
            continue
        if _other_city(f"{title} {summary or ''}"):
            continue
        items.append({
            "title": clean_text(title, limit=200),
            "type": "deal",
            "category": "Food & Drink",
            "is_free": False,
            "price": None,
            "conditions": label,
            "date_start": posted.replace(tzinfo=None).isoformat(timespec="seconds"),
            "date_end": (posted + timedelta(days=LISTED_DAYS)).replace(tzinfo=None).isoformat(timespec="seconds"),
            "lat": None,
            "lng": None,
            "source": source,
            "url": link,
            "venue": None,
            "image_url": _image(node),
            "timezone": "America/Vancouver",
            "description": summary,
        })
    return items


def fetch_food_news(session=requests):
    found = []
    for feed in FEEDS:
        response = session.get(feed["url"], headers={"User-Agent": USER_AGENT}, timeout=30)
        response.raise_for_status()
        found += parse_feed(response.content, feed["source"], feed["label"], food_only=feed["food_only"])
    return found
