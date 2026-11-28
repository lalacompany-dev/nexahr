const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const projectUrl = process.env.SUPABASE_URL || 'https://nwnnvsodfyviegoymazi.supabase.co';
const projectOrigin = new URL(projectUrl).origin;
const userId = '55555555-5555-4555-8555-555555555555';
const employeeId = '66666666-6666-4666-8666-666666666666';
const departmentId = '77777777-7777-4777-8777-777777777777';
const email = 'hr@example.test';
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
  session_id: 'synthetic-workspace-session',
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
const profile = { id: userId, email, full_name: 'Test HR', role: 'hr' };
const emptyWorkspace = {
  schema: 1,
  people: [],
  requests: [],
  docs: [],
  cvs: [],
  events: [],
  work: { hours: {}, hires: {}, logs: [], training: {}, runs: {} },
  extra: { people: [], docs: [], cvs: [], stages: {}, requests: [] },
};

async function main() {
  const launchOptions = { headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] };
  if (process.env.PLAYWRIGHT_EXECUTABLE_PATH) launchOptions.executablePath = process.env.PLAYWRIGHT_EXECUTABLE_PATH;
  let browser;
  try {
    browser = await chromium.launch(launchOptions);
  } catch (error) {
    throw new Error(`Playwright Chromium is unavailable. Install it with "npx playwright install chromium" or set PLAYWRIGHT_EXECUTABLE_PATH. ${error.message}`);
  }

  const page = await browser.newPage();
  const pageErrors = [];
  const unexpectedRequests = [];
  let departmentRows = [];
  let employeeRows = [];
  let employeeInserts = 0;
  let workspaceSaves = 0;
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
    if (url.pathname === '/rest/v1/profiles') return json([profile]);

    if (url.pathname === '/rest/v1/rpc/nexahr_workspace_load_v1') {
      return json({ payloads: { workspace: emptyWorkspace }, versions: { workspace: 1 } });
    }
    if (url.pathname === '/rest/v1/rpc/nexahr_workspace_manifest_v1') return json({ workspace: 1 });
    if (url.pathname === '/rest/v1/rpc/nexahr_workspace_save_v1') {
      workspaceSaves++;
      if (workspaceSaves === 1) return json({ code: 'XX000', message: 'synthetic cloud save failure' }, 500);
      return json({ workspace: 2 });
    }

    if (url.pathname === '/rest/v1/employees' && method === 'GET') return json(employeeRows);
    if (url.pathname === '/rest/v1/employees' && method === 'POST') {
      employeeInserts++;
      const body = request.postDataJSON();
      const inserted = { ...body, id: employeeId, created_at: '2026-11-28T12:00:00Z' };
      employeeRows = [...employeeRows, inserted];
      return json({ id: employeeId, employee_code: inserted.employee_code, user_id: inserted.user_id });
    }
    if (url.pathname === '/rest/v1/departments' && method === 'GET') return json(departmentRows);
    if (url.pathname === '/rest/v1/departments' && method === 'POST') {
      const body = request.postDataJSON();
      const inserted = { ...body, id: departmentId };
      departmentRows = [...departmentRows, inserted];
      return json({ id: departmentId });
    }
    if (url.pathname === '/rest/v1/leave_requests' ||
        url.pathname === '/rest/v1/employee_documents' ||
        url.pathname === '/rest/v1/attendance_entries' ||
        url.pathname === '/rest/v1/job_applications' ||
        url.pathname === '/rest/v1/job_openings' ||
        url.pathname === '/rest/v1/payslips' ||
        url.pathname === '/rest/v1/announcements') return json([]);

    unexpectedRequests.push(`${method} ${url.pathname}`);
    return json({ message: 'Unexpected request in smoke test' }, 404);
  });

  try {
    await page.goto(pathToFileURL(path.resolve(__dirname, '..', 'index.html')).href);
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Fjalëkalimi').fill('synthetic-password');
    await page.getByRole('button', { name: /Hyr në llogari/ }).click();
    await page.getByRole('button', { name: /Drejtoria e Punonjësve/ }).waitFor({ timeout: 10000 });

    await page.getByRole('button', { name: /Drejtoria e Punonjësve/ }).click();
    await page.getByRole('button', { name: /Shto punonjës/ }).click();
    await page.locator('#cv-first').fill('Test');
    await page.locator('#cv-last').fill('New Hire');
    await page.locator('#cv-email').fill('new-hire@example.test');
    await page.locator('#cv-city').fill('Tirana');
    await page.getByRole('button', { name: /Vazhdo/ }).click();
    await page.locator('#cv-role').fill('Analyst');
    await page.locator('#cv-dep').selectOption({ label: 'Teknologji' });
    await page.locator('#cv-start').fill('2026-12-01');

    await page.locator('#cvsave').click();
    await page.getByText(/Ruajtja në cloud dështoi/).waitFor({ timeout: 10000 });
    assert.match(await page.locator('#module').innerText(), /Shto punonjës/,
      'a failed save must keep the user in the employee form');
    assert.equal(await page.locator('#cvsave').isDisabled(), false, 'failed save should remain retryable');
    await page.getByRole('tab', { name: 'Personale' }).click();
    assert.equal(await page.locator('#cv-email').inputValue(), 'new-hire@example.test', 'failed save must preserve the draft');
    assert.equal(await page.locator('#dialog[open]').count(), 0, 'failed save must not navigate to a profile');
    assert.equal(employeeInserts, 1);

    await page.locator('#cvsave').click();
    await page.locator('#dialog[open]').waitFor({ timeout: 10000 });
    assert.match(await page.locator('#dialog').innerText(), /Test New Hire/);
    assert.equal(employeeInserts, 1, 'retry must reuse the partially created employee instead of inserting a duplicate');
    assert.equal(workspaceSaves, 2);
    assert.deepEqual(unexpectedRequests, []);
    assert.deepEqual(pageErrors, []);

    console.log('PASS workspace save smoke: failed employee save keeps draft, retry avoids duplicate employee and opens profile only after success.');
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
