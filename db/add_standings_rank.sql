-- ============================================================
--  1.26.0  "Show Rank" on My Standing
--  A member sees where they fall among the responders each quarter
--  ("#3 of 20"), never anyone else's numbers. The ranking is worked
--  out here, in the database, so a phone is only ever handed its own
--  position.
--    * Ranked together: active Primary, Backup and Observer responders.
--      Not ranked: Medical Control, dispatchers, inactive.
--    * By total calls in the quarter; no calls counts as 0.
--    * Ties share a position (two on 14 calls are both #3, next is #5).
--    * Past quarters use today's roster (the app keeps no history of
--      who was active when).
--    * Returns nothing unless the setting "Standings Show Rank" is On,
--      and nothing to a caller who is not in the ranked group.
-- ============================================================

insert into public.settings (setting, value)
select 'Standings Show Rank', 'Off'
where not exists (select 1 from public.settings where setting = 'Standings Show Rank');

create or replace function public.call_rank_mine()
returns table(period text, pos integer, of_n integer)
language sql
stable
security definer
set search_path = public
as $$
  with on_ as (
    select 1 from public.settings
     where setting = 'Standings Show Rank'
       and lower(trim(coalesce(value,''))) in ('on','x','yes','true','1')
     limit 1
  ),
  grp as (
    select distinct lower(trim(r.unit)) as u
      from public.roster r
     where public.is_member()
       and exists (select 1 from on_)
       and coalesce(trim(r.unit),'') <> ''
       and lower(trim(coalesce(r.active,''))) not in ('no','off','false','0')
       and lower(trim(coalesce(r.status,''))) in ('primary','backup','observer')
       and lower(coalesce(r.type,'')) !~ 'medical control|physician|doctor|dispatch|non respond'
       and trim(r.unit) !~* '^md-?[0-9]*$'
  ),
  per as (select distinct c.period from public.call_stats c),
  tot as (
    select p.period, g.u,
           coalesce((select sum(c.total) from public.call_stats c
                      where c.period = p.period and lower(trim(c.unit)) = g.u), 0) as calls
      from per p cross join grp g
  ),
  rk as (
    select t.period, t.u,
           rank()   over (partition by t.period order by t.calls desc)::int as pos,
           count(*) over (partition by t.period)::int as of_n
      from tot t
  )
  select rk.period, rk.pos, rk.of_n
    from rk
   where rk.u = lower(trim(coalesce(public.my_unit(),'')))
   order by rk.period desc;
$$;

revoke all on function public.call_rank_mine() from public;
grant execute on function public.call_rank_mine() to authenticated;

select 'ready' as status;
