"""Find a ticket price for events whose feed listing has none.

For each event with no price we open its 604 Now listing, follow the link to the
official page (tickets / website), and ask Claude to read the price out of that page.
Nothing Claude says is trusted until it is checked against the page text:
  * the quoted sentence must appear word-for-word on the page, and
  * the price (or the word "free") must appear inside that quote.
Anything that fails the check is stored as "no price found" so we never guess.

Polite by design: robots.txt is respected, one request at a time with a pause,
and each event is checked once (price_checked_at). Run on demand:

    python -m backend.price_finder --limit 10

Needs ANTHROPIC_API_KEY. Model can be changed with NABBY_MODEL.
"""
import argparse
import json
import os
import re
import time
import urllib.robotparser
from datetime import datetime, timezone
from urllib.parse import urljoin, urlparse

import requests
from bs4 import BeautifulSoup

from backend.collectors.ical_604now import FREE_RE
from backend.db_client import get_client
from backend.priority import pick_rows

USER_AGENT = "Nabby/0.1 (Douglas College student project)"
DEFAULT_MODEL = "claude-haiku-5-5"
PAUSE_SECONDS = 2.0
MAX_BYTES = 1_500_000
MAX_PAGE_CHARS = 8000

BLOCKED_HOSTS = (
    "604now.com", "facebook.com", "instagram.com", "twitter.com", "x.com", "tiktok.com",
    "youtube.com", "youtu.be", "pinterest.com", "linkedin.com", "google.com", "goo.gl",
    "wp.com", "gravatar.com", "wordpress.org", "apple.com", "mailchimp.com",
)
LINK_WORDS = re.compile(r"ticket|buy|book|register|official|website|learn more|more info|visit|get your|reserve", re.I)
PRICE_HINT = re.compile(r"\$|admission|ticket|price|cost|free|from \d", re.I)
NUMBER_RE = re.compile(r"\d[\d,]*(?:\.\d{1,2})?")


# ---------- fetching ----------

_robots = {}


def allowed_by_robots(url, session=requests):
    parts = urlparse(url)
    origin = f"{parts.scheme}://{parts.netloc}"
    if origin not in _robots:
        rp = urllib.robotparser.RobotFileParser()
        try:
            r = session.get(f"{origin}/robots.txt", headers={"User-Agent": USER_AGENT}, timeout=10)
            if r.status_code == 404:
                rp.parse([])  # no robots.txt: everything allowed
            elif r.ok:
                rp.parse(r.text.splitlines())
            else:
                rp = None  # cannot tell: stay out
        except requests.RequestException:
            rp = None
        _robots[origin] = rp
    rp = _robots[origin]
    return bool(rp and rp.can_fetch(USER_AGENT, url))


def fetch_html(url, session=requests):
    """Page HTML, or None if robots.txt says no, the request fails, or it is not a normal page."""
    if not allowed_by_robots(url, session):
        return None
    try:
        r = session.get(url, headers={"User-Agent": USER_AGENT}, timeout=15)
    except requests.RequestException:
        return None
    if not r.ok or "html" not in r.headers.get("Content-Type", "html").lower():
        return None
    return r.text[:MAX_BYTES]


# ---------- reading pages ----------

def official_link(listing_html, listing_url):
    """The most likely official / ticket link on a 604 Now listing, or None."""
    soup = BeautifulSoup(listing_html, "html.parser")
    best, best_score = None, 0
    for a in soup.find_all("a", href=True):
        href = urljoin(listing_url, a["href"])
        parts = urlparse(href)
        host = parts.netloc.lower().removeprefix("www.")
        if parts.scheme not in ("http", "https") or any(host == b or host.endswith("." + b) for b in BLOCKED_HOSTS):
            continue
        label = a.get_text(" ", strip=True)
        score = 2 if LINK_WORDS.search(label) else 0
        if re.search(r"ticket|tix|book|register", parts.path, re.I):
            score += 1
        if score > best_score:
            best, best_score = href, score
    return best


def page_text(html):
    soup = BeautifulSoup(html, "html.parser")
    for tag in soup(["script", "style", "noscript", "svg", "nav", "footer", "header"]):
        tag.decompose()
    text = re.sub(r"\s+", " ", soup.get_text(" ", strip=True))
    return text


def relevant_text(text, limit=MAX_PAGE_CHARS):
    """Keep the parts of a long page that talk about money."""
    if len(text) <= limit:
        return text
    windows = []
    for m in PRICE_HINT.finditer(text):
        start, end = max(0, m.start() - 200), min(len(text), m.end() + 300)
        if windows and start <= windows[-1][1]:
            windows[-1][1] = end
        else:
            windows.append([start, end])
    chunks, used = [], 0
    for start, end in windows:
        piece = text[start:end]
        if used + len(piece) > limit:
            break
        chunks.append(piece)
        used += len(piece)
    return " ... ".join(chunks) or text[:limit]


# ---------- asking Claude, then checking the answer ----------

PROMPT = """You are reading the web page of an event to find what it costs to attend.

Event: {title}

Page text:
\"\"\"{text}\"\"\"

Reply with JSON only, no other words:
{{"free": true or false, "price_from": the lowest ordinary adult ticket price as a number, or null, "quote": "one sentence copied EXACTLY from the page text that states it, or empty"}}

Rules: use only what is written in the page text. If the page does not clearly state a price or free admission for THIS event, answer {{"free": false, "price_from": null, "quote": ""}}. Never guess."""


def call_claude(prompt):
    import anthropic  # imported here so tests and the rest of Nabby work without it

    client = anthropic.Anthropic()
    msg = client.messages.create(
        model=os.environ.get("NABBY_MODEL", DEFAULT_MODEL),
        max_tokens=300,
        messages=[{"role": "user", "content": prompt}],
    )
    return "".join(b.text for b in msg.content if getattr(b, "type", "") == "text")


def _norm(s):
    return re.sub(r"\s+", " ", s).strip().lower()


def parse_answer(raw):
    match = re.search(r"\{.*\}", raw or "", re.S)
    if not match:
        return None
    try:
        data = json.loads(match.group(0))
    except json.JSONDecodeError:
        return None
    return data if isinstance(data, dict) else None


def verify(answer, text):
    """Return {'is_free', 'price', 'quote'} only if the page really says so; else None."""
    if not answer:
        return None
    quote = str(answer.get("quote") or "").strip()
    if not quote or _norm(quote) not in _norm(text):
        return None  # Claude cited words that are not on the page

    if answer.get("free") is True:
        if FREE_RE.search(quote):
            return {"is_free": True, "price": None, "quote": quote}
        return None

    price = answer.get("price_from")
    if isinstance(price, bool) or not isinstance(price, (int, float)) or not (0 < price <= 2000):
        return None
    in_quote = {float(n.replace(",", "")) for n in NUMBER_RE.findall(quote)}
    if float(price) not in in_quote or "$" not in quote:
        return None
    return {"is_free": False, "price": float(price), "quote": quote[:300]}


def find_price(title, page_html, llm=call_claude):
    text = relevant_text(page_text(page_html))
    answer = parse_answer(llm(PROMPT.format(title=title, text=text)))
    return verify(answer, text)


def price_for_event(item, session=requests, llm=call_claude):
    """(result_or_None, source_url_or_None) for one stored item."""
    listing_url = item["url"]
    listing = fetch_html(listing_url, session)
    if not listing:
        return None, None
    target = official_link(listing, listing_url)
    if target:
        time.sleep(PAUSE_SECONDS)
        official = fetch_html(target, session)
        if official:
            result = find_price(item["title"], official, llm)
            if result:
                return result, target
    # The 604 Now listing itself sometimes states the price
    result = find_price(item["title"], listing, llm)
    return (result, listing_url) if result else (None, None)


# ---------- saving ----------

def enrich_prices(client, limit=10, session=requests, llm=call_claude, pause=PAUSE_SECONDS):
    rows = pick_rows(
        lambda: client.table("items")
        .select("id,title,url,is_free,price")
        .is_("price", "null")
        .eq("is_free", False)
        .is_("price_checked_at", "null")
        .not_.is_("url", "null"),
        limit,
    )
    found = 0
    for row in rows:
        try:
            result, source = price_for_event(row, session, llm)
        except Exception as ex:
            print(f"[price] {row['title']}: {type(ex).__name__}")
            continue  # not marked as checked, so a later run can retry
        update = {"price_checked_at": datetime.now(timezone.utc).isoformat()}
        if result:
            found += 1
            update.update(
                price=result["price"], is_free=result["is_free"],
                price_quote=result["quote"], price_source_url=source,
            )
        client.table("items").update(update).eq("id", row["id"]).execute()
        print(f"[price] {row['title']}: " + (
            "free" if result and result["is_free"] else f"${result['price']:.2f}" if result else "not found"))
        time.sleep(pause)
    print(f"[price] checked {len(rows)}, found {found}")
    return found


def main():
    parser = argparse.ArgumentParser(description="Look up ticket prices on official event pages.")
    parser.add_argument("--limit", type=int, default=10, help="events to check this run (default 10)")
    args = parser.parse_args()
    if not os.environ.get("ANTHROPIC_API_KEY"):
        raise SystemExit("Set ANTHROPIC_API_KEY in .env first.")
    enrich_prices(get_client(), limit=args.limit)


if __name__ == "__main__":
    main()
