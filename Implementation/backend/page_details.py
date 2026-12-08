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
from datetime import datetime, timezone
from urllib.parse import urljoin

from bs4 import BeautifulSoup

from backend.db_client import get_client
from backend.price_finder import fetch_html
from backend.textutil import clean_text, is_blank

PAUSE_SECONDS = 1.5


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
    rows = (
        client.table("items")
        .select("id,title,url,image_url,description")
        .is_("image_url", "null")
        .is_("page_checked_at", "null")
        .not_.is_("url", "null")
        .limit(limit)
        .execute()
        .data
        or []
    )
    got_image = 0
    for row in rows:
        update = {"page_checked_at": datetime.now(timezone.utc).isoformat()}
        html = fetch_html(row["url"], session)  # None when robots.txt says no or the page fails
        if html:
            image, description = read_preview(html, row["url"])
            if image:
                update["image_url"] = image
                got_image += 1
            if description and is_blank(row.get("description")):
                update["description"] = description
        client.table("items").update(update).eq("id", row["id"]).execute()
        print(f"[page] {row['title'][:50]}: " + ("image" if "image_url" in update else "no image"))
        time.sleep(pause)
    print(f"[page] checked {len(rows)}, images found {got_image}")
    return got_image


def main():
    parser = argparse.ArgumentParser(description="Read preview picture and summary from event pages.")
    parser.add_argument("--limit", type=int, default=40, help="pages to read this run (default 40)")
    args = parser.parse_args()
    enrich_pages(get_client(), limit=args.limit)


if __name__ == "__main__":
    main()
