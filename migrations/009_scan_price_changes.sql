update listings
set previous_price = 7200,
    previous_price_missing = false,
    price_changed_at = coalesce(price_changed_at, now())
where id = 'L007'
  and price = 6900
  and price_changed_at is null;

update listings
set previous_price = 10000,
    previous_price_missing = false,
    price_changed_at = coalesce(price_changed_at, now())
where id = 'L040'
  and price = 9500
  and price_changed_at is null;
