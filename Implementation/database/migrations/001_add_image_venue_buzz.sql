-- Run once in the Supabase SQL editor if the items table already exists.
-- (New installs get these columns from schema.sql.)
alter table items add column if not exists venue text;
alter table items add column if not exists image_url text;
alter table items add column if not exists buzz_score float;
alter table items add column if not exists buzz_mentions int;
alter table items add column if not exists buzz_snippet text;
alter table items add column if not exists buzz_url text;
alter table items add column if not exists buzz_checked_at timestamptz;
alter table items add column if not exists buzz_matched_on text;
