-- 026_product_groups.sql
-- STATUS: Applied to the live database Dec 21 2026 (Dean approved: "run everything"). Tested in SQL: duplicates refused,
--         near-duplicates refused at 0.95, delete refused, RLS on with 3 policies. Follow-up grant in 026b.
-- WHAT:   1. New table product_group (admin-only writes, nobody can delete).
--         2. Duplicate rule in the database: a normalized key must be unique, and a name that is
--            0.95 or more similar (Jaro-Winkler) to an existing group is refused.
--         3. skus.product_group_id: every SKU must belong to one group (required).
--         4. One placeholder group "Unassigned" gets every existing SKU.
-- WHY:    Store manager wants SKUs sorted into groups (kitchen, pet supplies, ...). Duplicates such as
--         "Pet Food" and "Pet Foods" must be impossible, so the rule lives in the database, not only the page.
--         Groups cannot be deleted; renaming a group renames it for every SKU in it, because SKUs
--         point to the group by id.
-- SOURCE: Dean's request, Dec 21 2026 (chat). Decisions: one group per SKU; many SKUs per group;
--         group required; admin only; edit but no delete; no new library (Jaro-Winkler in SQL here).
-- NOTE:   Number 017 was already used by the receipt tables, so this is 026 (025 is already used by the live database: 025_slack_service_grants).
-- ROLLBACK: drop trigger product_group_similar_check on public.product_group;
--         alter table public.skus drop constraint skus_product_group_fk; drop index skus_product_group_id_idx;
--         alter table public.skus drop column product_group_id; drop table public.product_group;
--         drop function private.check_similar_group(); drop function private.jaro_winkler(text, text);
--         drop function private.group_key(text);

begin;

-- 1. Normalized key: lowercase, letters and digits only (so "Dish ware" = "Dishware"),
--    and a trailing "s" dropped when the word is longer than 3 characters ("Pet Foods" = "Pet Food").
create or replace function private.group_key(n text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when length(k) > 3 and right(k, 1) = 's' then left(k, -1) else k end
  from (select regexp_replace(lower(coalesce(n, '')), '[^[:alnum:]]', '', 'g') as k) as s;
$$;

-- 2. Jaro-Winkler similarity between two strings, 0 to 1 (1 = identical). Plain SQL/plpgsql, no extension.
create or replace function private.jaro_winkler(a text, b text)
returns double precision
language plpgsql
immutable
set search_path = ''
as $$
declare
  s1 text := a;
  s2 text := b;
  l1 int := length(a);
  l2 int := length(b);
  w int;
  m1 boolean[];
  m2 boolean[];
  matches int := 0;
  half_trans double precision := 0;
  trans int := 0;
  k int := 1;
  i int;
  j int;
  prefix int := 0;
  jaro double precision;
begin
  if l1 = 0 and l2 = 0 then return 1; end if;
  if l1 = 0 or l2 = 0 then return 0; end if;

  w := greatest(greatest(l1, l2) / 2 - 1, 0);
  m1 := array_fill(false, array[l1]);
  m2 := array_fill(false, array[l2]);

  for i in 1 .. l1 loop
    for j in greatest(1, i - w) .. least(l2, i + w) loop
      if not m2[j] and substr(s1, i, 1) = substr(s2, j, 1) then
        m1[i] := true;
        m2[j] := true;
        matches := matches + 1;
        exit;
      end if;
    end loop;
  end loop;

  if matches = 0 then return 0; end if;

  for i in 1 .. l1 loop
    if m1[i] then
      while not m2[k] loop
        k := k + 1;
      end loop;
      if substr(s1, i, 1) <> substr(s2, k, 1) then
        trans := trans + 1;
      end if;
      k := k + 1;
    end if;
  end loop;
  half_trans := trans / 2.0;

  jaro := (matches::double precision / l1
         + matches::double precision / l2
         + (matches - half_trans) / matches) / 3;

  -- Winkler boost: common prefix up to 4 characters, only when the Jaro score is already above 0.7.
  while prefix < 4 and prefix < least(l1, l2)
        and substr(s1, prefix + 1, 1) = substr(s2, prefix + 1, 1) loop
    prefix := prefix + 1;
  end loop;

  if jaro > 0.7 then
    return jaro + prefix * 0.1 * (1 - jaro);
  end if;
  return jaro;
end;
$$;

-- 3. The table. Names are unique by key, so "Pet Food" and "Pet Foods" cannot both exist.
create table if not exists public.product_group (
  product_group_id bigint generated always as identity primary key,
  name text not null check (length(btrim(name)) between 1 and 60),
  name_key text generated always as (private.group_key(name)) stored,
  created_at timestamptz not null default now(),
  constraint product_group_name_key_uq unique (name_key)
);

-- 4. Trigger: refuse a name that is 0.95 or more similar to a different existing group.
create or replace function private.check_similar_group()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  other record;
begin
  for other in
    select g.name
    from public.product_group as g
    where g.product_group_id is distinct from new.product_group_id
  loop
    if private.jaro_winkler(private.group_key(new.name), private.group_key(other.name)) >= 0.95 then
      raise exception 'A similar group already exists: "%"', other.name
        using errcode = '23505';
    end if;
  end loop;
  return new;
end;
$$;

drop trigger if exists product_group_similar_check on public.product_group;
create trigger product_group_similar_check
  before insert or update of name on public.product_group
  for each row execute function private.check_similar_group();

-- 5. Row Level Security: admin writes; admin, purchaser and site_staff read; nobody deletes.
alter table public.product_group enable row level security;

drop policy if exists product_group_read on public.product_group;
create policy product_group_read on public.product_group
  for select to authenticated
  using (
    (select private.has_role('admin'))
    or (select private.has_role('purchaser'))
    or (select private.has_role('site_staff'))
  );

drop policy if exists product_group_admin_insert on public.product_group;
create policy product_group_admin_insert on public.product_group
  for insert to authenticated
  with check ((select private.has_role('admin')));

drop policy if exists product_group_admin_update on public.product_group;
create policy product_group_admin_update on public.product_group
  for update to authenticated
  using ((select private.has_role('admin')))
  with check ((select private.has_role('admin')));

-- No delete policy is created, so delete is refused for everyone. Also removed at grant level.
revoke all on public.product_group from anon, authenticated;
grant select, insert, update on public.product_group to authenticated;

-- 6. Placeholder group, then give every existing SKU that group (only SKUs with no group yet).
insert into public.product_group (name)
select 'Unassigned'
where not exists (
  select 1 from public.product_group where name_key = private.group_key('Unassigned')
);

alter table public.skus add column if not exists product_group_id bigint;

update public.skus as s
set product_group_id = g.product_group_id
from public.product_group as g
where g.name_key = private.group_key('Unassigned')
  and s.product_group_id is null;

-- 7. Required from now on, one group per SKU, and indexed for the foreign key.
alter table public.skus alter column product_group_id set not null;

alter table public.skus drop constraint if exists skus_product_group_fk;
alter table public.skus
  add constraint skus_product_group_fk
  foreign key (product_group_id) references public.product_group (product_group_id);

create index if not exists skus_product_group_id_idx on public.skus (product_group_id);

commit;
