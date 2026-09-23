import os
from supabase import create_client

def get_client():
    url = os.environ["SUPABASE_URL"]
    key = os.environ["SUPABASE_KEY"]
    return create_client(url, key)

def insert_item(client, item: dict):
    return client.table("items").insert(item).execute()

def get_items(client, filters: dict = None):
    query = client.table("items").select("*")
    if filters:
        for k, v in filters.items():
            query = query.eq(k, v)
    return query.execute().data
