import streamlit as st
import pydeck as pdk
import os
from supabase import create_client

st.set_page_config(page_title="LocalPicks", layout="wide")

SUPABASE_URL = os.environ.get("SUPABASE_URL", "")
SUPABASE_KEY = os.environ.get("SUPABASE_KEY", "")
supabase = create_client(SUPABASE_URL, SUPABASE_KEY)

st.title("LocalPicks")
st.caption("Free and worth-it events and deals near you")

with st.sidebar:
    st.header("Filters")
    free_only = st.checkbox("Free only")
    max_price = st.slider("Max price ($)", 0, 100, 50)
    category = st.multiselect("Category", ["market", "food", "wellness", "tech"], default=[])

response = supabase.table("items").select("*").execute()
items = response.data or []

filtered = []
for i in items:
    if free_only and not i["is_free"]:
        continue
    if not i["is_free"] and (i["price"] or 0) > max_price:
        continue
    if category and i["category"] not in category:
        continue
    filtered.append(i)

col1, col2 = st.columns([1, 1])

with col1:
    st.subheader(f"{len(filtered)} picks")
    for i in filtered:
        with st.container(border=True):
            tag = "Free" if i["is_free"] else f"${i['price']}"
            st.markdown(f"**{i['title']}**")
            st.caption(f"{i['category']} · {tag} · {i['source']}")
            if i.get("conditions"):
                st.caption(f"Conditions: {i['conditions']}")
            c1, c2 = st.columns(2)
            c1.button("👍", key=f"up_{i['id']}")
            c2.button("👎", key=f"down_{i['id']}")

with col2:
    if filtered:
        st.pydeck_chart(pdk.Deck(
            map_style=None,
            initial_view_state=pdk.ViewState(latitude=49.25, longitude=-123.0, zoom=10),
            layers=[pdk.Layer(
                "ScatterplotLayer",
                data=filtered,
                get_position="[lng, lat]",
                get_radius=250,
                get_fill_color=[255, 100, 0],
                pickable=True,
            )],
            tooltip={"text": "{title}"}
        ))
