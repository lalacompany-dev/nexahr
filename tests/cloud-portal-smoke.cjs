const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const projectUrl = process.env.SUPABASE_URL || 'https://nwnnvsodfyviegoymazi.supabase.co';
const projectOrigin = new URL(projectUrl).origin;
const userId = '11111111-1111-4111-8111-111111111111';
const employeeId = '22222222-2222-4222-8222-222222222222';
const departmentId = '33333333-3333-4333-8333-333333333333';
const leaveId = '44444444-4444-4444-8444-444444444444';
const email = 'employee@example.test';
const expiresAt = Math.floor(Date.now() / 1000) + 3600;
const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const accessToken = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({
  aud: 'authenticated',
  role: 'authenticated',
  sub: userId,
  exp: expiresAt,
  iat: expiresAt - 3600,
  email,
  app_metadata: { provider: 'email', providers: ['email'] },
  user_metadata: {},
  session_id: 'synthetic-smoke-session',
})}.signature`;
const authUser = {
  id: userId,
  aud: 'authenticated',
  role: 'authenticated',
  email,
  app_metadata: { provider: 'email', providers: ['email'] },
  user_metadata: {},
  created_at: '2026-01-01T00:00:00Z',
};
const profile = { id: userId, email, full_name: 'Test Employee', role: 'employee' };
const employee = {
  id: employeeId,
  user_id: userId,
  employee_code: 'NX-001',
  first_name: 'Test',
  last_name: 'Employee',
  work_email: email,
  job_title: 'Analyst',
  department_id: departmentId,
  employment_type: 'full-time',
  status: 'active',
  location: 'Tirana',
  phone: '',
  start_date: '2024-01-01',
  annual_leave_days: 18,
  annual_leave_entitlement_configured: true,
};

async function main() {
  const launchOptions = {
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  };
  if (process.env.PLAYWRIGHT_EXECUTABLE_PATH) {
    launchOptions.executablePath = process.env.PLAYWRIGHT_EXECUTABLE_PATH;
  }

  let browser;
  try {
    browser = await chromium.launch(launchOptions);
  } catch (error) {
    throw new Error(`Playwright Chromium is unavailable. Install it with "npx playwright install chromium" or set PLAYWRIGHT_EXECUTABLE_PATH. ${error.message}`);
  }

  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const pageErrors = [];
  const unexpectedRequests = [];
  let leaveRows = [];
  let submittedLeave = null;

  page.on('pageerror', error => pageErrors.push(error.message));
  await page.route(`${projectOrigin}/**`, async route => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    const json = (value, status = 200) => route.fulfill({
      status,
      contentType: 'application/json',
      body: JSON.stringify(value),
    });

    if (url.pathname === '/auth/v1/token') {
      return json({ access_token: accessToken, token_type: 'bearer', expires_in: 3600, refresh_token: 'synthetic-refresh-token', user: authUser });
    }
    if (url.pathname === '/auth/v1/user') return json(authUser);
    if (url.pathname === '/auth/v1/logout') return json({});

    if (url.pathname === '/rest/v1/profiles') {
      assert.equal(url.searchParams.get('id'), `eq.${userId}`, 'profile read must be scoped to the authenticated user');
      return json([profile]);
    }
    if (url.pathname === '/rest/v1/employees') {
      assert.equal(url.searchParams.get('user_id'), `eq.${userId}`, 'employee read must be scoped to the authenticated user');
      return json([employee]);
    }
    if (url.pathname === '/rest/v1/departments') return json([{ name: 'Operations' }]);
    if (url.pathname === '/rest/v1/nexahr_company_holidays_v1') return json([]);
    if (url.pathname === '/rest/v1/leave_requests' && method === 'GET') return json(leaveRows);
    if (url.pathname === '/rest/v1/attendance_entries' ||
        url.pathname === '/rest/v1/employee_documents' ||
        url.pathname === '/rest/v1/payslips') return json([]);

    if (url.pathname === '/rest/v1/rpc/nexahr_submit_leave_request_v1' && method === 'POST') {
      submittedLeave = request.postDataJSON();
      leaveRows = [{
        id: leaveId,
        employee_id: employeeId,
        category: submittedLeave.p_category,
        start_date: submittedLeave.p_start,
        end_date: submittedLeave.p_end,
        days: 5,
        reason: submittedLeave.p_reason,
        status: 'pending',
      }];
      return json(leaveId);
    }

    unexpectedRequests.push(`${method} ${url.pathname}`);
    return json({ message: 'Unexpected request in smoke test' }, 404);
  });

  try {
    const appPath = path.resolve(__dirname, '..', 'index.html');
    await page.goto(pathToFileURL(appPath).href);
    assert.equal(await page.locator('#authgate').isVisible(), true, 'unauthenticated visitors must see the login gate');
    assert.equal(await page.locator('#authform').count(), 1);
    await page.waitForFunction(() => typeof NexaCloudErrors?.friendly === 'function' && typeof pwFriendlyError === 'function');
    const errorGuidance = await page.evaluate(() => ({
      missingRpc: NexaCloudErrors.friendly({ code: 'PGRST202', message: 'Could not find the function in schema cache' }),
      denied: NexaCloudErrors.friendly({ code: '42501', message: 'permission denied' }),
      offline: NexaCloudErrors.friendly({ message: 'Failed to fetch' }),
      missingTable: pwFriendlyError({ code: 'PGRST205', message: 'Could not find the table in schema cache' }),
      missingHolidayTable: leavePolicyError({ code: 'PGRST205', message: 'Could not find the table in schema cache' }),
    }));
    assert.match(errorGuidance.missingRpc, /sinkronizuar|RPC_MISSING/i);
    assert.match(errorGuidance.denied, /roli nuk ka leje|ACCESS_DENIED/i);
    assert.match(errorGuidance.offline, /Nuk u lidhëm me cloud-in|NETWORK_ERROR/i);
    assert.match(errorGuidance.missingTable, /Administratori duhet të kontrollojë migrimet/i);
    assert.match(errorGuidance.missingHolidayTable, /Tabela e politikës së lejeve nuk është instaluar/i);

    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Fjalëkalimi').fill('synthetic-password');
    await page.getByRole('button', { name: /Hyr në llogari/ }).click();
    await page.getByText('Kërkesat e mia për leje').waitFor({ timeout: 10000 });
    assert.equal(await page.locator('#authgate').isHidden(), true, 'authenticated portal must replace the login gate');
    assert.match(await page.locator('#pwBody').innerText(), /Test Employee/);
    assert.equal(await page.evaluate(() => NexaWorkspace.isHr()), false, 'employee session must not be treated as HR');
    await page.evaluate(() => nexaAccount());
    const accountText = await page.locator('#dialog').innerText();
    assert.doesNotMatch(accountText, /Kontrollo cloud-in|Regjistri i auditimit|Kalendar festash|Entitlement i lejes/,
      'HR diagnostics, audit, and leave-policy controls must be hidden from employees');
    await page.locator('#dialog .dialogtop .iconbtn').click();
    await page.evaluate(() => nexaRunDiagnostics());
    assert.match(await page.locator('#toast').innerText(), /vetëm për HR/i,
      'a direct employee call must be stopped by the UI role guard');
    assert.match(await page.locator('#pwBody').innerText(), /Balancë orientuese/,
      'a configured entitlement should be displayed in the employee portal');
    await page.evaluate(() => { pw.data.employee.annual_leave_entitlement_configured = false; pwView(); });
    assert.match(await page.locator('#pwBody').innerText(), /—\s+Balancë orientuese/,
      'an unconfirmed legacy entitlement value must not produce a balance');
    await page.evaluate(() => { pw.data.employee.annual_leave_entitlement_configured = true; pwView(); });

    await page.getByRole('button', { name: /Kërko leje/ }).click();
    await page.locator('#pwForm select[name="kind"]').selectOption('vacation');
    await page.locator('#pwForm input[name="a"]').fill('2026-12-07');
    await page.locator('#pwForm input[name="b"]').fill('2026-12-11');
    await page.locator('#pwForm input[name="reason"]').fill('Personal leave request');
    await page.locator('#pwForm button.primary').click();
    await page.getByText('Personal leave request').waitFor({ timeout: 10000 });

    assert.deepEqual(submittedLeave, {
      p_category: 'vacation',
      p_start: '2026-12-07',
      p_end: '2026-12-11',
      p_reason: 'Personal leave request',
    });
    assert.equal(unexpectedRequests.some(request => request.includes('POST /rest/v1/leave_requests')), false,
      'self-service must submit through the server-validated RPC, not insert directly into the table');
    assert.deepEqual(unexpectedRequests, []);
    assert.deepEqual(pageErrors, []);

    console.log('PASS cloud portal smoke: login gate, user-scoped reads, employee portal, leave RPC payload, no direct leave-table insert.');
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
