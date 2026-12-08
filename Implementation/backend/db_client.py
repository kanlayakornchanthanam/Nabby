import os

from supabase import create_client

try:  # read Implementation/.env so keys never have to be typed in the terminal
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

def get_client():
    url = os.environ["SUPABASE_URL"]
    key = os.environ["SUPABASE_KEY"]
    return create_client(url, key)

def insert_item(client, item: dict):
    return client.table("items").insert(item).execute()

def upsert_item(client, item: dict):
    """Insert, or update the existing row with the same url (no duplicates on re-runs).

    Needs the unique index on items(url) from migrations/002_unique_url.sql.
    Columns not in `item` (such as the cached Reddit rating) are left untouched.
    """
    return client.table("items").upsert(item, on_conflict="url").execute()

def get_items(client, filters: dict = None):
    query = client.table("items").select("*")
    if filters:
        for k, v in filters.items():
            query = query.eq(k, v)
    return query.execute().data
