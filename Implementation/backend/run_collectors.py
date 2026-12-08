import requests

from backend.collectors.civicplus_ical import fetch_coquitlam_events
from backend.collectors.ical_604now import fetch_604now_events
from backend.collectors.montreal import fetch_montreal_events
from backend.collectors.rss_food import fetch_food_news
from backend.db_client import get_client, upsert_item
from backend.geocode import geocode

MAX_GEOCODE_PER_RUN = 40  # keeps a run polite to Nominatim (about 1 request per second)


def describe_error(ex):
    """Short, key-safe error text (requests errors can contain the API key in the URL)."""
    if isinstance(ex, requests.HTTPError) and ex.response is not None:
        return f"HTTP {ex.response.status_code}"
    return type(ex).__name__


def collect_all():
    """Run every source; one broken source never stops the others."""
    sources = [("604now", fetch_604now_events), ("montreal", fetch_montreal_events),
               ("coquitlam", fetch_coquitlam_events), ("food-news", fetch_food_news)]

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


def stored_coordinates(client):
    """url -> (lat, lng) for rows already located, so nothing is geocoded twice."""
    rows = client.table("items").select("url,lat,lng").execute().data or []
    return {
        r["url"]: (r["lat"], r["lng"])
        for r in rows
        if r.get("url") and r.get("lat") is not None and r.get("lng") is not None
    }


def attach_coordinates(client, items, lookup=geocode, limit=MAX_GEOCODE_PER_RUN):
    """Fill lat/lng for items that have a venue address but no coordinates.

    Order of preference: coordinates from the source, coordinates already stored
    for the same url, then a new geocoding lookup (once per distinct address).
    Items that stay unlocated have lat/lng removed so the upsert never wipes
    coordinates that are already saved.
    """
    known = stored_coordinates(client)
    by_address = {}
    lookups = located = missing = 0

    for item in items:
        if item.get("lat") is not None and item.get("lng") is not None:
            continue
        point = known.get(item.get("url"))
        address = item.get("venue")
        if point is None and address:
            if address in by_address:
                point = by_address[address]
            elif lookups < limit:
                lookups += 1
                try:
                    point = lookup(address)
                except Exception as ex:
                    print(f"[geocode] lookup failed: {describe_error(ex)}")
                    point = None
                by_address[address] = point
        if point:
            item["lat"], item["lng"] = point
            located += 1
        else:
            item.pop("lat", None)
            item.pop("lng", None)
            missing += 1

    print(f"[geocode] located {located}, not located {missing}, new lookups {lookups}")
    return items


def keep_found_prices(client, items):
    """Do not let a fresh feed overwrite a price that price_finder already found.

    The feed has no price, so its items carry price=None and is_free from the
    description. Rows with a verified price source keep their stored values.
    """
    rows = client.table("items").select("url,price_source_url").execute().data or []
    protected = {r["url"] for r in rows if r.get("url") and r.get("price_source_url")}
    for item in items:
        if item.get("url") in protected:
            item.pop("price", None)
            item.pop("is_free", None)
    return items


def main():
    client = get_client()
    items = keep_found_prices(client, attach_coordinates(client, collect_all()))
    for item in items:
        for key in ("image_url", "description"):  # never wipe what page_details.py already found
            if item.get(key) is None:
                item.pop(key, None)
    saved = 0
    for item in items:
        try:
            upsert_item(client, item)
            saved += 1
        except Exception as ex:
            print(f"Skipped: {item['title']} ({describe_error(ex)})")
    print(f"Saved {saved} items")


if __name__ == "__main__":
    main()
