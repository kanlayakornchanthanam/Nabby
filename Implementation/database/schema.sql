create table items (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  type text check (type in ('event','deal')),
  category text,
  is_free boolean default false,
  price numeric,
  conditions text,
  date_start timestamp,
  date_end timestamp,
  lat float,
  lng float,
  source text,
  url text,
  venue text,
  image_url text,
  description text,        -- short summary from the feed or the event page
  page_checked_at timestamptz,  -- when backend/page_details.py last read the event page
  timezone text default 'America/Vancouver',  -- zone the event happens in
  confidence float default 1.0,
  score float,
  -- Reddit sentiment cache, filled on demand by the "Show rating" button
  buzz_score float,
  buzz_mentions int,
  buzz_snippet text,
  buzz_url text,
  buzz_matched_on text,
  buzz_checked_at timestamptz,
  -- Price found on the official event page (backend/price_finder.py)
  price_source_url text,
  price_quote text,
  price_checked_at timestamptz,
  created_at timestamp default now()
);

create table user_preferences (
  id uuid primary key default gen_random_uuid(),
  telegram_id text unique,
  home_lat float,
  home_lng float,
  radius_km int default 10,
  free_only boolean default false,
  categories text[],
  created_at timestamp default now()
);

create table feedback (
  id uuid primary key default gen_random_uuid(),
  item_id uuid references items(id),
  telegram_id text,
  liked boolean,
  created_at timestamp default now()
);

-- One row per source url, so re-running the collectors never duplicates events
create unique index if not exists items_url_key on items (url);
