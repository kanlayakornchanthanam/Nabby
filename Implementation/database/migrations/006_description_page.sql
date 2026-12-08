-- Run once in the Supabase SQL editor. Event details and the page-reading step.
alter table items add column if not exists description text;
alter table items add column if not exists page_checked_at timestamptz;
