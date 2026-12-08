-- Run this ONLY after your local .env uses the service_role key (SUPABASE_KEY),
-- because collectors and Streamlit write to the database and RLS blocks the anon key from writing.
-- The public website uses the anon key and can only READ events.

alter table items enable row level security;
alter table user_preferences enable row level security;
alter table feedback enable row level security;

drop policy if exists "Public can read items" on items;
create policy "Public can read items" on items for select to anon, authenticated using (true);
-- user_preferences and feedback get no policies: nobody but the service_role key can touch them.
