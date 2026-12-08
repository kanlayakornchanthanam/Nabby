-- Run once in the Supabase SQL editor. Lets re-running the collectors update
-- existing rows instead of creating duplicates.
create unique index if not exists items_url_key on items (url);
