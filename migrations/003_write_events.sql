create table if not exists write_events (
  id bigserial primary key,
  created_at timestamptz not null default now()
);

create index if not exists write_events_created_at on write_events (created_at);
