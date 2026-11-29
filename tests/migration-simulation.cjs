const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PGlite } = require('@electric-sql/pglite');

const migrationPath = path.resolve(__dirname, '../supabase/migrations/20261129001000_nexahr_audit_leave_calendar.sql');
const migration = fs.readFileSync(migrationPath, 'utf8');
const dateOffset = (value, offset) => {
  const date = new Date(`${value}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
};
const expectSqlCode = async (action, code, message) => {
  await assert.rejects(action, error => error.code === code, message);
};

async function main() {
  const db = new PGlite();
  try {
    // Minimal schema-shaped fixtures from Nexa's public schema; no live data is copied.
    await db.exec(`
      CREATE ROLE anon;
      CREATE ROLE authenticated;
      CREATE ROLE service_role;
      CREATE SCHEMA auth;
      CREATE TABLE auth.users(id uuid PRIMARY KEY);
      CREATE FUNCTION auth.uid() RETURNS uuid
        LANGUAGE sql STABLE SET search_path = '' AS $$
          SELECT NULLIF(pg_catalog.current_setting('request.jwt.claim.sub', true), '')::uuid
        $$;
      CREATE TABLE public.profiles(
        id uuid PRIMARY KEY, email text NOT NULL,
        full_name text NOT NULL DEFAULT '', role text NOT NULL DEFAULT 'employee'
      );
      CREATE TABLE public.departments(
        id uuid PRIMARY KEY, name text NOT NULL,
        description text NOT NULL DEFAULT '', color text NOT NULL DEFAULT '#6d5efc'
      );
      CREATE TABLE public.employees(
        id uuid PRIMARY KEY, first_name text NOT NULL DEFAULT '', last_name text NOT NULL DEFAULT '',
        work_email text NOT NULL DEFAULT '', phone text NOT NULL DEFAULT '', status text NOT NULL DEFAULT 'active',
        annual_leave_days numeric NOT NULL DEFAULT 18
          CONSTRAINT employees_annual_leave_days_check CHECK (annual_leave_days >= 0 AND annual_leave_days <= 365)
      );
      CREATE TABLE public.leave_requests(
        id uuid PRIMARY KEY, employee_id uuid NOT NULL REFERENCES public.employees(id),
        category text NOT NULL, start_date date NOT NULL, end_date date NOT NULL,
        days numeric NOT NULL CONSTRAINT leave_requests_days_check CHECK (days > 0),
        reason text NOT NULL DEFAULT '', status text NOT NULL DEFAULT 'pending',
        reviewed_by uuid, reviewed_at timestamptz
      );
      CREATE TABLE public.employee_documents(
        id uuid PRIMARY KEY, employee_id uuid NOT NULL REFERENCES public.employees(id),
        title text NOT NULL, category text NOT NULL DEFAULT 'other', file_name text NOT NULL,
        storage_path text NOT NULL, expiry_date date, uploaded_by uuid
      );
      CREATE TABLE public.payslips(
        id uuid PRIMARY KEY, employee_id uuid NOT NULL REFERENCES public.employees(id),
        period_month integer NOT NULL, period_year integer NOT NULL, gross_amount numeric NOT NULL,
        deductions_amount numeric NOT NULL DEFAULT 0, net_amount numeric, currency text NOT NULL DEFAULT 'ALL'
      );
      CREATE TABLE public.attendance_entries(
        id uuid PRIMARY KEY, employee_id uuid NOT NULL REFERENCES public.employees(id),
        work_date date NOT NULL, check_in timestamptz NOT NULL DEFAULT now(), check_out timestamptz,
        note text NOT NULL DEFAULT ''
      );
      CREATE TABLE public.job_openings(
        id uuid PRIMARY KEY, title text NOT NULL, department_id uuid,
        location text NOT NULL DEFAULT '', employment_type text NOT NULL DEFAULT 'full-time',
        description text NOT NULL DEFAULT '', status text NOT NULL DEFAULT 'open', created_by uuid
      );
      CREATE TABLE public.job_applications(
        id uuid PRIMARY KEY, job_id uuid REFERENCES public.job_openings(id),
        candidate_name text NOT NULL, candidate_email text NOT NULL,
        candidate_phone text NOT NULL DEFAULT '', notes text NOT NULL DEFAULT '',
        status text NOT NULL DEFAULT 'new', resume_path text, resume_name text
      );
      CREATE TABLE public.nexahr_workspace_state_v1(
        scope text PRIMARY KEY, payload jsonb NOT NULL, revision bigint NOT NULL DEFAULT 1,
        updated_by uuid NOT NULL REFERENCES auth.users(id), updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE FUNCTION public.has_hr_access() RETURNS boolean
        LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
          SELECT EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = auth.uid() AND p.role IN ('admin', 'hr')
          )
        $$;
    `);

    const now = (await db.query('SELECT CURRENT_DATE::text AS today')).rows[0].today;
    const weekStart = dateOffset(now, -((new Date(`${now}T12:00:00Z`).getUTCDay() + 6) % 7));
    const holidayDate = dateOffset(weekStart, 4);
    const weekEnd = dateOffset(weekStart, 6);
    const saturday = dateOffset(weekStart, 5);
    const longRangeStart = `${now.slice(0, 4)}-01-05`;
    const nextRangeEnd = dateOffset(longRangeStart, 70);
    const legacyEmployeeId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
    const employeeId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
    const hrId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const employeeUserId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    const leaveId = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

    // Prove existing DEFAULT 18 rows survive, while new rows become unconfigured.
    await db.query('INSERT INTO public.employees(id, annual_leave_days) VALUES ($1, 18)', [legacyEmployeeId]);
    await db.exec(migration);

    await db.query('INSERT INTO auth.users(id) VALUES ($1),($2)', [hrId, employeeUserId]);
    await db.query("SELECT pg_catalog.set_config('request.jwt.claim.sub', $1, false)", [hrId]);
    await db.query(
      'INSERT INTO public.profiles(id,email,full_name,role) VALUES ($1,$2,$3,$4),($5,$6,$7,$8)',
      [hrId, 'private-hr@example.test', 'Private HR Name', 'hr', employeeUserId, 'employee@example.test', 'Employee', 'employee'],
    );

    const legacy = (await db.query(
      'SELECT annual_leave_days, annual_leave_entitlement_configured FROM public.employees WHERE id=$1',
      [legacyEmployeeId],
    )).rows[0];
    assert.equal(Number(legacy.annual_leave_days), 18, 'legacy stored values are preserved');
    assert.equal(legacy.annual_leave_entitlement_configured, false, 'legacy defaults are not implicitly confirmed');

    await db.query(
      'INSERT INTO public.employees(id, first_name, last_name, work_email) VALUES ($1,$2,$3,$4)',
      [employeeId, 'Private', 'Employee Name', 'private-employee@example.test'],
    );
    let newEntitlement = (await db.query(
      'SELECT annual_leave_days, annual_leave_entitlement_configured FROM public.employees WHERE id=$1',
      [employeeId],
    )).rows[0];
    assert.equal(newEntitlement.annual_leave_days, null, 'new rows have no assumed entitlement');
    assert.equal(newEntitlement.annual_leave_entitlement_configured, false);

    await db.query('SELECT public.nexahr_leave_entitlement_set_v1($1, $2)', [employeeId, 18]);
    newEntitlement = (await db.query(
      'SELECT annual_leave_days, annual_leave_entitlement_configured FROM public.employees WHERE id=$1',
      [employeeId],
    )).rows[0];
    assert.equal(Number(newEntitlement.annual_leave_days), 18);
    assert.equal(newEntitlement.annual_leave_entitlement_configured, true);
    const confirmedEntitlementAudit = (await db.query(
      "SELECT actor_id, changed_fields, entity, entity_id, scope FROM public.nexahr_audit_events_v1 WHERE entity='employees' AND entity_id=$1 ORDER BY id DESC LIMIT 1",
      [employeeId],
    )).rows[0];
    await db.query('SELECT public.nexahr_leave_entitlement_set_v1($1, NULL)', [employeeId]);
    newEntitlement = (await db.query(
      'SELECT annual_leave_days, annual_leave_entitlement_configured FROM public.employees WHERE id=$1',
      [employeeId],
    )).rows[0];
    assert.equal(Number(newEntitlement.annual_leave_days), 18, 'clear preserves historical value');
    assert.equal(newEntitlement.annual_leave_entitlement_configured, false, 'clear removes confirmation');
    await expectSqlCode(
      () => db.query('SELECT public.nexahr_leave_entitlement_set_v1($1, 366)', [employeeId]),
      '22023', 'out-of-range entitlement must fail',
    );

    await db.query("SELECT public.nexahr_company_holiday_set_v1($1::date, 'Company holiday', false)", [holidayDate]);
    const workdays = await db.query('SELECT public.nexahr_workday_count_v1($1::date, $2::date) AS days', [weekStart, weekEnd]);
    assert.equal(workdays.rows[0].days, 4, 'weekends and the approved company holiday are excluded');
    const farRange = await db.query("SELECT public.nexahr_workday_count_v1('1900-01-01','2100-01-01') AS days");
    assert.equal(farRange.rows[0].days, 0, 'helper rejects excessive spans before generating a date series');

    const shortLeave = await db.query(
      "INSERT INTO public.leave_requests(id,employee_id,category,start_date,end_date,days,reason,status) VALUES ($1,$2,'vacation',$3,$4,5,'Private leave reason','pending') RETURNING days",
      [leaveId, employeeId, weekStart, weekEnd],
    );
    assert.equal(Number(shortLeave.rows[0].days), 4, 'server trigger recalculates leave days from the approved calendar');

    const longRangeDays = (await db.query(
      'SELECT public.nexahr_workday_count_v1($1::date, $2::date) AS days', [longRangeStart, nextRangeEnd],
    )).rows[0].days;
    assert.ok(longRangeDays > 40, 'fixture spans more than the self-service 62-day window');
    const longLeave = await db.query(
      "INSERT INTO public.leave_requests(id,employee_id,category,start_date,end_date,days,status) VALUES ('ffffffff-ffff-4fff-8fff-ffffffffffff',$1,'vacation',$2,$3,$4,'pending') RETURNING days",
      [employeeId, longRangeStart, nextRangeEnd, longRangeDays],
    );
    assert.equal(Number(longLeave.rows[0].days), longRangeDays, 'HR workspace sync can still record a valid leave longer than the portal limit');
    await expectSqlCode(
      () => db.query(
        "INSERT INTO public.leave_requests(id,employee_id,category,start_date,end_date,days,status) VALUES ('11111111-1111-4111-8111-111111111111',$1,'vacation',$2,$3,1,'pending')",
        [employeeId, saturday, weekEnd],
      ),
      '22023', 'a weekend-only leave must be rejected',
    );
    await expectSqlCode(
      () => db.query(
        "INSERT INTO public.leave_requests(id,employee_id,category,start_date,end_date,days,status) VALUES ('22222222-2222-4222-8222-222222222222',$1,'vacation',$2,$3,1,'pending')",
        [employeeId, weekStart, dateOffset(weekStart, 366)],
      ),
      '22023', 'a leave record longer than one calendar year must be rejected before counting',
    );

    await db.query(
      "INSERT INTO public.nexahr_workspace_state_v1(scope,payload,updated_by) VALUES ('workspace',$1::jsonb,$2)",
      [JSON.stringify({ schema: 1, people: [{ name: 'Do not audit this private name' }], extra: { secret: 'Do not audit this private value' } }), hrId],
    );
    const payslipId = '33333333-3333-4333-8333-333333333333';
    await db.query(
      'INSERT INTO public.payslips(id,employee_id,period_month,period_year,gross_amount,deductions_amount,net_amount) VALUES ($1,$2,11,2026,140000,28000,112000)',
      [payslipId, employeeId],
    );
    const leaveAudit = (await db.query(
      "SELECT changed_fields, entity, entity_id FROM public.nexahr_audit_events_v1 WHERE entity='leave_requests' AND entity_id=$1",
      [leaveId],
    )).rows[0];
    const payslipAudit = (await db.query(
      "SELECT changed_fields, entity, entity_id FROM public.nexahr_audit_events_v1 WHERE entity='payslips' AND entity_id=$1",
      [payslipId],
    )).rows[0];
    assert.ok(leaveAudit && !leaveAudit.changed_fields.includes('reason'), 'audit metadata excludes private leave reasons');
    assert.ok(payslipAudit && !payslipAudit.changed_fields.some(field => /amount|salary/i.test(field)), 'audit metadata excludes payroll amounts');
    const employeeAudit = confirmedEntitlementAudit;
    assert.ok(employeeAudit, 'employee entitlement change created an audit event');
    assert.equal(employeeAudit.actor_id, hrId);
    assert.ok(employeeAudit.changed_fields.includes('annual_leave_days'));
    assert.ok(employeeAudit.changed_fields.includes('annual_leave_entitlement_configured'));
    const workspaceAudit = (await db.query(
      "SELECT changed_fields, scope FROM public.nexahr_audit_events_v1 WHERE entity='nexahr_workspace_state_v1' AND entity_id='workspace' ORDER BY id DESC LIMIT 1",
    )).rows[0];
    assert.ok(workspaceAudit.changed_fields.includes('people'));
    assert.ok(workspaceAudit.changed_fields.includes('extra.secret'));
    const profileAudit = (await db.query(
      "SELECT changed_fields, actor_id FROM public.nexahr_audit_events_v1 WHERE entity='profiles' AND entity_id=$1",
      [hrId],
    )).rows[0];
    assert.ok(profileAudit.changed_fields.includes('role'));
    const privacySnapshot = JSON.stringify([employeeAudit, workspaceAudit, profileAudit, leaveAudit, payslipAudit]);
    assert.doesNotMatch(privacySnapshot, /private-hr@example\.test|Private HR Name|private-employee@example\.test|Employee Name|Private leave reason|Do not audit this private|140000|28000|112000/i,
      'audit records must contain metadata, not private field values or workspace payloads');

    await expectSqlCode(
      () => db.query("UPDATE public.nexahr_audit_events_v1 SET scope='tampered' WHERE id=(SELECT min(id) FROM public.nexahr_audit_events_v1)"),
      '42501', 'audit events must be immutable',
    );

    await db.query("SELECT pg_catalog.set_config('request.jwt.claim.sub', $1, false)", [employeeUserId]);
    await db.exec('SET ROLE authenticated');
    await expectSqlCode(
      () => db.query('SELECT public.nexahr_leave_entitlement_set_v1($1, 12)', [employeeId]),
      '42501', 'employees cannot invoke the HR entitlement setter',
    );
    const employeeAuditCount = (await db.query('SELECT count(*)::integer AS count FROM public.nexahr_audit_events_v1')).rows[0].count;
    assert.equal(employeeAuditCount, 0, 'employee role cannot read HR-only audit events');
    const holidayCount = (await db.query('SELECT count(*)::integer AS count FROM public.nexahr_company_holidays_v1')).rows[0].count;
    assert.equal(holidayCount, 1, 'authenticated employees can read the approved company calendar');
    await expectSqlCode(
      () => db.query("INSERT INTO public.nexahr_company_holidays_v1(holiday_date,name) VALUES ('2026-01-01','Unauthorized')"),
      '42501', 'employees cannot write the company holiday table directly',
    );
    await db.exec('RESET ROLE');

    await db.query("SELECT pg_catalog.set_config('request.jwt.claim.sub', $1, false)", [hrId]);
    await db.exec('SET ROLE authenticated');
    const hrAuditCount = (await db.query('SELECT count(*)::integer AS count FROM public.nexahr_audit_events_v1')).rows[0].count;
    assert.ok(hrAuditCount >= 5, 'HR role can read the audit trail');
    await db.exec('RESET ROLE');

    console.log('PASS migration simulation: legacy entitlement safety, explicit HR setter, holiday workdays, compatible leave range, metadata-only audit, immutability and HR-only RLS.');
  } finally {
    await db.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
