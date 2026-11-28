-- Private document storage and records that power the NexaHR prototype views.
create table public.employee_documents (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees (id) on delete cascade,
  title text not null,
  category text not null default 'other'
    check (category in ('contract', 'certificate', 'identity', 'other', 'cv', 'payslip')),
  file_name text not null,
  storage_path text not null unique,
  expiry_date date,
  uploaded_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index employee_documents_employee_created_idx
  on public.employee_documents (employee_id, created_at desc);
alter table public.employee_documents enable row level security;
revoke all on public.employee_documents from anon, authenticated;
grant select, insert, update, delete on public.employee_documents to authenticated;
create policy employee_documents_select_owner_or_hr on public.employee_documents
  for select to authenticated
  using (
    public.has_hr_access()
    or exists (
      select 1 from public.employees e
      where e.id = employee_id and e.user_id = auth.uid()
    )
  );
create policy employee_documents_insert_hr on public.employee_documents
  for insert to authenticated
  with check (public.has_hr_access() and (uploaded_by is null or uploaded_by = auth.uid()));
create policy employee_documents_update_hr on public.employee_documents
  for update to authenticated
  using (public.has_hr_access())
  with check (public.has_hr_access());
create policy employee_documents_delete_hr on public.employee_documents
  for delete to authenticated
  using (public.has_hr_access());

alter table public.job_applications
  add column resume_path text,
  add column resume_name text,
  add column hired_employee_id uuid references public.employees (id) on delete set null;

-- The bucket is private; only HR can upload/manage files. Employees can read only
-- files attached to their own employee record. Candidate CVs remain HR-only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('nexahr-hr-files', 'nexahr-hr-files', false, 5242880, array['application/pdf']::text[])
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy nexahr_files_select_owner_or_hr on storage.objects
  for select to authenticated
  using (
    bucket_id = 'nexahr-hr-files'
    and (
      public.has_hr_access()
      or exists (
        select 1
        from public.employee_documents d
        join public.employees e on e.id = d.employee_id
        where d.storage_path = name and e.user_id = auth.uid()
      )
    )
  );
create policy nexahr_files_insert_hr on storage.objects
  for insert to authenticated
  with check (bucket_id = 'nexahr-hr-files' and public.has_hr_access());
create policy nexahr_files_update_hr on storage.objects
  for update to authenticated
  using (bucket_id = 'nexahr-hr-files' and public.has_hr_access())
  with check (bucket_id = 'nexahr-hr-files' and public.has_hr_access());
create policy nexahr_files_delete_hr on storage.objects
  for delete to authenticated
  using (bucket_id = 'nexahr-hr-files' and public.has_hr_access());
