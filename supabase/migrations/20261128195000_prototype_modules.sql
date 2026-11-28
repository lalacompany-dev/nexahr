-- Data model for the prototype's leave balance, payroll, and recruiting screens.
alter table public.employees
  add column annual_leave_days numeric(5, 1) not null default 18
  check (annual_leave_days >= 0 and annual_leave_days <= 365);

create table public.payslips (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees (id) on delete cascade,
  period_month integer not null check (period_month between 1 and 12),
  period_year integer not null check (period_year between 2000 and 2200),
  gross_amount numeric(12, 2) not null check (gross_amount >= 0),
  deductions_amount numeric(12, 2) not null default 0 check (deductions_amount >= 0),
  net_amount numeric(12, 2) generated always as (gross_amount - deductions_amount) stored,
  currency text not null default 'ALL',
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint payslip_deductions_lte_gross check (deductions_amount <= gross_amount),
  constraint payslip_one_per_period unique (employee_id, period_year, period_month)
);

create index payslips_employee_period_idx on public.payslips (employee_id, period_year desc, period_month desc);
alter table public.payslips enable row level security;
revoke all on public.payslips from anon, authenticated;
grant select, insert, update, delete on public.payslips to authenticated;
create policy payslips_select_owner_or_hr on public.payslips
  for select to authenticated
  using (
    public.has_hr_access()
    or exists (
      select 1 from public.employees e
      where e.id = employee_id and e.user_id = auth.uid()
    )
  );
create policy payslips_insert_hr on public.payslips
  for insert to authenticated
  with check (public.has_hr_access() and (created_by is null or created_by = auth.uid()));
create policy payslips_update_hr on public.payslips
  for update to authenticated
  using (public.has_hr_access())
  with check (public.has_hr_access());
create policy payslips_delete_hr on public.payslips
  for delete to authenticated
  using (public.has_hr_access());

create table public.job_openings (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  department_id uuid references public.departments (id) on delete set null,
  location text not null default '',
  employment_type text not null default 'full-time'
    check (employment_type in ('full-time', 'part-time', 'contract', 'intern')),
  description text not null default '',
  status text not null default 'open' check (status in ('open', 'closed', 'filled')),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index job_openings_status_created_idx on public.job_openings (status, created_at desc);
create trigger job_openings_set_updated_at before update on public.job_openings
  for each row execute function public.set_updated_at();
alter table public.job_openings enable row level security;
revoke all on public.job_openings from anon, authenticated;
grant select, insert, update, delete on public.job_openings to authenticated;
create policy job_openings_select_authenticated on public.job_openings
  for select to authenticated
  using (status = 'open' or public.has_hr_access());
create policy job_openings_insert_hr on public.job_openings
  for insert to authenticated
  with check (public.has_hr_access() and (created_by is null or created_by = auth.uid()));
create policy job_openings_update_hr on public.job_openings
  for update to authenticated
  using (public.has_hr_access())
  with check (public.has_hr_access());
create policy job_openings_delete_hr on public.job_openings
  for delete to authenticated
  using (public.has_hr_access());

create table public.job_applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.job_openings (id) on delete cascade,
  candidate_name text not null,
  candidate_email text not null,
  candidate_phone text not null default '',
  notes text not null default '',
  status text not null default 'new'
    check (status in ('new', 'review', 'interview', 'hired', 'rejected')),
  applied_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index job_applications_job_status_idx on public.job_applications (job_id, status, applied_at desc);
create trigger job_applications_set_updated_at before update on public.job_applications
  for each row execute function public.set_updated_at();
alter table public.job_applications enable row level security;
revoke all on public.job_applications from anon, authenticated;
grant select, insert, update, delete on public.job_applications to authenticated;
create policy job_applications_select_hr on public.job_applications
  for select to authenticated using (public.has_hr_access());
create policy job_applications_insert_hr on public.job_applications
  for insert to authenticated with check (public.has_hr_access());
create policy job_applications_update_hr on public.job_applications
  for update to authenticated using (public.has_hr_access()) with check (public.has_hr_access());
create policy job_applications_delete_hr on public.job_applications
  for delete to authenticated using (public.has_hr_access());
