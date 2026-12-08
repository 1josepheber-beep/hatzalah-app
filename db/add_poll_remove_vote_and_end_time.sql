-- ============================================================
--  1.25.0
--  (a) An end TIME for an announcement, next to its end date.
--      Text "HH:MM" (24-hour, Houston wall-clock time). Blank means
--      the end of that day, which is what the date alone always meant.
--  (b) Lets a member take their poll vote back.
--      Named poll: their row in announcement_reads is deleted.
--      Anonymous poll: the phone says which choice was theirs (the
--      server never knew), one is taken off that count and they come
--      off the register, so they can vote again or not at all.
--      A member can only remove their own vote; an admin can remove
--      anyone's.
-- ============================================================

alter table public.announcements add column if not exists show_until_time text;

create or replace function public.announcement_remove_vote(
  p_ann_id bigint, p_unit text, p_choice text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare anon boolean; k text; on_register boolean; have integer; gone integer;
begin
  if not public.is_member() then
    return json_build_object('ok', false, 'error', 'Not a member');
  end if;
  if coalesce(trim(p_unit),'') = '' then
    return json_build_object('ok', false, 'error', 'No unit');
  end if;
  if lower(trim(p_unit)) <> lower(trim(coalesce(public.my_unit(),''))) and not public.is_admin() then
    return json_build_object('ok', false, 'error', 'You can only remove your own vote');
  end if;

  select coalesce(anonymous,'') = 'X', coalesce(kind,'feature')
    into anon, k
    from public.announcements where id = p_ann_id;

  if k is null or k <> 'poll' then
    return json_build_object('ok', false, 'error', 'Not a poll');
  end if;

  select true into on_register
    from public.announcement_reads
   where ann_id = p_ann_id
     and lower(trim(unit)) = lower(trim(p_unit))
     and action = 'voted'
   limit 1;

  if not coalesce(on_register, false) then
    return json_build_object('ok', false, 'error', 'You have not voted in this poll');
  end if;

  if anon then
    if coalesce(trim(p_choice),'') = '' then
      return json_build_object('ok', false, 'error', 'This phone has no record of your vote, so it cannot be removed');
    end if;
    -- Don't let a count go below zero if a phone sends a stale choice.
    select votes into have from public.poll_tallies
     where ann_id = p_ann_id and choice = trim(p_choice);
    if have is null or have < 1 then
      return json_build_object('ok', false, 'error', 'That vote could not be found');
    end if;
    update public.poll_tallies
       set votes = votes - 1
     where ann_id = p_ann_id and choice = trim(p_choice);
  end if;

  delete from public.announcement_reads
   where ann_id = p_ann_id
     and lower(trim(unit)) = lower(trim(p_unit))
     and action = 'voted';
  get diagnostics gone = row_count;

  return json_build_object('ok', true, 'removed', gone);
end;
$$;

revoke all on function public.announcement_remove_vote(bigint, text, text) from public;
grant execute on function public.announcement_remove_vote(bigint, text, text) to authenticated;

select 'ready' as status;
