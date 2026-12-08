import os
import sys
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

import pydeck as pdk
import streamlit as st
from supabase import create_client

# Let the dashboard import the backend package (Implementation/backend)
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

try:
    from backend.sentiment import cached_buzz, get_or_fetch_buzz
    SENTIMENT_READY = True
except ImportError:  # praw / vaderSentiment not installed yet
    SENTIMENT_READY = False

VANCOUVER = ZoneInfo("America/Vancouver")

st.set_page_config(page_title="Nabby", layout="wide")

SUPABASE_URL = os.environ.get("SUPABASE_URL", "")
SUPABASE_KEY = os.environ.get("SUPABASE_KEY", "")
supabase = create_client(SUPABASE_URL, SUPABASE_KEY)

st.title("Nabby")
st.caption("Nab the best events near you: free first, then the ones worth paying for")


def parse_start(value):
    """Stored timestamps are UTC without a zone; return an aware datetime or None."""
    if not value:
        return None
    try:
        parsed = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    except ValueError:
        return None
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)


def price_tag(item):
    if item["is_free"]:
        return "Free"
    if item.get("price") is not None:
        return f"${item['price']:g}"
    return "Price not listed"


def render_buzz(buzz):
    if not buzz["mentions"]:
        st.info("No Reddit chatter found for this event yet.")
        return
    st.markdown(
        f"**{buzz['label']}** · score {buzz['score']:+.2f} · "
        f"{buzz['mentions']} posts and comments"
    )
    basis = "posts about the venue" if buzz.get("matched_on") == "venue" else "posts about this event"
    st.caption(f"Based on {basis} in r/vancouver")
    if buzz.get("snippet"):
        st.text(f"“{buzz['snippet']}”")
        if buzz.get("url"):
            st.caption(f"[View on Reddit]({buzz['url']})")


with st.sidebar:
    st.header("Filters")
    free_only = st.checkbox("Free only")
    max_price = st.slider("Max price ($)", 0, 200, 100)
    category = st.multiselect(
        "Category", ["Music", "Sports", "Arts & Theatre", "market", "food", "wellness", "tech"], default=[]
    )
    top_n = st.number_input("Events to show", min_value=1, max_value=50, value=10)

response = supabase.table("items").select("*").execute()
items = response.data or []

now = datetime.now(timezone.utc)
filtered = []
for i in items:
    start = parse_start(i.get("date_start"))
    end = parse_start(i.get("date_end"))
    last_moment = end or start
    if last_moment and last_moment < now:
        continue  # already over (long-running events stay until their end date)
    if free_only and not i["is_free"]:
        continue
    if not i["is_free"] and (i.get("price") or 0) > max_price:
        continue
    if category and i.get("category") not in category:
        continue
    filtered.append(i)

def sort_start(item):
    start = parse_start(item.get("date_start"))
    return max(start, now) if start else now  # already-running events sort as "now"


# Free first, then soonest
filtered.sort(key=lambda i: (not i["is_free"], sort_start(i)))
picks = filtered[: int(top_n)]

col1, col2 = st.columns([1, 1])

with col1:
    st.subheader(f"{len(picks)} picks")
    for i in picks:
        with st.container(border=True):
            if i.get("image_url"):
                st.image(i["image_url"])
            st.markdown(f"**{i['title']}**")

            start = parse_start(i.get("date_start"))
            end = parse_start(i.get("date_end"))
            if start and start < now and end:
                when = "Now through " + end.astimezone(VANCOUVER).strftime("%b %d")
            elif start:
                when = start.astimezone(VANCOUVER).strftime("%a %b %d, %I:%M %p")
            else:
                when = "Date TBA"
            details = [when, price_tag(i)]
            if i.get("venue"):
                details.insert(1, i["venue"])
            st.caption(" · ".join(details))
            st.caption(f"{i.get('category') or 'general'} · {i['source']}")
            if i.get("conditions"):
                st.caption(f"Conditions: {i['conditions']}")

            c1, c2, c3 = st.columns(3)
            c1.button("👍", key=f"up_{i['id']}")
            c2.button("👎", key=f"down_{i['id']}")
            rate_clicked = c3.button("⭐ Show rating", key=f"rate_{i['id']}", disabled=not SENTIMENT_READY)

            if rate_clicked:
                with st.spinner("Checking Reddit..."):
                    try:
                        buzz = get_or_fetch_buzz(supabase, i)
                    except Exception as ex:
                        st.warning(f"Couldn't get the rating right now: {ex}")
                    else:
                        render_buzz(buzz)
            elif SENTIMENT_READY:
                saved = cached_buzz(i)  # earlier clicks stay visible, no new Reddit call
                if saved:
                    render_buzz(saved)

with col2:
    mappable = [i for i in picks if i.get("lat") is not None and i.get("lng") is not None]
    if mappable:
        st.pydeck_chart(pdk.Deck(
            map_style=None,
            initial_view_state=pdk.ViewState(latitude=49.25, longitude=-123.0, zoom=10),
            layers=[pdk.Layer(
                "ScatterplotLayer",
                data=mappable,
                get_position="[lng, lat]",
                get_radius=250,
                get_fill_color=[255, 100, 0],
                pickable=True,
            )],
            tooltip={"text": "{title}"}
        ))
