create table if not exists write_sessions (
  token text primary key,
  created_at timestamptz not null default now()
);
