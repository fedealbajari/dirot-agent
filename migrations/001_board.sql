create table if not exists listings (
  id text primary key,
  source text not null,
  neighborhood text not null,
  street text not null,
  rooms numeric not null,
  price integer,
  price_missing boolean not null default false,
  floor text not null default '',
  size_sqm integer,
  project boolean not null default false,
  page_scope text not null default 'neighborhood'
);

create table if not exists marks (
  listing_id text not null references listings(id),
  person text not null,
  tag text not null,
  created_at timestamptz not null default now(),
  primary key (listing_id, person, tag)
);

create table if not exists notes (
  id bigserial primary key,
  listing_id text references listings(id),
  person text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists messages (
  id bigserial primary key,
  author text not null,
  body text not null,
  created_at timestamptz not null default now()
);
