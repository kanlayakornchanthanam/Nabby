-- Run once in the Supabase SQL editor. Each event keeps the time zone it happens in
-- (Vancouver events stay America/Vancouver, Montreal events use America/Toronto).
alter table items add column if not exists timezone text default 'America/Vancouver';
