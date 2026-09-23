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
  confidence float default 1.0,
  score float,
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
