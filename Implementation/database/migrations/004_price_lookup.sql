-- Run once in the Supabase SQL editor. Columns used by backend/price_finder.py.
alter table items add column if not exists price_source_url text;
alter table items add column if not exists price_quote text;
alter table items add column if not exists price_checked_at timestamptz;
