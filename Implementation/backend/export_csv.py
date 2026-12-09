"""Export the cleaned events table to CSV for course submission.

Run from Implementation/: python -m backend.export_csv
Google Places data is never stored in the database, so it is not in the file.
"""
import csv
import sys

from backend.db_client import get_client

COLUMNS = ["title", "type", "category", "is_free", "price", "date_start", "date_end",
           "lat", "lng", "source", "url", "venue", "image_url", "description",
           "price_source_url", "price_quote", "created_at"]


def main(path="nabby_events_modified.csv"):
    client = get_client()
    rows, start = [], 0
    while True:
        batch = (client.table("items").select(",".join(COLUMNS))
                 .order("created_at").range(start, start + 999).execute().data)
        rows += batch
        if len(batch) < 1000:
            break
        start += 1000
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=COLUMNS)
        w.writeheader()
        w.writerows(rows)
    print(f"Wrote {len(rows)} rows to {path}")


if __name__ == "__main__":
    main(*sys.argv[1:2])
