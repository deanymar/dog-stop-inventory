-- 005_site_staff_edit_own_entries_24h.sql
-- WHAT:   Site staff can edit or delete their OWN usage_events and inventory_records for 24 hours, at sites they are
--         assigned to. Inserts now require the "who entered this" column to be the signed-in user and created_at not in
--         the future. A trigger stops site staff changing created_at on edit (so they cannot reset the 24h clock).
-- WHY:    Security review F3 + F28 [P6, Dec 2026]. Site staff could only add rows (no fixing typos), and nothing stopped
--         them putting another person's id in recorded_by / created_by (those columns only DEFAULT to auth.uid()).
--         Dean chose "own entries for 24 hours". Adjustments are unchanged (any size), by decision.
-- SOURCE: Supabase security review, artifacts #2 and #9 (policies, columns). Written by Claude, reviewed and run by Dean.
-- STATUS: Run Dec 11 2026 (success). NOT yet tested as a site-staff user, and the site pages may not show edit/delete
--         buttons for site staff. Admin and purchaser policies are separate and unchanged.
-- COLUMNS: usage_events.recorded_by, inventory_records.created_by (both default auth.uid()).
-- NOTE:   Permissive policies are OR'd, so the old site-staff insert policies were replaced, not added to.
--         Written to be safe to re-run.

begin;

create or replace function private.lock_created_at()
 returns trigger
 language plpgsql
 set search_path to ''
as $function$
begin
  if (select private.has_role('site_staff')) then
    new.created_at := old.created_at;
  end if;
  return new;
end;
$function$;

drop trigger if exists usage_events_lock_created_at on public.usage_events;
create trigger usage_events_lock_created_at
  before update on public.usage_events
  for each row execute function private.lock_created_at();

drop trigger if exists inventory_records_lock_created_at on public.inventory_records;
create trigger inventory_records_lock_created_at
  before update on public.inventory_records
  for each row execute function private.lock_created_at();

-- usage_events
drop policy if exists site_staff_insert_assigned_usage on public.usage_events;
create policy site_staff_insert_assigned_usage on public.usage_events
  for insert to authenticated
  with check (
    (select private.has_role('site_staff'))
    and (select private.is_assigned_site(site_id))
    and recorded_by = (select auth.uid())
    and created_at <= now()
  );

drop policy if exists site_staff_update_own_usage on public.usage_events;
create policy site_staff_update_own_usage on public.usage_events
  for update to authenticated
  using (
    (select private.has_role('site_staff'))
    and (select private.is_assigned_site(site_id))
    and recorded_by = (select auth.uid())
    and created_at > now() - interval '24 hours'
  )
  with check (
    (select private.has_role('site_staff'))
    and (select private.is_assigned_site(site_id))
    and recorded_by = (select auth.uid())
  );

drop policy if exists site_staff_delete_own_usage on public.usage_events;
create policy site_staff_delete_own_usage on public.usage_events
  for delete to authenticated
  using (
    (select private.has_role('site_staff'))
    and (select private.is_assigned_site(site_id))
    and recorded_by = (select auth.uid())
    and created_at > now() - interval '24 hours'
  );

-- inventory_records (site is found through the order)
drop policy if exists site_staff_insert_assigned_inventory on public.inventory_records;
create policy site_staff_insert_assigned_inventory on public.inventory_records
  for insert to authenticated
  with check (
    (select private.has_role('site_staff'))
    and exists (
      select 1 from public.orders o
      where o.order_id = inventory_records.order_id
        and (select private.is_assigned_site(o.site_id))
    )
    and created_by = (select auth.uid())
    and created_at <= now()
  );

drop policy if exists site_staff_update_own_inventory on public.inventory_records;
create policy site_staff_update_own_inventory on public.inventory_records
  for update to authenticated
  using (
    (select private.has_role('site_staff'))
    and exists (
      select 1 from public.orders o
      where o.order_id = inventory_records.order_id
        and (select private.is_assigned_site(o.site_id))
    )
    and created_by = (select auth.uid())
    and created_at > now() - interval '24 hours'
  )
  with check (
    (select private.has_role('site_staff'))
    and exists (
      select 1 from public.orders o
      where o.order_id = inventory_records.order_id
        and (select private.is_assigned_site(o.site_id))
    )
    and created_by = (select auth.uid())
  );

drop policy if exists site_staff_delete_own_inventory on public.inventory_records;
create policy site_staff_delete_own_inventory on public.inventory_records
  for delete to authenticated
  using (
    (select private.has_role('site_staff'))
    and exists (
      select 1 from public.orders o
      where o.order_id = inventory_records.order_id
        and (select private.is_assigned_site(o.site_id))
    )
    and created_by = (select auth.uid())
    and created_at > now() - interval '24 hours'
  );

commit;

-- ROLLBACK:
--   begin;
--   drop trigger if exists usage_events_lock_created_at on public.usage_events;
--   drop trigger if exists inventory_records_lock_created_at on public.inventory_records;
--   drop function if exists private.lock_created_at();
--   drop policy if exists site_staff_update_own_usage on public.usage_events;
--   drop policy if exists site_staff_delete_own_usage on public.usage_events;
--   drop policy if exists site_staff_insert_assigned_usage on public.usage_events;
--   create policy site_staff_insert_assigned_usage on public.usage_events for insert to authenticated
--     with check ((select private.has_role('site_staff')) and (select private.is_assigned_site(site_id)));
--   drop policy if exists site_staff_update_own_inventory on public.inventory_records;
--   drop policy if exists site_staff_delete_own_inventory on public.inventory_records;
--   drop policy if exists site_staff_insert_assigned_inventory on public.inventory_records;
--   create policy site_staff_insert_assigned_inventory on public.inventory_records for insert to authenticated
--     with check ((select private.has_role('site_staff')) and exists (select 1 from public.orders o
--       where o.order_id = inventory_records.order_id and (select private.is_assigned_site(o.site_id))));
--   commit;
