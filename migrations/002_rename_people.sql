delete from marks as old
where old.person in ('אני', 'בת הזוג')
  and exists (
    select 1
    from marks as current
    where current.listing_id = old.listing_id
      and current.tag = old.tag
      and current.person = case old.person when 'אני' then 'Federico' else 'Yulia' end
  );

update marks set person = 'Federico' where person = 'אני';
update marks set person = 'Yulia' where person = 'בת הזוג';

update notes set person = 'Federico' where person = 'אני';
update notes set person = 'Yulia' where person = 'בת הזוג';

update messages set author = 'Federico' where author = 'אני';
update messages set author = 'Yulia' where author = 'בת הזוג';
