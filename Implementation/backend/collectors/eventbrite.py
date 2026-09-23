import os
import requests
from datetime import datetime, timedelta

def fetch_eventbrite_events(location="Vancouver", radius_km=25):
    token = os.environ["EVENTBRITE_API_KEY"]
    url = "https://www.eventbriteapi.com/v3/events/search/"
    headers = {"Authorization": f"Bearer {token}"}
    params = {
        "location.address": location,
        "location.within": f"{radius_km}km",
        "start_date.range_start": datetime.utcnow().isoformat() + "Z",
        "expand": "venue"
    }
    response = requests.get(url, headers=headers, params=params)
    response.raise_for_status()
    events = response.json().get("events", [])

    items = []
    for e in events:
        venue = e.get("venue") or {}
        items.append({
            "title": e["name"]["text"],
            "type": "event",
            "category": "general",
            "is_free": e.get("is_free", False),
            "price": None,
            "conditions": None,
            "date_start": e["start"]["utc"],
            "lat": float(venue.get("latitude")) if venue.get("latitude") else None,
            "lng": float(venue.get("longitude")) if venue.get("longitude") else None,
            "source": "eventbrite",
            "url": e["url"],
        })
    return items

if __name__ == "__main__":
    results = fetch_eventbrite_events()
    print(f"Found {len(results)} events")
    for r in results[:3]:
        print(r["title"], "-", r["url"])
