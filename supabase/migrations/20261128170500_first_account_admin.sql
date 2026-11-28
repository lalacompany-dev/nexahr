-- Bootstrap the workspace safely: only the first registered account becomes admin.
-- The advisory lock prevents two simultaneous sign-ups from both receiving admin.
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
  v_role text := 'employee';
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('nexahr:first-admin-bootstrap'));

  if not exists (select 1 from public.profiles where role = 'admin') then
    v_role := 'admin';
  end if;

  v_email := coalesce(nullif(lower(trim(new.email)), ''), new.id::text || '@nexahr.invalid');
  v_name := coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(v_email, '@', 1));
  v_first := coalesce(nullif(split_part(v_name, ' ', 1), ''), 'New');
  v_last := coalesce(nullif(trim(substr(v_name, length(v_first) + 1)), ''), 'User');

  insert into public.profiles (id, email, full_name, role)
  values (new.id, v_email, v_name, v_role)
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
