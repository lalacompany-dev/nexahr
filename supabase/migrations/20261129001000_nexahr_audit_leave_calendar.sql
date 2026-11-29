-- Additive policy, leave-calendar and audit layer for NexaHR.
-- Do NOT apply live until backup/PITR, restore point, RLS and role tests are verified.
-- Existing annual_leave_days values are preserved, but explicitly marked unconfirmed;
-- no historical/default value is treated as a configured entitlement.
-- Audit metadata stores actor/time/entity/changed field names only, never field values.
BEGIN;

-- The existing column has a legacy DEFAULT 18. Preserve all current values while
-- allowing new records to remain unconfigured until HR explicitly confirms them.
ALTER TABLE public.employees
  ALTER COLUMN annual_leave_days DROP DEFAULT,
  ALTER COLUMN annual_leave_days DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS annual_leave_entitlement_configured boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.nexahr_leave_entitlement_set_v1(
  p_employee_id uuid,
  p_days numeric
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_hr_access() THEN
    RAISE EXCEPTION 'Vetëm HR mund të konfirmojë entitlement-in vjetor të lejes.' USING ERRCODE = '42501';
  END IF;
  IF p_employee_id IS NULL
     OR (p_days IS NOT NULL AND (p_days < 0 OR p_days > 365 OR p_days <> pg_catalog.round(p_days, 2))) THEN
    RAISE EXCEPTION 'Entitlement-i duhet të jetë 0–365 ditë, me saktësi deri në 0,01.' USING ERRCODE = '22023';
  END IF;

  UPDATE public.employees
    SET annual_leave_days = CASE WHEN p_days IS NULL THEN annual_leave_days ELSE p_days END,
        annual_leave_entitlement_configured = (p_days IS NOT NULL)
    WHERE id = p_employee_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Kartela e punonjësit nuk u gjet.' USING ERRCODE = 'P0002';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.nexahr_leave_entitlement_set_v1(uuid, numeric) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.nexahr_leave_entitlement_set_v1(uuid, numeric) TO authenticated;

CREATE TABLE IF NOT EXISTS public.nexahr_company_holidays_v1 (
  holiday_date date PRIMARY KEY,
  name text NOT NULL CHECK (pg_catalog.length(pg_catalog.btrim(name)) BETWEEN 1 AND 120),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp()
);

ALTER TABLE public.nexahr_company_holidays_v1 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.nexahr_company_holidays_v1 FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.nexahr_company_holidays_v1 TO authenticated;
DROP POLICY IF EXISTS nexahr_company_holidays_read_v1 ON public.nexahr_company_holidays_v1;
CREATE POLICY nexahr_company_holidays_read_v1
  ON public.nexahr_company_holidays_v1
  FOR SELECT TO authenticated
  USING (true);

CREATE OR REPLACE FUNCTION public.nexahr_company_holiday_set_v1(
  p_holiday_date date,
  p_name text,
  p_delete boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_hr_access() THEN
    RAISE EXCEPTION 'Vetëm HR mund të ndryshojë kalendarin e kompanisë.' USING ERRCODE = '42501';
  END IF;
  IF p_delete IS NULL OR p_holiday_date IS NULL
     OR p_holiday_date < (current_date - 365)
     OR p_holiday_date > (current_date + 1095) THEN
    RAISE EXCEPTION 'Data e festës duhet të jetë brenda intervalit të lejuar.' USING ERRCODE = '22023';
  END IF;
  IF p_delete IS TRUE THEN
    DELETE FROM public.nexahr_company_holidays_v1 WHERE holiday_date = p_holiday_date;
    RETURN;
  END IF;
  IF p_name IS NULL OR pg_catalog.length(pg_catalog.btrim(p_name)) NOT BETWEEN 1 AND 120 THEN
    RAISE EXCEPTION 'Emërtimi i festës duhet të ketë 1–120 karaktere.' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.nexahr_company_holidays_v1(holiday_date, name, created_by, updated_by)
  VALUES (p_holiday_date, pg_catalog.btrim(p_name), auth.uid(), auth.uid())
  ON CONFLICT (holiday_date) DO UPDATE SET
    name = EXCLUDED.name,
    updated_by = auth.uid(),
    updated_at = pg_catalog.clock_timestamp();
END;
$$;
REVOKE ALL ON FUNCTION public.nexahr_company_holiday_set_v1(date, text, boolean) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.nexahr_company_holiday_set_v1(date, text, boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.nexahr_workday_count_v1(p_start date, p_end date)
RETURNS integer
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF p_start IS NULL OR p_end IS NULL OR p_end < p_start OR p_end - p_start > 365 THEN
    RETURN 0;
  END IF;
  RETURN (
    SELECT pg_catalog.count(*)::integer
    FROM pg_catalog.generate_series(p_start, p_end, interval '1 day') AS d(day)
    WHERE EXTRACT(ISODOW FROM d.day) BETWEEN 1 AND 5
      AND NOT EXISTS (
        SELECT 1
        FROM public.nexahr_company_holidays_v1 h
        WHERE h.holiday_date = d.day::date
      )
  );
END;
$$;
REVOKE ALL ON FUNCTION public.nexahr_workday_count_v1(date, date) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.nexahr_workday_count_v1(date, date) TO authenticated;

CREATE OR REPLACE FUNCTION public.nexahr_leave_workdays_guard_v1()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE v_count integer;
BEGIN
  IF NEW.start_date IS NULL OR NEW.end_date IS NULL OR NEW.end_date < NEW.start_date
     OR NEW.end_date - NEW.start_date > 365 THEN
    RAISE EXCEPTION 'Periudha e lejes është e pavlefshme ose kalon 366 ditë kalendarike.' USING ERRCODE = '22023';
  END IF;
  v_count := public.nexahr_workday_count_v1(NEW.start_date, NEW.end_date);
  IF v_count <= 0 THEN
    RAISE EXCEPTION 'Periudha nuk përmban ditë pune pas festave të regjistruara.' USING ERRCODE = '22023';
  END IF;
  NEW.days := v_count;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.nexahr_leave_workdays_guard_v1() FROM PUBLIC, anon, authenticated, service_role;
DROP TRIGGER IF EXISTS nexahr_leave_workdays_guard_v1 ON public.leave_requests;
CREATE TRIGGER nexahr_leave_workdays_guard_v1
  BEFORE INSERT OR UPDATE OF start_date, end_date, days ON public.leave_requests
  FOR EACH ROW EXECUTE FUNCTION public.nexahr_leave_workdays_guard_v1();

CREATE TABLE IF NOT EXISTS public.nexahr_audit_events_v1 (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  occurred_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp(),
  actor_id uuid,
  action text NOT NULL CHECK (action IN ('insert', 'update', 'delete')),
  entity text NOT NULL,
  entity_id text NOT NULL,
  changed_fields text[] NOT NULL DEFAULT ARRAY[]::text[],
  scope text
);
CREATE INDEX IF NOT EXISTS nexahr_audit_events_time_v1 ON public.nexahr_audit_events_v1(occurred_at DESC);
CREATE INDEX IF NOT EXISTS nexahr_audit_events_entity_v1 ON public.nexahr_audit_events_v1(entity, entity_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS nexahr_audit_events_actor_v1 ON public.nexahr_audit_events_v1(actor_id, occurred_at DESC);
ALTER TABLE public.nexahr_audit_events_v1 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.nexahr_audit_events_v1 FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.nexahr_audit_events_v1 TO authenticated;
DROP POLICY IF EXISTS nexahr_audit_events_read_hr_v1 ON public.nexahr_audit_events_v1;
CREATE POLICY nexahr_audit_events_read_hr_v1
  ON public.nexahr_audit_events_v1
  FOR SELECT TO authenticated
  USING (public.has_hr_access());

CREATE OR REPLACE FUNCTION public.nexahr_audit_immutable_v1()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'Regjistri i auditimit është vetëm për shtim.' USING ERRCODE = '42501';
END;
$$;
REVOKE ALL ON FUNCTION public.nexahr_audit_immutable_v1() FROM PUBLIC, anon, authenticated, service_role;
DROP TRIGGER IF EXISTS nexahr_audit_no_update_v1 ON public.nexahr_audit_events_v1;
CREATE TRIGGER nexahr_audit_no_update_v1
  BEFORE UPDATE OR DELETE ON public.nexahr_audit_events_v1
  FOR EACH ROW EXECUTE FUNCTION public.nexahr_audit_immutable_v1();

CREATE OR REPLACE FUNCTION public.nexahr_audit_capture_v1()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_old jsonb := '{}'::jsonb;
  v_new jsonb := '{}'::jsonb;
  v_payload_old jsonb := '{}'::jsonb;
  v_payload_new jsonb := '{}'::jsonb;
  v_entity_id text;
  v_scope text;
  v_actor uuid;
  v_nested_scope text;
  v_fields text[] := ARRAY[]::text[];
  v_nested_fields text[] := ARRAY[]::text[];
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN v_old := pg_catalog.to_jsonb(OLD); END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') THEN v_new := pg_catalog.to_jsonb(NEW); END IF;
  v_entity_id := COALESCE(v_new ->> 'id', v_old ->> 'id', v_new ->> 'scope', v_old ->> 'scope', 'unknown');
  v_actor := auth.uid();

  IF TG_TABLE_NAME = 'nexahr_workspace_state_v1' THEN
    v_scope := COALESCE(v_new ->> 'scope', v_old ->> 'scope');
    IF v_actor IS NULL THEN
      v_actor := COALESCE(NULLIF(v_new ->> 'updated_by', '')::uuid, NULLIF(v_old ->> 'updated_by', '')::uuid);
    END IF;
    IF jsonb_typeof(v_new -> 'payload') = 'object' THEN v_payload_new := v_new -> 'payload'; END IF;
    IF jsonb_typeof(v_old -> 'payload') = 'object' THEN v_payload_old := v_old -> 'payload'; END IF;

    SELECT COALESCE(pg_catalog.array_agg(k.key ORDER BY k.key), ARRAY[]::text[])
      INTO v_fields
      FROM (
        SELECT key FROM pg_catalog.jsonb_object_keys(v_payload_old) AS old_keys(key)
        UNION
        SELECT key FROM pg_catalog.jsonb_object_keys(v_payload_new) AS new_keys(key)
      ) AS k
      WHERE k.key <> 'schema'
        AND (v_payload_old -> k.key) IS DISTINCT FROM (v_payload_new -> k.key);

    FOREACH v_nested_scope IN ARRAY ARRAY['extra', 'work']::text[] LOOP
      IF v_nested_scope = 'extra' THEN
        SELECT COALESCE(pg_catalog.array_agg('extra.' || k.key ORDER BY k.key), ARRAY[]::text[])
          INTO v_nested_fields
          FROM (
            SELECT key FROM pg_catalog.jsonb_object_keys(CASE WHEN jsonb_typeof(v_payload_old -> 'extra') = 'object' THEN v_payload_old -> 'extra' ELSE '{}'::jsonb END) AS old_keys(key)
            UNION
            SELECT key FROM pg_catalog.jsonb_object_keys(CASE WHEN jsonb_typeof(v_payload_new -> 'extra') = 'object' THEN v_payload_new -> 'extra' ELSE '{}'::jsonb END) AS new_keys(key)
          ) AS k
          WHERE ((v_payload_old -> 'extra') -> k.key) IS DISTINCT FROM ((v_payload_new -> 'extra') -> k.key);
      ELSE
        SELECT COALESCE(pg_catalog.array_agg('work.' || k.key ORDER BY k.key), ARRAY[]::text[])
          INTO v_nested_fields
          FROM (
            SELECT key FROM pg_catalog.jsonb_object_keys(CASE WHEN jsonb_typeof(v_payload_old -> 'work') = 'object' THEN v_payload_old -> 'work' ELSE '{}'::jsonb END) AS old_keys(key)
            UNION
            SELECT key FROM pg_catalog.jsonb_object_keys(CASE WHEN jsonb_typeof(v_payload_new -> 'work') = 'object' THEN v_payload_new -> 'work' ELSE '{}'::jsonb END) AS new_keys(key)
          ) AS k
          WHERE ((v_payload_old -> 'work') -> k.key) IS DISTINCT FROM ((v_payload_new -> 'work') -> k.key);
      END IF;
      v_fields := v_fields || v_nested_fields;
      v_nested_fields := ARRAY[]::text[];
    END LOOP;
  ELSE
    IF TG_OP = 'UPDATE' THEN
      SELECT COALESCE(pg_catalog.array_agg(k.key ORDER BY k.key), ARRAY[]::text[])
        INTO v_fields
        FROM pg_catalog.jsonb_object_keys(v_new) AS k(key)
        WHERE (v_new -> k.key) IS DISTINCT FROM (v_old -> k.key)
          AND k.key NOT IN (
            'id','created_at','updated_at','created_by','updated_by','actor_id','revision',
            'payload','reason','notes','source_ref','storage_path','resume_path','file_name','resume_name',
            'email','work_email','candidate_email','phone','candidate_phone','first_name','last_name','candidate_name','full_name',
            'address','location','birth_date','national_id','tax_id','bank_account','gross_amount','deductions_amount','net_amount','salary','salary_amount'
          );
    ELSIF TG_OP = 'INSERT' THEN
      SELECT COALESCE(pg_catalog.array_agg(k.key ORDER BY k.key), ARRAY[]::text[])
        INTO v_fields
        FROM pg_catalog.jsonb_object_keys(v_new) AS k(key)
        WHERE k.key NOT IN (
          'id','created_at','updated_at','created_by','updated_by','actor_id','revision',
          'payload','reason','notes','source_ref','storage_path','resume_path','file_name','resume_name',
          'email','work_email','candidate_email','phone','candidate_phone','first_name','last_name','candidate_name','full_name',
          'address','location','birth_date','national_id','tax_id','bank_account','gross_amount','deductions_amount','net_amount','salary','salary_amount'
        );
    ELSE
      SELECT COALESCE(pg_catalog.array_agg(k.key ORDER BY k.key), ARRAY[]::text[])
        INTO v_fields
        FROM pg_catalog.jsonb_object_keys(v_old) AS k(key)
        WHERE k.key NOT IN (
          'id','created_at','updated_at','created_by','updated_by','actor_id','revision',
          'payload','reason','notes','source_ref','storage_path','resume_path','file_name','resume_name',
          'email','work_email','candidate_email','phone','candidate_phone','first_name','last_name','candidate_name','full_name',
          'address','location','birth_date','national_id','tax_id','bank_account','gross_amount','deductions_amount','net_amount','salary','salary_amount'
        );
    END IF;
  END IF;

  INSERT INTO public.nexahr_audit_events_v1(actor_id, action, entity, entity_id, changed_fields, scope)
  VALUES (v_actor, pg_catalog.lower(TG_OP), TG_TABLE_NAME, v_entity_id, v_fields, v_scope);
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.nexahr_audit_capture_v1() FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS nexahr_audit_profiles_v1 ON public.profiles;
CREATE TRIGGER nexahr_audit_profiles_v1 AFTER INSERT OR UPDATE OR DELETE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.nexahr_audit_capture_v1();
DROP TRIGGER IF EXISTS nexahr_audit_employees_v1 ON public.employees;
CREATE TRIGGER nexahr_audit_employees_v1 AFTER INSERT OR UPDATE OR DELETE ON public.employees FOR EACH ROW EXECUTE FUNCTION public.nexahr_audit_capture_v1();
DROP TRIGGER IF EXISTS nexahr_audit_leaves_v1 ON public.leave_requests;
CREATE TRIGGER nexahr_audit_leaves_v1 AFTER INSERT OR UPDATE OR DELETE ON public.leave_requests FOR EACH ROW EXECUTE FUNCTION public.nexahr_audit_capture_v1();
DROP TRIGGER IF EXISTS nexahr_audit_documents_v1 ON public.employee_documents;
CREATE TRIGGER nexahr_audit_documents_v1 AFTER INSERT OR UPDATE OR DELETE ON public.employee_documents FOR EACH ROW EXECUTE FUNCTION public.nexahr_audit_capture_v1();
DROP TRIGGER IF EXISTS nexahr_audit_payslips_v1 ON public.payslips;
CREATE TRIGGER nexahr_audit_payslips_v1 AFTER INSERT OR UPDATE OR DELETE ON public.payslips FOR EACH ROW EXECUTE FUNCTION public.nexahr_audit_capture_v1();
DROP TRIGGER IF EXISTS nexahr_audit_attendance_v1 ON public.attendance_entries;
CREATE TRIGGER nexahr_audit_attendance_v1 AFTER INSERT OR UPDATE OR DELETE ON public.attendance_entries FOR EACH ROW EXECUTE FUNCTION public.nexahr_audit_capture_v1();
DROP TRIGGER IF EXISTS nexahr_audit_applications_v1 ON public.job_applications;
CREATE TRIGGER nexahr_audit_applications_v1 AFTER INSERT OR UPDATE OR DELETE ON public.job_applications FOR EACH ROW EXECUTE FUNCTION public.nexahr_audit_capture_v1();
DROP TRIGGER IF EXISTS nexahr_audit_openings_v1 ON public.job_openings;
CREATE TRIGGER nexahr_audit_openings_v1 AFTER INSERT OR UPDATE OR DELETE ON public.job_openings FOR EACH ROW EXECUTE FUNCTION public.nexahr_audit_capture_v1();
DROP TRIGGER IF EXISTS nexahr_audit_departments_v1 ON public.departments;
CREATE TRIGGER nexahr_audit_departments_v1 AFTER INSERT OR UPDATE OR DELETE ON public.departments FOR EACH ROW EXECUTE FUNCTION public.nexahr_audit_capture_v1();
DROP TRIGGER IF EXISTS nexahr_audit_workspace_v1 ON public.nexahr_workspace_state_v1;
CREATE TRIGGER nexahr_audit_workspace_v1 AFTER INSERT OR UPDATE OR DELETE ON public.nexahr_workspace_state_v1 FOR EACH ROW EXECUTE FUNCTION public.nexahr_audit_capture_v1();
DROP TRIGGER IF EXISTS nexahr_audit_holidays_v1 ON public.nexahr_company_holidays_v1;
CREATE TRIGGER nexahr_audit_holidays_v1 AFTER INSERT OR UPDATE OR DELETE ON public.nexahr_company_holidays_v1 FOR EACH ROW EXECUTE FUNCTION public.nexahr_audit_capture_v1();

COMMIT;
