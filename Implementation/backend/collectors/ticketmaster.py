import os
import requests
from datetime import datetime

def pick_image(images, min_width=500):
    """Choose a 16:9 image that is wide enough to look sharp but not huge."""
    if not images:
        return None
    wide = [im for im in images if im.get("ratio") == "16_9" and im.get("url")]
    pool = wide or [im for im in images if im.get("url")]
    if not pool:
        return None
    big_enough = [im for im in pool if (im.get("width") or 0) >= min_width]
    candidates = big_enough or pool
    # smallest image that still meets min_width keeps page loads light
    best = min(candidates, key=lambda im: im.get("width") or 0) if big_enough else \
        max(candidates, key=lambda im: im.get("width") or 0)
    return best["url"]

def fetch_ticketmaster_events(city="Vancouver", country_code="CA", size=50):
    api_key = os.environ["TICKETMASTER_API_KEY"]
    url = "https://app.ticketmaster.com/discovery/v2/events.json"
    params = {
        "apikey": api_key,
        "city": city,
        "countryCode": country_code,
        "size": size,
        "sort": "date,asc",
    }
    response = requests.get(url, params=params)
    response.raise_for_status()
    data = response.json()
    events = data.get("_embedded", {}).get("events", [])

    items = []
    for e in events:
        venue = None
        try:
            venue = e["_embedded"]["venues"][0]
        except (KeyError, IndexError):
            pass

        price_ranges = e.get("priceRanges", [])
        min_price = price_ranges[0]["min"] if price_ranges else None
        is_free = min_price == 0

        items.append({
            "title": e["name"],
            "type": "event",
            "category": e.get("classifications", [{}])[0].get("segment", {}).get("name", "general"),
            "is_free": is_free,
            "price": min_price,
            "conditions": None,
            "date_start": e.get("dates", {}).get("start", {}).get("dateTime"),
            "lat": float(venue["location"]["latitude"]) if venue and venue.get("location") else None,
            "lng": float(venue["location"]["longitude"]) if venue and venue.get("location") else None,
            "source": "ticketmaster",
            "url": e.get("url"),
            "venue": venue.get("name") if venue else None,
            "image_url": pick_image(e.get("images")),
        })
    return items

if __name__ == "__main__":
    results = fetch_ticketmaster_events()
    print(f"Found {len(results)} events")
    for r in results[:5]:
        print("-", r["title"], "-", r["price"])
