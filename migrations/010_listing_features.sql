alter table listings add column if not exists features jsonb not null default '{}'::jsonb;
