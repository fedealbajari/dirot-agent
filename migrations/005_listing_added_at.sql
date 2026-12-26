alter table listings add column if not exists added_at timestamptz not null default now();
