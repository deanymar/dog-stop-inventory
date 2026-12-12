-- 004_role_checks_require_active.sql
-- WHAT:   private.has_role() and private.is_assigned_site() now also require profiles.is_active, and
--         public.record_login() gets an empty search_path.
-- WHY:    Security review F4 + F8 [P6, Dec 2026]. Deactivating a person only blocked token refresh, so an access token
--         (about 1 hour) kept working. Now RLS denies a deactivated person right away. profiles.is_active is NOT NULL
--         default true, so active people are unaffected. record_login already uses fully qualified names, so an empty
--         search_path is safe.
-- SOURCE: Supabase security review, artifact #4 (functions). Written by Claude, reviewed and run by Dean.
-- STATUS: Run Dec 11 2026. Verified in pg_proc: both helpers reference is_active; all three functions have search_path="".
--         A deactivated test user appears in the People list. Their data being blocked was not re-tested end to end.
-- NOTE:   Same names, arguments and security settings as before, so existing policies and EXECUTE grants keep working.

create or replace function private.has_role(requested_role text)
 returns boolean
 language sql
 stable security definer
 set search_path to ''
as $function$
  select exists (
    select 1
    from public.profiles as p
    where p.user_id = (select auth.uid())
      and p.role = requested_role
      and p.is_active
  );
$function$;

create or replace function private.is_assigned_site(requested_site_id bigint)
 returns boolean
 language sql
 stable security definer
 set search_path to ''
as $function$
  select exists (
    select 1
    from public.site_assignments as sa
    join public.profiles as p on p.user_id = sa.user_id
    where sa.user_id = (select auth.uid())
      and sa.site_id = requested_site_id
      and p.is_active
  );
$function$;

alter function public.record_login() set search_path = '';

-- ROLLBACK (original bodies, before this change):
--   create or replace function private.has_role(requested_role text)
--    returns boolean language sql stable security definer set search_path to ''
--   as $function$
--     select exists (select 1 from public.profiles as p
--       where p.user_id = (select auth.uid()) and p.role = requested_role);
--   $function$;
--   create or replace function private.is_assigned_site(requested_site_id bigint)
--    returns boolean language sql stable security definer set search_path to ''
--   as $function$
--     select exists (select 1 from public.site_assignments as sa
--       where sa.user_id = (select auth.uid()) and sa.site_id = requested_site_id);
--   $function$;
--   alter function public.record_login() set search_path = 'public';
