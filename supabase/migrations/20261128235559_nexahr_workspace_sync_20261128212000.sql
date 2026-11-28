-- Additive shared-state and role-management layer for the imported NexaHR modules.
-- No existing tables, users, or storage objects are deleted or reset.
-- Applied to live project Nexa as version 20261128235559 after explicit user authorization.
-- Backup/PITR was not independently verified; verify it before applying to another target.
BEGIN;

-- Reuse the live `vacation` value for annual leave and add an explicit `unpaid` category; never conflate them.
-- Existing rows remain valid; no requests are deleted or rewritten.
ALTER TABLE public.leave_requests
  DROP CONSTRAINT IF EXISTS leave_requests_category_check;
UPDATE public.leave_requests
  SET category = 'vacation'
  WHERE category = 'annual';
ALTER TABLE public.leave_requests
  ADD CONSTRAINT leave_requests_category_check
  CHECK (category = ANY (ARRAY[
    'vacation'::text, 'personal'::text, 'unpaid'::text,
    'sick'::text, 'parental'::text, 'other'::text
  ]));

CREATE TABLE IF NOT EXISTS public.nexahr_workspace_state_v1 (
  scope text PRIMARY KEY CHECK (scope ~ '^[a-z][a-z0-9_-]{0,63}$'),
  payload jsonb NOT NULL CHECK (pg_catalog.octet_length(payload::text) <= 5242880),
  revision bigint NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

ALTER TABLE public.nexahr_workspace_state_v1 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.nexahr_workspace_state_v1 FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.nexahr_workspace_state_v1 TO authenticated;

CREATE OR REPLACE FUNCTION public.nexahr_workspace_can_read_v1()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT public.has_hr_access();
$$;

REVOKE ALL ON FUNCTION public.nexahr_workspace_can_read_v1() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.nexahr_workspace_can_read_v1() TO authenticated;

DROP POLICY IF EXISTS nexahr_workspace_members_read_v1 ON public.nexahr_workspace_state_v1;
CREATE POLICY nexahr_workspace_members_read_v1
  ON public.nexahr_workspace_state_v1
  FOR SELECT TO authenticated
  USING (public.nexahr_workspace_can_read_v1());

CREATE OR REPLACE FUNCTION public.nexahr_workspace_load_v1()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE v_user uuid := auth.uid();
BEGIN
  IF v_user IS NULL OR NOT public.has_hr_access() THEN
    RAISE EXCEPTION 'Nuk keni qasje në hapësirën e punës.' USING ERRCODE = '42501';
  END IF;

  RETURN jsonb_build_object(
    'payloads', COALESCE((
      SELECT jsonb_object_agg(scope, payload ORDER BY scope)
      FROM public.nexahr_workspace_state_v1
    ), '{}'::jsonb),
    'versions', COALESCE((
      SELECT jsonb_object_agg(scope, revision ORDER BY scope)
      FROM public.nexahr_workspace_state_v1
    ), '{}'::jsonb)
  );
END;
$$;

-- An HR user can mirror the workspace leave ledger to the existing relational table.
-- Employee self-service continues using the table's existing owner policies.
CREATE OR REPLACE FUNCTION public.nexahr_workspace_sync_leaves_v1(p_rows jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_row jsonb;
  v_id uuid;
  v_employee uuid;
  v_category text;
  v_status text;
  v_start date;
  v_end date;
  v_days numeric;
  v_reason text;
  v_reviewed_at timestamptz;
  v_existing_status text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_hr_access() THEN
    RAISE EXCEPTION 'Nuk keni të drejtë të ndryshoni regjistrin e lejeve.' USING ERRCODE = '42501';
  END IF;
  IF p_rows IS NULL OR jsonb_typeof(p_rows) <> 'array'
     OR pg_catalog.octet_length(p_rows::text) > 5242880
     OR jsonb_array_length(p_rows) > 5000 THEN
    RAISE EXCEPTION 'Regjistri i lejeve është i pavlefshëm ose tepër i madh.' USING ERRCODE = '22023';
  END IF;

  FOR v_row IN SELECT value FROM jsonb_array_elements(p_rows)
  LOOP
    v_id := NULLIF(v_row ->> 'id', '')::uuid;
    v_employee := NULLIF(v_row ->> 'employee_id', '')::uuid;
    v_start := NULLIF(v_row ->> 'start_date', '')::date;
    v_end := NULLIF(v_row ->> 'end_date', '')::date;
    v_days := NULLIF(v_row ->> 'days', '')::numeric;
    v_reason := pg_catalog.left(COALESCE(v_row ->> 'reason', ''), 2000);
    v_status := v_row ->> 'status';

    v_category := CASE v_row ->> 'category'
      WHEN 'Leje vjetore' THEN 'vacation'
      WHEN 'annual' THEN 'vacation'
      WHEN 'vacation' THEN 'vacation'
      WHEN 'Leje personale' THEN 'personal'
      WHEN 'Leje pa pagesë' THEN 'unpaid'
      WHEN 'Leje mjekësore' THEN 'sick'
      ELSE pg_catalog.left(COALESCE(v_row ->> 'category', ''), 80)
    END;
    v_status := CASE v_status
      WHEN 'Në pritje' THEN 'pending'
      WHEN 'Miratuar' THEN 'approved'
      WHEN 'Refuzuar' THEN 'rejected'
      ELSE v_status
    END;

    IF v_id IS NULL OR v_employee IS NULL OR v_start IS NULL OR v_end IS NULL
       OR v_start > v_end OR v_days IS NULL OR v_days <= 0 OR v_days > 366
       OR v_days <> pg_catalog.trunc(v_days)
       OR v_category NOT IN ('vacation', 'personal', 'unpaid', 'sick', 'parental', 'other')
       OR v_status IS NULL OR v_status NOT IN ('pending', 'approved', 'rejected') THEN
      RAISE EXCEPTION 'Një kërkesë leje ka të dhëna të pavlefshme.' USING ERRCODE = '22023';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.employees e WHERE e.id = v_employee) THEN
      RAISE EXCEPTION 'Punonjësi i kërkesës nuk ekziston.' USING ERRCODE = '23503';
    END IF;

    v_reviewed_at := NULLIF(v_row ->> 'reviewed_at', '')::timestamptz;
    IF v_status = 'pending' THEN
      v_reviewed_at := NULL;
    ELSIF v_reviewed_at IS NULL THEN
      v_reviewed_at := pg_catalog.now();
    END IF;

    INSERT INTO public.leave_requests (
      id, employee_id, category, start_date, end_date, days, reason,
      status, reviewed_by, reviewed_at
    ) VALUES (
      v_id, v_employee, v_category, v_start, v_end, v_days, v_reason,
      v_status, CASE WHEN v_status = 'pending' THEN NULL ELSE auth.uid() END, v_reviewed_at
    )
    ON CONFLICT (id) DO NOTHING;

    IF NOT FOUND THEN
      -- Existing portal rows are immutable except for one pending -> decision transition.
      -- This prevents a stale HR workspace from overwriting a newer employee request.
      SELECT status INTO v_existing_status
        FROM public.leave_requests
        WHERE id = v_id
        FOR UPDATE;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Kërkesa për leje u ndryshua njëkohësisht. Rifresko dhe provo përsëri.'
          USING ERRCODE = '40001';
      END IF;

      IF v_existing_status IS DISTINCT FROM v_status THEN
        IF v_existing_status <> 'pending' OR v_status = 'pending' THEN
          RAISE EXCEPTION 'Vendimi për lejen u ndryshua nga një përdorues tjetër. Rifresko dhe provo përsëri.'
            USING ERRCODE = '40001';
        END IF;
        UPDATE public.leave_requests
          SET status = v_status,
              reviewed_by = auth.uid(),
              reviewed_at = v_reviewed_at,
              updated_at = pg_catalog.now()
          WHERE id = v_id AND status = 'pending';
        IF NOT FOUND THEN
          RAISE EXCEPTION 'Vendimi për lejen u ndryshua nga një përdorues tjetër. Rifresko dhe provo përsëri.'
            USING ERRCODE = '40001';
        END IF;
      END IF;
    END IF;
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.nexahr_workspace_sync_leaves_v1(jsonb) FROM PUBLIC, anon, authenticated;

-- Employee self-service goes through this server-validated RPC, not a client-side overlap check.
CREATE OR REPLACE FUNCTION public.nexahr_submit_leave_request_v1(
  p_category text,
  p_start date,
  p_end date,
  p_reason text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_employee uuid;
  v_today date := (pg_catalog.now() AT TIME ZONE 'Europe/Tirane')::date;
  v_days integer;
  v_id uuid;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Duhet të identifikoheni për të kërkuar leje.' USING ERRCODE = '42501';
  END IF;
  SELECT e.id INTO v_employee
    FROM public.employees e
    WHERE e.user_id = v_user
    FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Llogaria nuk është lidhur me një kartelë punonjësi.' USING ERRCODE = '42501';
  END IF;
  IF p_category IS NULL OR p_category NOT IN ('vacation', 'personal', 'unpaid', 'sick')
     OR p_start IS NULL OR p_end IS NULL OR p_end < p_start
     OR p_end - p_start > 61
     OR p_start < v_today - 366 OR p_end > v_today + 730
     OR pg_catalog.length(pg_catalog.btrim(COALESCE(p_reason, ''))) NOT BETWEEN 1 AND 1000 THEN
    RAISE EXCEPTION 'Lloji, periudha ose arsyeja e kërkesës është e pavlefshme.' USING ERRCODE = '22023';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('nexahr-leave:' || v_employee::text, 0)
  );
  SELECT count(*)::integer INTO v_days
    FROM pg_catalog.generate_series(p_start, p_end, interval '1 day') AS d(day)
    WHERE EXTRACT(ISODOW FROM d.day) BETWEEN 1 AND 5;
  IF v_days <= 0 THEN
    RAISE EXCEPTION 'Periudha duhet të përmbajë së paku një ditë pune.' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.leave_requests r
    WHERE r.employee_id = v_employee
      AND r.status <> 'rejected'
      AND r.start_date <= p_end
      AND r.end_date >= p_start
  ) THEN
    RAISE EXCEPTION 'Periudha mbivendoset me një kërkesë ekzistuese.' USING ERRCODE = '23P01';
  END IF;

  INSERT INTO public.leave_requests (
    employee_id, category, start_date, end_date, days, reason, status
  ) VALUES (
    v_employee, p_category, p_start, p_end, v_days, pg_catalog.btrim(p_reason), 'pending'
  ) RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.nexahr_submit_leave_request_v1(text, date, date, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nexahr_submit_leave_request_v1(text, date, date, text) TO authenticated;

-- Mirror only recorded punches. Missing or absent days are not given fabricated check-in times.
CREATE OR REPLACE FUNCTION public.nexahr_workspace_sync_attendance_v1(p_rows jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_row jsonb;
  v_employee uuid;
  v_date date;
  v_in time;
  v_out time;
  v_note text;
  v_check_in timestamptz;
  v_check_out timestamptz;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_hr_access() THEN
    RAISE EXCEPTION 'Nuk keni të drejtë të ndryshoni regjistrin e prezencës.' USING ERRCODE = '42501';
  END IF;
  IF p_rows IS NULL OR jsonb_typeof(p_rows) <> 'array'
     OR pg_catalog.octet_length(p_rows::text) > 5242880
     OR jsonb_array_length(p_rows) > 5000 THEN
    RAISE EXCEPTION 'Regjistri i prezencës është i pavlefshëm ose tepër i madh.' USING ERRCODE = '22023';
  END IF;

  FOR v_row IN SELECT value FROM jsonb_array_elements(p_rows)
  LOOP
    v_employee := NULLIF(v_row ->> 'employee_id', '')::uuid;
    v_date := NULLIF(v_row ->> 'work_date', '')::date;
    IF v_employee IS NULL OR v_date IS NULL
       OR v_date > (pg_catalog.now() AT TIME ZONE 'Europe/Tirane')::date
       OR NOT EXISTS (SELECT 1 FROM public.employees e WHERE e.id = v_employee) THEN
      RAISE EXCEPTION 'Punonjësi ose data e prezencës është e pavlefshme.' USING ERRCODE = '22023';
    END IF;

    IF v_row ? 'deleted' THEN
      RAISE EXCEPTION 'Regjistrimet ekzistuese të prezencës nuk fshihen nga kjo ndërfaqe.' USING ERRCODE = '22023';
    END IF;

    v_in := NULLIF(v_row ->> 'check_in', '')::time;
    v_out := NULLIF(v_row ->> 'check_out', '')::time;
    v_note := pg_catalog.left(COALESCE(v_row ->> 'note', ''), 500);
    IF v_in IS NULL OR (v_out IS NOT NULL AND v_out <= v_in) THEN
      RAISE EXCEPTION 'Orari i hyrjes dhe daljes është i pavlefshëm.' USING ERRCODE = '22023';
    END IF;
    v_check_in := (v_date + v_in) AT TIME ZONE 'Europe/Tirane';
    v_check_out := CASE WHEN v_out IS NULL THEN NULL ELSE (v_date + v_out) AT TIME ZONE 'Europe/Tirane' END;

    INSERT INTO public.attendance_entries (
      employee_id, work_date, check_in, check_out, note
    ) VALUES (
      v_employee, v_date, v_check_in, v_check_out, v_note
    )
    ON CONFLICT (employee_id, work_date) DO UPDATE SET
      check_in = EXCLUDED.check_in,
      check_out = EXCLUDED.check_out,
      note = EXCLUDED.note;
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.nexahr_workspace_sync_attendance_v1(jsonb) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.nexahr_workspace_save_v1(p_patch jsonb, p_expected jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_scope text;
  v_payload jsonb;
  v_current bigint;
  v_expected bigint;
  v_new bigint;
  v_versions jsonb := '{}'::jsonb;
BEGIN
  IF v_user IS NULL OR NOT public.has_hr_access() THEN
    RAISE EXCEPTION 'Nuk keni të drejtë të ndryshoni hapësirën e punës.' USING ERRCODE = '42501';
  END IF;
  IF p_patch IS NULL OR jsonb_typeof(p_patch) <> 'object'
     OR p_expected IS NULL OR jsonb_typeof(p_expected) <> 'object'
     OR pg_catalog.octet_length(p_patch::text) > 10485760 THEN
    RAISE EXCEPTION 'Përditësimi i hapësirës së punës është i pavlefshëm ose tepër i madh.' USING ERRCODE = '22023';
  END IF;

  IF p_patch ? 'leave_sync' THEN
    PERFORM public.nexahr_workspace_sync_leaves_v1(p_patch -> 'leave_sync');
  END IF;
  IF p_patch ? 'attendance_sync' THEN
    PERFORM public.nexahr_workspace_sync_attendance_v1(p_patch -> 'attendance_sync');
  END IF;

  FOR v_scope, v_payload IN
    SELECT key, value FROM jsonb_each(p_patch)
    WHERE key NOT IN ('leave_sync', 'attendance_sync')
    ORDER BY key
  LOOP
    IF v_scope !~ '^[a-z][a-z0-9_-]{0,63}$'
       OR pg_catalog.octet_length(v_payload::text) > 5242880 THEN
      RAISE EXCEPTION 'Modul ose të dhëna të pavlefshme.' USING ERRCODE = '22023';
    END IF;

    PERFORM pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended('nexahr-workspace:' || v_scope, 0)
    );
    SELECT revision INTO v_current
      FROM public.nexahr_workspace_state_v1
      WHERE scope = v_scope
      FOR UPDATE;
    IF NOT FOUND THEN v_current := 0; END IF;

    BEGIN
      v_expected := COALESCE((p_expected ->> v_scope)::bigint, 0);
    EXCEPTION WHEN invalid_text_representation THEN
      RAISE EXCEPTION 'Versioni i modulit është i pavlefshëm.' USING ERRCODE = '22023';
    END;

    IF v_expected <> v_current THEN
      RAISE EXCEPTION 'Të dhënat e modulit % u ndryshuan nga një përdorues tjetër. Rifresko dhe provo përsëri.', v_scope
        USING ERRCODE = '40001';
    END IF;

    INSERT INTO public.nexahr_workspace_state_v1(scope, payload, revision, updated_by, updated_at)
      VALUES (v_scope, v_payload, 1, v_user, pg_catalog.now())
    ON CONFLICT (scope) DO UPDATE
      SET payload = EXCLUDED.payload,
          revision = public.nexahr_workspace_state_v1.revision + 1,
          updated_by = EXCLUDED.updated_by,
          updated_at = EXCLUDED.updated_at
    RETURNING revision INTO v_new;

    v_versions := v_versions || jsonb_build_object(v_scope, v_new);
  END LOOP;

  RETURN v_versions;
END;
$$;

CREATE OR REPLACE FUNCTION public.nexahr_workspace_manifest_v1()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_hr_access() THEN
    RAISE EXCEPTION 'Nuk keni qasje në hapësirën e punës.' USING ERRCODE = '42501';
  END IF;
  RETURN COALESCE((
    SELECT jsonb_object_agg(scope, revision ORDER BY scope)
    FROM public.nexahr_workspace_state_v1
  ), '{}'::jsonb);
END;
$$;

-- Admin-only profile/role management; account creation remains in Supabase Auth.
CREATE OR REPLACE FUNCTION public.nexahr_admin_list_profiles_v1()
RETURNS TABLE(id uuid, email text, full_name text, role text, created_at timestamptz)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_nexa_admin() THEN
    RAISE EXCEPTION 'Vetëm administratori mund të shohë përdoruesit.' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT p.id, p.email, p.full_name, p.role, p.created_at
    FROM public.profiles p
    ORDER BY p.full_name, p.email;
END;
$$;

CREATE OR REPLACE FUNCTION public.nexahr_admin_set_profile_role_v1(p_user_id uuid, p_role text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE v_current_role text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_nexa_admin() THEN
    RAISE EXCEPTION 'Vetëm administratori mund të ndryshojë rolet.' USING ERRCODE = '42501';
  END IF;
  IF p_user_id IS NULL OR p_role IS NULL OR p_role NOT IN ('admin', 'hr', 'manager', 'employee') THEN
    RAISE EXCEPTION 'Përdoruesi ose roli është i pavlefshëm.' USING ERRCODE = '22023';
  END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('nexahr-admin-role-change', 0));

  SELECT role INTO v_current_role
    FROM public.profiles
    WHERE id = p_user_id
    FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profili nuk u gjet.' USING ERRCODE = 'P0002';
  END IF;

  IF v_current_role = 'admin' AND p_role <> 'admin'
     AND (SELECT count(*) FROM public.profiles WHERE role = 'admin') <= 1 THEN
    RAISE EXCEPTION 'Nuk mund të hiqet roli i administratorit të fundit.' USING ERRCODE = '42501';
  END IF;
  IF p_user_id = auth.uid() AND p_role <> 'admin' THEN
    RAISE EXCEPTION 'Administratori nuk mund të heqë vetas rolin e vet.' USING ERRCODE = '42501';
  END IF;

  UPDATE public.profiles
    SET role = p_role, updated_at = pg_catalog.now()
    WHERE id = p_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.nexahr_admin_link_employee_v1(p_user_id uuid, p_employee_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE v_linked_user uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_nexa_admin() THEN
    RAISE EXCEPTION 'Vetëm administratori mund të lidhë llogari me kartela.' USING ERRCODE = '42501';
  END IF;
  IF p_user_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = p_user_id) THEN
    RAISE EXCEPTION 'Profili i përdoruesit nuk u gjet.' USING ERRCODE = 'P0002';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('nexahr-employee-user-link', 0)
  );
  IF p_employee_id IS NULL THEN
    UPDATE public.employees
      SET user_id = NULL, updated_at = pg_catalog.now()
      WHERE user_id = p_user_id;
    RETURN;
  END IF;

  SELECT e.user_id INTO v_linked_user
    FROM public.employees e
    WHERE e.id = p_employee_id
    FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Kartela e punonjësit nuk u gjet.' USING ERRCODE = 'P0002';
  END IF;
  IF v_linked_user IS NOT NULL AND v_linked_user <> p_user_id THEN
    RAISE EXCEPTION 'Kartela është lidhur me një llogari tjetër. Hiqe fillimisht lidhjen ekzistuese.' USING ERRCODE = '23505';
  END IF;

  UPDATE public.employees
    SET user_id = NULL, updated_at = pg_catalog.now()
    WHERE user_id = p_user_id AND id <> p_employee_id;
  UPDATE public.employees
    SET user_id = p_user_id, updated_at = pg_catalog.now()
    WHERE id = p_employee_id;
END;
$$;

REVOKE ALL ON FUNCTION public.nexahr_workspace_load_v1() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.nexahr_workspace_save_v1(jsonb, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.nexahr_workspace_manifest_v1() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.nexahr_admin_list_profiles_v1() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.nexahr_admin_set_profile_role_v1(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.nexahr_admin_link_employee_v1(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nexahr_workspace_load_v1() TO authenticated;
GRANT EXECUTE ON FUNCTION public.nexahr_workspace_save_v1(jsonb, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.nexahr_workspace_manifest_v1() TO authenticated;
GRANT EXECUTE ON FUNCTION public.nexahr_admin_list_profiles_v1() TO authenticated;
GRANT EXECUTE ON FUNCTION public.nexahr_admin_set_profile_role_v1(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.nexahr_admin_link_employee_v1(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.nexahr_workspace_sync_attendance_v1(jsonb) TO authenticated;

-- Private, size-limited bucket. Existing `nexahr-hr-files` remains untouched.
INSERT INTO storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'nexahr-workspace-assets',
  'nexahr-workspace-assets',
  false,
  5242880,
  ARRAY[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/msword',
    'image/jpeg',
    'image/png',
    'image/webp'
  ]
)
ON CONFLICT (id) DO NOTHING;

-- Never mutate an existing bucket's settings implicitly. If the bucket already exists,
-- verify its privacy, 5 MiB limit and allowed MIME types before using this migration.

DROP POLICY IF EXISTS nexahr_workspace_assets_read_v1 ON storage.objects;
CREATE POLICY nexahr_workspace_assets_read_v1
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'nexahr-workspace-assets' AND public.has_hr_access());

DROP POLICY IF EXISTS nexahr_workspace_assets_insert_v1 ON storage.objects;
CREATE POLICY nexahr_workspace_assets_insert_v1
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'nexahr-workspace-assets' AND public.has_hr_access());

DROP POLICY IF EXISTS nexahr_workspace_assets_update_v1 ON storage.objects;
CREATE POLICY nexahr_workspace_assets_update_v1
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'nexahr-workspace-assets' AND public.has_hr_access())
  WITH CHECK (bucket_id = 'nexahr-workspace-assets' AND public.has_hr_access());

DROP POLICY IF EXISTS nexahr_workspace_assets_delete_v1 ON storage.objects;
CREATE POLICY nexahr_workspace_assets_delete_v1
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'nexahr-workspace-assets' AND public.has_hr_access());

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1 FROM pg_catalog.pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'nexahr_workspace_state_v1'
     ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.nexahr_workspace_state_v1';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_catalog.pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1 FROM pg_catalog.pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'leave_requests'
     ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.leave_requests';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_catalog.pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1 FROM pg_catalog.pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'employees'
     ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.employees';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_catalog.pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1 FROM pg_catalog.pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'attendance_entries'
     ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.attendance_entries';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_catalog.pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1 FROM pg_catalog.pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'employee_documents'
     ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.employee_documents';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_catalog.pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1 FROM pg_catalog.pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'payslips'
     ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.payslips';
  END IF;
END;
$$;

COMMIT;
