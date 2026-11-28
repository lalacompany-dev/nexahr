-- NexaHR starter schema: employee directory, leave management, and attendance.
-- Public-facing app access is protected by Supabase Auth + row-level security.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '',
  role text not null default 'employee' check (role in ('admin', 'hr', 'manager', 'employee')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index profiles_email_lower_idx on public.profiles (lower(email));

create table public.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text not null default '',
  color text not null default '#6d5efc',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.employees (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users (id) on delete set null,
  employee_code text unique,
  first_name text not null,
  last_name text not null default '',
  work_email text not null unique,
  job_title text not null default '',
  department_id uuid references public.departments (id) on delete set null,
  manager_id uuid references public.employees (id) on delete set null,
  employment_type text not null default 'full-time'
    check (employment_type in ('full-time', 'part-time', 'contract', 'intern')),
  status text not null default 'active'
    check (status in ('active', 'on-leave', 'terminated')),
  location text not null default '',
  phone text not null default '',
  start_date date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index employees_department_idx on public.employees (department_id);
create index employees_status_idx on public.employees (status);

create table public.leave_requests (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees (id) on delete cascade,
  category text not null check (category in ('vacation', 'sick', 'personal', 'parental', 'other')),
  start_date date not null,
  end_date date not null,
  days numeric(5, 1) not null check (days > 0),
  reason text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint leave_request_valid_dates check (end_date >= start_date)
);

create index leave_requests_status_created_idx on public.leave_requests (status, created_at desc);
create index leave_requests_employee_idx on public.leave_requests (employee_id, start_date desc);

create table public.attendance_entries (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees (id) on delete cascade,
  work_date date not null default (timezone('Europe/Tirane', now()))::date,
  check_in timestamptz not null default now(),
  check_out timestamptz,
  note text not null default '',
  created_at timestamptz not null default now(),
  constraint attendance_one_per_day unique (employee_id, work_date),
  constraint attendance_checkout_after_checkin check (check_out is null or check_out >= check_in)
);

create index attendance_work_date_idx on public.attendance_entries (work_date desc);
create index attendance_employee_idx on public.attendance_entries (employee_id, work_date desc);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null default '',
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workspace_settings (
  id boolean primary key default true check (id),
  company_name text not null default 'NexaHR',
  timezone text not null default 'Europe/Tirane',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.workspace_settings (id, company_name, timezone)
values (true, 'NexaHR', 'Europe/Tirane')
on conflict (id) do nothing;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at before update on public.profiles
for each row execute function public.set_updated_at();
create trigger departments_set_updated_at before update on public.departments
for each row execute function public.set_updated_at();
create trigger employees_set_updated_at before update on public.employees
for each row execute function public.set_updated_at();
create trigger leave_requests_set_updated_at before update on public.leave_requests
for each row execute function public.set_updated_at();
create trigger announcements_set_updated_at before update on public.announcements
for each row execute function public.set_updated_at();
create trigger workspace_settings_set_updated_at before update on public.workspace_settings
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_first text;
  v_last text;
  v_email text;
  v_employee_id uuid;
begin
  v_email := coalesce(nullif(lower(trim(new.email)), ''), new.id::text || '@nexahr.invalid');
  v_name := coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(v_email, '@', 1));
  v_first := coalesce(nullif(split_part(v_name, ' ', 1), ''), 'New');
  v_last := coalesce(nullif(trim(substr(v_name, length(v_first) + 1)), ''), 'User');

  insert into public.profiles (id, email, full_name, role)
  values (new.id, v_email, v_name, 'employee')
  on conflict (id) do update
  set email = excluded.email,
      full_name = case when excluded.full_name <> '' then excluded.full_name else public.profiles.full_name end;

  select e.id into v_employee_id
  from public.employees as e
  where lower(e.work_email) = v_email
  limit 1;

  if v_employee_id is not null then
    update public.employees
    set user_id = new.id,
        first_name = case when first_name = '' then v_first else first_name end,
        last_name = case when last_name = '' then v_last else last_name end
    where id = v_employee_id and (user_id is null or user_id = new.id);
  else
    insert into public.employees (
      user_id, employee_code, first_name, last_name, work_email, status, start_date
    ) values (
      new.id,
      'NX-' || upper(substr(replace(new.id::text, '-', ''), 1, 8)),
      v_first,
      v_last,
      v_email,
      'active',
      current_date
    )
    on conflict (user_id) do nothing;
  end if;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.has_hr_access()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('admin', 'hr')
  );
$$;

create or replace function public.is_nexa_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  );
$$;

create or replace function public.change_user_role(target_user_id uuid, target_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current_role text;
begin
  if not public.is_nexa_admin() then
    raise exception 'Only an administrator can change account roles' using errcode = '42501';
  end if;

  if target_role not in ('admin', 'hr', 'manager', 'employee') then
    raise exception 'Invalid role';
  end if;

  select role into v_current_role from public.profiles where id = target_user_id;
  if v_current_role is null then
    raise exception 'Profile not found';
  end if;

  if v_current_role = 'admin' and target_role <> 'admin'
     and (select count(*) from public.profiles where role = 'admin') <= 1 then
    raise exception 'The workspace must keep at least one administrator';
  end if;

  update public.profiles set role = target_role where id = target_user_id;
end;
$$;

create or replace function public.clock_in()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_employee_id uuid;
  v_entry_id uuid;
  v_work_date date := (timezone('Europe/Tirane', now()))::date;
begin
  select e.id into v_employee_id
  from public.employees e
  where e.user_id = auth.uid() and e.status = 'active'
  limit 1;

  if v_employee_id is null then
    raise exception 'No active employee profile is linked to this account';
  end if;

  insert into public.attendance_entries (employee_id, work_date, check_in)
  values (v_employee_id, v_work_date, now())
  on conflict (employee_id, work_date) do nothing
  returning id into v_entry_id;

  if v_entry_id is null then
    raise exception 'You have already clocked in today';
  end if;

  return jsonb_build_object('id', v_entry_id, 'work_date', v_work_date, 'check_in', now());
end;
$$;

create or replace function public.clock_out()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_employee_id uuid;
  v_entry public.attendance_entries;
  v_work_date date := (timezone('Europe/Tirane', now()))::date;
begin
  select e.id into v_employee_id
  from public.employees e
  where e.user_id = auth.uid() and e.status = 'active'
  limit 1;

  if v_employee_id is null then
    raise exception 'No active employee profile is linked to this account';
  end if;

  update public.attendance_entries
  set check_out = now()
  where employee_id = v_employee_id and work_date = v_work_date and check_out is null
  returning * into v_entry;

  if v_entry.id is null then
    raise exception 'No open attendance session for today';
  end if;

  return jsonb_build_object('id', v_entry.id, 'work_date', v_entry.work_date, 'check_in', v_entry.check_in, 'check_out', v_entry.check_out);
end;
$$;

revoke all on function public.has_hr_access() from public, anon;
revoke all on function public.is_nexa_admin() from public, anon;
revoke all on function public.change_user_role(uuid, text) from public, anon;
revoke all on function public.clock_in() from public, anon;
revoke all on function public.clock_out() from public, anon;
grant execute on function public.has_hr_access() to authenticated;
grant execute on function public.is_nexa_admin() to authenticated;
grant execute on function public.change_user_role(uuid, text) to authenticated;
grant execute on function public.clock_in() to authenticated;
grant execute on function public.clock_out() to authenticated;

alter table public.profiles enable row level security;
alter table public.departments enable row level security;
alter table public.employees enable row level security;
alter table public.leave_requests enable row level security;
alter table public.attendance_entries enable row level security;
alter table public.announcements enable row level security;
alter table public.workspace_settings enable row level security;

revoke all on public.profiles, public.departments, public.employees, public.leave_requests,
  public.attendance_entries, public.announcements, public.workspace_settings
from anon, authenticated;

grant select, update (full_name) on public.profiles to authenticated;
grant select, insert, update, delete on public.departments to authenticated;
grant select, insert, update, delete on public.employees to authenticated;
grant select, insert, update, delete on public.leave_requests to authenticated;
grant select on public.attendance_entries to authenticated;
grant select, insert, update, delete on public.announcements to authenticated;
grant select, update on public.workspace_settings to authenticated;

create policy profiles_select_self_or_hr on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.has_hr_access());
create policy profiles_update_self on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create policy departments_select_authenticated on public.departments
  for select to authenticated using (auth.uid() is not null);
create policy departments_insert_hr on public.departments
  for insert to authenticated with check (public.has_hr_access());
create policy departments_update_hr on public.departments
  for update to authenticated using (public.has_hr_access()) with check (public.has_hr_access());
create policy departments_delete_hr on public.departments
  for delete to authenticated using (public.has_hr_access());

create policy employees_select_self_or_hr on public.employees
  for select to authenticated
  using (user_id = auth.uid() or public.has_hr_access());
create policy employees_insert_hr on public.employees
  for insert to authenticated with check (public.has_hr_access());
create policy employees_update_hr on public.employees
  for update to authenticated using (public.has_hr_access()) with check (public.has_hr_access());
create policy employees_delete_hr on public.employees
  for delete to authenticated using (public.has_hr_access());

create policy leave_requests_select_owner_or_hr on public.leave_requests
  for select to authenticated
  using (
    public.has_hr_access()
    or exists (
      select 1 from public.employees e
      where e.id = employee_id and e.user_id = auth.uid()
    )
  );
create policy leave_requests_insert_owner on public.leave_requests
  for insert to authenticated
  with check (
    status = 'pending'
    and exists (
      select 1 from public.employees e
      where e.id = employee_id and e.user_id = auth.uid()
    )
  );
create policy leave_requests_update_owner_or_hr on public.leave_requests
  for update to authenticated
  using (
    public.has_hr_access()
    or (status = 'pending' and exists (
      select 1 from public.employees e
      where e.id = employee_id and e.user_id = auth.uid()
    ))
  )
  with check (
    public.has_hr_access()
    or (status = 'pending' and exists (
      select 1 from public.employees e
      where e.id = employee_id and e.user_id = auth.uid()
    ))
  );
create policy leave_requests_delete_hr on public.leave_requests
  for delete to authenticated using (public.has_hr_access());

create policy attendance_select_owner_or_hr on public.attendance_entries
  for select to authenticated
  using (
    public.has_hr_access()
    or exists (
      select 1 from public.employees e
      where e.id = employee_id and e.user_id = auth.uid()
    )
  );

create policy announcements_select_authenticated on public.announcements
  for select to authenticated using (auth.uid() is not null);
create policy announcements_insert_hr on public.announcements
  for insert to authenticated with check (public.has_hr_access() and created_by = auth.uid());
create policy announcements_update_hr on public.announcements
  for update to authenticated using (public.has_hr_access()) with check (public.has_hr_access());
create policy announcements_delete_hr on public.announcements
  for delete to authenticated using (public.has_hr_access());

create policy workspace_settings_select_authenticated on public.workspace_settings
  for select to authenticated using (auth.uid() is not null);
create policy workspace_settings_update_admin on public.workspace_settings
  for update to authenticated using (public.is_nexa_admin()) with check (public.is_nexa_admin());
