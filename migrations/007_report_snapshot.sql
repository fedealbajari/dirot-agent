create table if not exists report_snapshots (
  id integer primary key,
  saved_at timestamptz not null default now(),
  payload jsonb not null
);
