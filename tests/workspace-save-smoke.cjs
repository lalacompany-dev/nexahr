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
  let workspaceVersion = 1;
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
    if (url.pathname === '/rest/v1/rpc/nexahr_workspace_manifest_v1') return json({ workspace: workspaceVersion });
    if (url.pathname === '/rest/v1/rpc/nexahr_workspace_save_v1') {
      workspaceSaves++;
      if (workspaceSaves === 1) return json({ code: 'XX000', message: 'synthetic cloud save failure' }, 500);
      workspaceVersion++;
      return json({ workspace: workspaceVersion });
    }

    if (url.pathname === '/rest/v1/employees' && method === 'HEAD') return route.fulfill({ status: 200, headers: { 'content-type': 'application/json', 'content-range': '0-0/0' }, body: '' });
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
    if (url.pathname === '/rest/v1/nexahr_company_holidays_v1' || url.pathname === '/rest/v1/nexahr_audit_events_v1') {
      return json({ code: 'PGRST205', message: `Could not find the table ${url.pathname} in the schema cache`, details: '', hint: '' }, 404);
    }
    if (url.pathname.startsWith('/storage/v1/object/list/')) return json([]);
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
    assert.equal(await page.evaluate(() => NexaWorkspace.isHr()), true, 'HR profile must pass the client role gate');
    await page.evaluate(() => nexaAccount());
    assert.match(await page.locator('#dialog').innerText(), /Kontrollo cloud-in|Regjistri i auditimit|Kalendar festash/,
      'HR account should expose diagnostics and audit/policy tools');
    await page.locator('#dialog .dialogtop .iconbtn').click();
    await page.evaluate(() => nexaRunDiagnostics());
    const diagnostics = await page.locator('#dialog').innerText();
    assert.match(diagnostics, /RPC e hapësirës së përbashkët[\s\S]*Gati/);
    assert.match(diagnostics, /Leximi i punonjësve me rolin aktual[\s\S]*Gati/);
    assert.match(diagnostics, /nuk dëshmon vetë izolimin e rreshtave nga RLS/i);
    assert.match(diagnostics, /Kalendar festash i kompanisë[\s\S]*Tabela\/migrimi nuk është instaluar/);
    assert.match(diagnostics, /Listimi i skedarëve workspace me sesionin aktual[\s\S]*Gati/);
    assert.match(diagnostics, /listimi nuk provon privatësinë e bucket-it/i);
    assert.match(diagnostics, /Regjistri i auditimit[\s\S]*Kontrollo/,
      'diagnostics should show a safe, actionable result when the additive audit migration is absent');
    await page.locator('#dialog .dialogtop .iconbtn').click();
    await page.evaluate(() => nexaAuditLog());
    assert.match(await page.locator('#nexaAuditRows').innerText(), /migrimin e auditimit/i,
      'audit viewer should translate missing schema into Albanian guidance');
    await page.locator('#dialog .dialogtop .iconbtn').click();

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

    await page.evaluate(() => { document.querySelector('#dialog').close(); route(lifecyclePage); });
    await page.getByRole('button', { name: /Nis checklist/ }).click();
    await page.locator('#lifecycleForm input[name="date"]').fill('2026-12-01');
    await page.locator('#lifecycleForm input[name="owner"]').fill('owner@example.test');
    await page.locator('#lifecycleForm button.primary').click();
    await page.locator('#module table.records tbody tr').filter({ hasText: 'Hyrje / onboarding' }).waitFor({ timeout: 10000 });
    assert.equal(await page.evaluate(() => lifecycleStore().length), 1);
    assert.equal(await page.evaluate(() => lifecycleStore()[0].owner), 'owner@example.test');
    assert.equal(await page.evaluate(() => lifecycleStore()[0].tasks[0].dueOn), '2026-12-01');

    await page.evaluate(() => {
      docs.push({ emp: 0, name: 'Dokument testues', cat: 'Certifikatë', expiry: lifecycleAddDays(today, 30) });
      docs.push({ emp: 0, name: 'Dokument në kufirin 60-ditor', cat: 'Kontratë', expiry: lifecycleAddDays(today, 60) });
      docs.push({ emp: 0, name: 'Dokument jashtë kufirit', cat: 'Kontratë', expiry: lifecycleAddDays(today, 61) });
      lifecycleView();
    });
    const lifecycleText = await page.locator('#module').innerText();
    assert.match(lifecycleText, /Dokument në kufirin 60-ditor/);
    assert.doesNotMatch(lifecycleText, /Dokument jashtë kufirit/);
    await page.locator('#module table.records tbody tr').filter({ hasText: 'Dokument testues' })
      .getByRole('button', { name: /Planifiko ndjekje/ }).click();
    await page.locator('#expiryFollowUpForm input[name="owner"]').fill('owner@example.test');
    await page.locator('#expiryFollowUpForm input[name="action"]').fill('Kontrollo rinovimin');
    await page.locator('#expiryFollowUpForm button.primary').click();
    await page.getByRole('heading', { name: 'Ndjekjet e planifikuara' }).waitFor({ timeout: 10000 });
    assert.equal(await page.evaluate(() => lifecycleData().expiryTasks.length), 1);
    assert.equal(await page.evaluate(() => lifecycleData().expiryTasks[0].action), 'Kontrollo rinovimin');
    await page.getByRole('button', { name: /Shëno të kryer/ }).click();
    assert.equal(await page.evaluate(() => lifecycleData().expiryTasks[0].done), true);
    assert.deepEqual(unexpectedRequests, []);
    assert.deepEqual(pageErrors, []);

    console.log('PASS workspace save and security smoke: failed-save retry, HR-only diagnostics, Albanian schema guidance, owner/deadline checklist and document-expiry follow-up.');
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
