alter table listings add column if not exists previous_price integer;
alter table listings add column if not exists previous_price_missing boolean;
alter table listings add column if not exists price_changed_at timestamptz;
