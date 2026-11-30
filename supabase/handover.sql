-- ============================================================
-- Hand a lead over to another staff member (e.g. when status = Visited)
-- Run once in Supabase -> SQL Editor. Safe to re-run.
--
--  * Each lead status gets a setting "Allow hand-over to another staff"
--    (Settings -> Lead statuses). It starts ON for the status "Visited".
--  * When a lead is in such a status, the staff member working on it can
--    hand it to any other ACTIVE staff member.
--  * Changing a lead's owner at any other time stays Admin-only.
--  * Every hand-over is written to the lead's timeline under the name of the
--    person who did it.
-- ============================================================

alter table lead_statuses add column if not exists allows_handover boolean not null default false;

update lead_statuses set allows_handover = true where lower(trim(name)) = 'visited';

-- 1. The list of staff a lead can be handed to (names only).
--    A function is used because staff cannot normally read other staff profiles.
create or replace function public.list_handover_staff()
returns table (id uuid, full_name text)
language sql stable security definer set search_path = public as $$
  select p.id, p.full_name
  from profiles p
  where p.role = 'staff' and p.active
    and exists (select 1 from profiles me where me.id = auth.uid() and me.active)
  order by p.full_name;
$$;
revoke all on function public.list_handover_staff() from public, anon;
grant execute on function public.list_handover_staff() to authenticated;

-- 2. The owner-protection rule (staff cannot change a lead's owner), now with a
--    single exception: the hand-over function below switches a flag on for the
--    moment it changes the owner.
create or replace function public.protect_lead_admin_fields()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- auth.uid() is null for the SQL Editor / service role, so those are not blocked
  if auth.uid() is not null and not is_admin() then
    if new.assigned_staff_id is distinct from old.assigned_staff_id
       and coalesce(current_setting('app.lead_handover', true), '') <> 'on' then
      raise exception 'Only Admin can reassign leads';
    end if;
    if new.converted is distinct from old.converted
       or new.client_id is distinct from old.client_id then
      raise exception 'Only Admin can convert leads';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists leads_protect_admin_fields on leads;
create trigger leads_protect_admin_fields
before update on leads
for each row execute function public.protect_lead_admin_fields();

-- 3. The hand-over itself
create or replace function public.handover_lead(p_lead_id uuid, p_new_staff_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_lead leads%rowtype;
  v_me profiles%rowtype;
  v_new profiles%rowtype;
  v_old_name text;
  v_share boolean := false;
begin
  if auth.uid() is null then
    raise exception 'Please sign in again';
  end if;

  select * into v_me from profiles where id = auth.uid();
  if v_me.id is null or not v_me.active then
    raise exception 'Your account is not active';
  end if;

  select * into v_lead from leads where id = p_lead_id;
  if v_lead.id is null then
    raise exception 'Lead not found';
  end if;

  select * into v_new from profiles where id = p_new_staff_id;
  if v_new.id is null or v_new.role <> 'staff' or not v_new.active then
    raise exception 'Please choose an active staff member';
  end if;

  if v_lead.assigned_staff_id is not distinct from p_new_staff_id then
    return; -- already with that person
  end if;

  if v_me.role <> 'admin' then
    -- you must be allowed to work on this lead: it is yours, or team sharing is on
    if v_lead.assigned_staff_id is distinct from auth.uid() then
      if to_regprocedure('public.staff_share_enabled()') is not null then
        execute 'select public.staff_share_enabled()' into v_share;
      end if;
      if not v_share then
        raise exception 'You can only hand over your own leads';
      end if;
    end if;
    -- and the lead must be in a status that allows hand-over
    if not exists (select 1 from lead_statuses s where s.name = v_lead.status and s.allows_handover) then
      raise exception 'This lead''s status does not allow hand-over. Set it to a hand-over status (for example Visited) first.';
    end if;
  end if;

  select full_name into v_old_name from profiles where id = v_lead.assigned_staff_id;

  perform set_config('app.lead_handover', 'on', true);
  update leads set assigned_staff_id = p_new_staff_id where id = p_lead_id;
  perform set_config('app.lead_handover', '', true);

  insert into lead_activities (lead_id, actor_id, actor_name, activity_type, detail)
  values (p_lead_id, auth.uid(), v_me.full_name, 'Lead handed over',
          coalesce(v_old_name, 'Unassigned') || ' → ' || v_new.full_name);
end;
$$;
revoke all on function public.handover_lead(uuid, uuid) from public, anon;
grant execute on function public.handover_lead(uuid, uuid) to authenticated;
