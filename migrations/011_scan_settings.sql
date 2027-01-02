create table if not exists scan_settings (
  id integer primary key,
  enabled boolean not null default true,
  hour integer not null default 8,
  minute integer not null default 0,
  days jsonb not null default '[0,1,2,3,4,5,6]'::jsonb,
  rooms jsonb not null default '[4,4.5]'::jsonb,
  max_price integer not null default 12500,
  neighborhoods jsonb not null,
  sources jsonb not null,
  updated_at timestamptz not null default now(),
  constraint scan_settings_one check (id = 1)
);
