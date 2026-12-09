-- Free-tier website administration foundation.
-- One approved administrator identity; no public account registration.
-- All tables are private to the single owner email through RLS.
create extension if not exists pgcrypto;

create or replace function public.enforce_website_admin_identity()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
begin
  if lower(coalesce(new.email, '')) <> 'saeed.m92x@gmail.com' then
    raise exception 'Website administration registration is restricted.'
      using errcode = '42501';
  end if;

  new.raw_app_meta_data :=
    coalesce(new.raw_app_meta_data, '{}'::jsonb)
    || jsonb_build_object('roles', jsonb_build_array('owner'));

  return new;
end;
$$;

revoke all on function public.enforce_website_admin_identity() from public, anon, authenticated;

drop trigger if exists enforce_website_admin_identity on auth.users;
create trigger enforce_website_admin_identity
before insert on auth.users
for each row execute function public.enforce_website_admin_identity();

create table if not exists public.admin_cms_pages (
  id uuid primary key default gen_random_uuid(),
  locale text not null check (locale in ('fa','en','ar','ru','de','zh','fr','es')),
  slug text not null,
  title text not null,
  body text not null default '',
  status text not null default 'draft' check (status in ('draft','published','archived')),
  seo_title text,
  seo_description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(locale, slug)
);

create table if not exists public.crm_leads (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text,
  phone text,
  organization text,
  source text not null default 'website',
  status text not null default 'new' check (status in ('new','contacted','qualified','proposal','won','lost')),
  notes text not null default '',
  next_follow_up date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.crm_contacts (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text,
  phone text,
  organization text,
  position text,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.crm_activities (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references public.crm_leads(id) on delete set null,
  contact_id uuid references public.crm_contacts(id) on delete set null,
  activity_type text not null check (activity_type in ('call','email','meeting','note','task')),
  subject text not null,
  details text not null default '',
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.erp_projects (
  id uuid primary key default gen_random_uuid(),
  code text unique,
  name text not null,
  domain text not null default 'General',
  status text not null default 'planned' check (status in ('planned','active','on_hold','completed','cancelled')),
  description text not null default '',
  start_date date,
  target_date date,
  budget numeric(18,2),
  currency text not null default 'IRR',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.erp_tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.erp_projects(id) on delete set null,
  title text not null,
  description text not null default '',
  status text not null default 'todo' check (status in ('todo','in_progress','blocked','done','cancelled')),
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  due_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.erp_expenses (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.erp_projects(id) on delete set null,
  description text not null,
  amount numeric(18,2) not null check (amount >= 0),
  currency text not null default 'IRR',
  expense_date date not null default current_date,
  status text not null default 'submitted' check (status in ('submitted','approved','rejected','paid')),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.set_admin_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.set_admin_updated_at() from public, anon, authenticated;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'admin_cms_pages','crm_leads','crm_contacts','erp_projects','erp_tasks','erp_expenses'
  ] loop
    execute format('drop trigger if exists set_updated_at on public.%I', table_name);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_admin_updated_at()', table_name);
  end loop;
end;
$$;

create index if not exists crm_leads_status_created_idx on public.crm_leads(status, created_at desc);
create index if not exists crm_contacts_name_idx on public.crm_contacts(full_name);
create index if not exists crm_activities_occurred_idx on public.crm_activities(occurred_at desc);
create index if not exists erp_tasks_project_status_idx on public.erp_tasks(project_id, status);
create index if not exists erp_expenses_date_status_idx on public.erp_expenses(expense_date desc, status);
create index if not exists admin_cms_pages_status_locale_idx on public.admin_cms_pages(status, locale);

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'admin_cms_pages','crm_leads','crm_contacts','crm_activities','erp_projects','erp_tasks','erp_expenses'
  ] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('alter table public.%I force row level security', table_name);
    execute format('revoke all on table public.%I from anon', table_name);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', table_name);
    execute format(
      'drop policy if exists owner_full_access on public.%I',
      table_name
    );
    execute format(
      'create policy owner_full_access on public.%I for all to authenticated using (lower(coalesce(auth.jwt() ->> ''email'', '''')) = ''saeed.m92x@gmail.com'' and (auth.jwt() -> ''app_metadata'' -> ''roles'') ? ''owner'') with check (lower(coalesce(auth.jwt() ->> ''email'', '''')) = ''saeed.m92x@gmail.com'' and (auth.jwt() -> ''app_metadata'' -> ''roles'') ? ''owner'')',
      table_name
    );
  end loop;
end;
$$;

comment on table public.admin_cms_pages is 'Private website CMS content. Access restricted by RLS to the provisioned owner.';
comment on table public.crm_leads is 'Private CRM leads. Access restricted by RLS to the provisioned owner.';
comment on table public.crm_contacts is 'Private CRM contacts. Access restricted by RLS to the provisioned owner.';
comment on table public.crm_activities is 'Private CRM activity history. Access restricted by RLS to the provisioned owner.';
comment on table public.erp_projects is 'Private ERP project register. Access restricted by RLS to the provisioned owner.';
comment on table public.erp_tasks is 'Private ERP task register. Access restricted by RLS to the provisioned owner.';
comment on table public.erp_expenses is 'Private ERP management expense register. Not statutory accounting.';
