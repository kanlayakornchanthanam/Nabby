"""Fill in a picture and a short description from each event's own web page.

Some sources (the City of Montreal and city calendars) have no images. Every event keeps a link to
its page, and most pages declare a preview picture and summary for link sharing (the og:image and
og:description tags). We read only those two tags, respect robots.txt, make one request at a time
with a pause, and look at each page once (page_checked_at). The picture is shown hot-linked with a
link back to the organizer's page; nothing is copied or resold.

    python -m backend.page_details --limit 40
"""
import argparse
import time
from collections import Counter
from datetime import datetime, timezone
from urllib.parse import urljoin

from bs4 import BeautifulSoup

from backend.db_client import get_client
from backend.price_finder import fetch_html
from backend.priority import pick_rows
from backend.textutil import clean_text, is_blank

PAUSE_SECONDS = 1.5
GENERIC_AFTER = 3  # the same picture on this many pages of one run is a site logo, not an event photo


def read_preview(html, page_url):
    """(image_url, description) from a page's sharing tags; either may be None."""
    soup = BeautifulSoup(html, "html.parser")

    def meta(*names):
        for name in names:
            tag = soup.find("meta", attrs={"property": name}) or soup.find("meta", attrs={"name": name})
            if tag and not is_blank(tag.get("content")):
                return tag["content"].strip()
        return None

    image = meta("og:image", "twitter:image")
    if image:
        image = urljoin(page_url, image)
        if not image.startswith(("http://", "https://")):
            image = None
    return image, clean_text(meta("og:description", "description", "twitter:description"), limit=500)


def enrich_pages(client, limit=40, session=None, pause=PAUSE_SECONDS):
    import requests

    session = session or requests
    rows = pick_rows(
        lambda: client.table("items")
        .select("id,title,url,image_url,description")
        .is_("image_url", "null")
        .is_("page_checked_at", "null")
        .not_.is_("url", "null"),
        limit,
    )
    # Read every page first, then save, so a picture repeated across pages can be recognised as a logo
    found = []
    for row in rows:
        html = fetch_html(row["url"], session)  # None when robots.txt says no or the page fails
        image, description = read_preview(html, row["url"]) if html else (None, None)
        found.append((row, image, description))
        time.sleep(pause)

    counts = Counter(image for _, image, _ in found if image)
    generic = {image for image, n in counts.items() if n >= GENERIC_AFTER}
    got_image = 0
    for row, image, description in found:
        update = {"page_checked_at": datetime.now(timezone.utc).isoformat()}
        if image and image not in generic:
            update["image_url"] = image
            got_image += 1
        if description and is_blank(row.get("description")):
            update["description"] = description
        client.table("items").update(update).eq("id", row["id"]).execute()
        print(f"[page] {row['title'][:50]}: " + ("image" if "image_url" in update else "no image"))
    print(f"[page] checked {len(rows)}, images found {got_image}, skipped {len(generic)} shared logo(s)")
    return got_image


def main():
    parser = argparse.ArgumentParser(description="Read preview picture and summary from event pages.")
    parser.add_argument("--limit", type=int, default=40, help="pages to read this run (default 40)")
    args = parser.parse_args()
    enrich_pages(get_client(), limit=args.limit)


if __name__ == "__main__":
    main()
