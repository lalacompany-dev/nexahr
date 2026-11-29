const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const range = (start, end) => {
  const days = [];
  for (let date = new Date(`${start}T12:00:00Z`); date.toISOString().slice(0, 10) <= end && days.length < 367; date.setUTCDate(date.getUTCDate() + 1)) {
    days.push(date.toISOString().slice(0, 10));
  }
  return days;
};
const weekday = date => ![0, 6].includes(new Date(`${date}T12:00:00Z`).getUTCDay());
const context = vm.createContext({
  today: '2026-11-28',
  range,
  weekday,
  people: [],
  requests: [],
  window: {},
});
const source = fs.readFileSync(path.resolve(__dirname, '../src/leave-policy.js'), 'utf8');
vm.runInContext(source, context, { filename: 'src/leave-policy.js' });
const evaluate = expression => vm.runInContext(expression, context);

assert.equal(evaluate("nexaLeaveDays('2026-12-21','2026-12-27')"), 5, 'weekends are excluded');
evaluate("nexaLeaveCalendar.ready=true; nexaLeaveCalendar.available=true; nexaLeaveCalendar.holidays=[{holiday_date:'2026-12-25',name:'Festë'}]");
assert.equal(evaluate("nexaLeaveDays('2026-12-21','2026-12-27')"), 4, 'company holidays are excluded from workdays');
assert.equal(evaluate("nexaLeaveDays('2026-12-26','2026-12-27')"), 0, 'weekend-only leave has no payable working days');
assert.equal(evaluate("nexaLeaveDays('2026-12-28','2026-12-21')"), 0, 'reversed ranges are invalid');

context.people = [
  { annualLeaveDays: 18, annualLeaveConfigured: false },
  { annualLeaveDays: 18, annualLeaveConfigured: true },
  { annualLeaveDays: 0, annualLeaveConfigured: true },
];
context.requests = [
  ['Employee A', 'Leje vjetore', '2026-12-21', '2026-12-25', 'Miratuar', 1],
  ['Employee A', 'Leje vjetore', '2026-12-28', '2026-12-29', 'Në pritje', 1],
  ['Employee A', 'Leje personale', '2026-12-22', '2026-12-22', 'Miratuar', 1],
  ['Employee A', 'Leje vjetore', '2026-12-28', '2026-12-29', 'Refuzuar', 1],
];
assert.equal(evaluate('nexaLeaveBalance(0)'), null, 'legacy/default values are not treated as configured');
assert.equal(evaluate('nexaLeaveBalance(1)'), 14, 'only approved annual leave is deducted');
assert.equal(evaluate('nexaLeaveBalance(2)'), 0, 'a confirmed zero entitlement remains a configured numeric balance');

const portalRows = [
  { category: 'vacation', start_date: '2025-12-29', end_date: '2026-01-02', status: 'approved' },
  { category: 'vacation', start_date: '2026-12-28', end_date: '2026-12-29', status: 'pending' },
];
context.portalRows = portalRows;
assert.equal(evaluate('nexaLeaveBalanceForEmployeeRow({annual_leave_days:18,annual_leave_entitlement_configured:false},portalRows)'), null);
assert.equal(evaluate('nexaLeaveBalanceForEmployeeRow({annual_leave_days:18,annual_leave_entitlement_configured:true},portalRows)'), 16,
  'portal balance clips cross-year approvals to the current calendar year and excludes pending leave');
assert.equal(evaluate('nexaLeaveBalanceForEmployeeRow({annual_leave_days:0,annual_leave_entitlement_configured:true},[])'), 0);

const migration = fs.readFileSync(path.resolve(__dirname, '../supabase/migrations/20261129001000_nexahr_audit_leave_calendar.sql'), 'utf8');
assert.match(migration, /ALTER COLUMN annual_leave_days DROP DEFAULT/);
assert.match(migration, /ALTER COLUMN annual_leave_days DROP NOT NULL/);
assert.match(migration, /annual_leave_entitlement_configured boolean NOT NULL DEFAULT false/);
assert.match(migration, /nexahr_leave_entitlement_set_v1[\s\S]*public\.has_hr_access\(\)/);
assert.match(migration, /CREATE POLICY nexahr_company_holidays_read_v1[\s\S]*USING \(true\)/);
assert.match(migration, /CREATE POLICY nexahr_audit_events_read_hr_v1[\s\S]*USING \(public\.has_hr_access\(\)\)/);
assert.match(migration, /REVOKE ALL ON public\.nexahr_audit_events_v1 FROM PUBLIC, anon, authenticated, service_role/);
assert.match(migration, /BEFORE UPDATE OR DELETE ON public\.nexahr_audit_events_v1/);
for (const table of ['profiles', 'employees', 'leave_requests', 'employee_documents', 'payslips', 'attendance_entries', 'job_applications', 'job_openings', 'departments', 'nexahr_workspace_state_v1', 'nexahr_company_holidays_v1']) {
  assert.match(migration, new RegExp(`nexahr_audit_[a-z_]+_${table === 'nexahr_workspace_state_v1' ? 'v1' : 'v1'}[\\s\\S]{0,160}?ON public\\.${table}`));
}
assert.doesNotMatch(migration, /INSERT\s+INTO\s+public\.nexahr_audit_events_v1\s*\([^)]*(?:reason|payload|gross_amount|storage_path)/i,
  'audit rows must not store sensitive values or raw workspace payloads');

console.log('PASS leave-policy smoke: company holidays, configured-only balances, cross-year clipping, HR-only entitlement RPC, and append-only audit/RLS migration shape.');
