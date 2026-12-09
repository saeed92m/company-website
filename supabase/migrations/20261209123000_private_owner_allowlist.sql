-- Keep the administrator email in a private database schema, not in the public UI or source code.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.website_admin_allowlist (
  email text primary key check (email = lower(btrim(email))),
  role text not null default 'owner' check (role = 'owner'),
  created_at timestamptz not null default now()
);
revoke all on table private.website_admin_allowlist from public, anon, authenticated;

create or replace function private.is_current_website_owner()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, private
as $$
  select exists (
    select 1
    from private.website_admin_allowlist a
    where a.email = lower(coalesce(auth.jwt() ->> 'email', ''))
      and a.role = 'owner'
  )
  and ((auth.jwt() -> 'app_metadata' -> 'roles') ? 'owner');
$$;
revoke all on function private.is_current_website_owner() from public, anon;
grant execute on function private.is_current_website_owner() to authenticated;

create or replace function public.enforce_website_admin_identity()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, private
as $$
declare
  allowed_role text;
begin
  select a.role into allowed_role
  from private.website_admin_allowlist a
  where a.email = lower(coalesce(new.email, ''));

  if allowed_role is distinct from 'owner' then
    raise exception 'Website administration registration is restricted.'
      using errcode = '42501';
  end if;

  new.raw_app_meta_data :=
    coalesce(new.raw_app_meta_data, '{}'::jsonb)
    || jsonb_build_object('roles', jsonb_build_array(allowed_role));
  return new;
end;
$$;
revoke all on function public.enforce_website_admin_identity() from public, anon, authenticated;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'admin_cms_pages','crm_leads','crm_contacts','crm_activities','erp_projects','erp_tasks','erp_expenses'
  ] loop
    execute format('drop policy if exists owner_full_access on public.%I', table_name);
    execute format(
      'create policy owner_full_access on public.%I for all to authenticated using (private.is_current_website_owner()) with check (private.is_current_website_owner())',
      table_name
    );
  end loop;
end;
$$;

comment on schema private is 'Private application authorization data. Not exposed through the Supabase Data API.';
comment on table private.website_admin_allowlist is 'Approved website administrator identities. Never expose through public API schemas.';
