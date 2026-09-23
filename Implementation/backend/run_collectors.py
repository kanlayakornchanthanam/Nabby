from backend.collectors.ticketmaster import fetch_ticketmaster_events
from backend.db_client import get_client, insert_item

def main():
    client = get_client()
    items = fetch_ticketmaster_events()
    inserted = 0
    for i in items:
        try:
            insert_item(client, i)
            inserted += 1
        except Exception as ex:
            print(f"Skipped: {i['title']} ({ex})")
    print(f"Inserted {inserted} items")

if __name__ == "__main__":
    main()
