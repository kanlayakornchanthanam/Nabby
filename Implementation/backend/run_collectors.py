import os

import requests

from backend.collectors.ical_604now import fetch_604now_events
from backend.collectors.ticketmaster import fetch_ticketmaster_events
from backend.db_client import get_client, upsert_item


def describe_error(ex):
    """Short, key-safe error text (requests errors can contain the API key in the URL)."""
    if isinstance(ex, requests.HTTPError) and ex.response is not None:
        return f"HTTP {ex.response.status_code}"
    return type(ex).__name__


def collect_all():
    """Run every source; one broken source never stops the others."""
    sources = [("604now", fetch_604now_events)]
    if os.environ.get("TICKETMASTER_API_KEY"):
        sources.append(("ticketmaster", fetch_ticketmaster_events))
    else:
        print("[ticketmaster] skipped: TICKETMASTER_API_KEY not set")

    items = []
    for name, fetch in sources:
        try:
            found = fetch()
        except Exception as ex:
            print(f"[{name}] skipped: {describe_error(ex)}")
            continue
        print(f"[{name}] collected {len(found)} items")
        items += found
    return items


def main():
    client = get_client()
    saved = 0
    for item in collect_all():
        try:
            upsert_item(client, item)
            saved += 1
        except Exception as ex:
            print(f"Skipped: {item['title']} ({describe_error(ex)})")
    print(f"Saved {saved} items")


if __name__ == "__main__":
    main()
