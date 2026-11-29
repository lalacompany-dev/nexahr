/* Company holiday calendar and non-legal leave balance estimates. */
const nexaLeaveCalendar = { ready: false, available: false, holidays: [], errorCode: '' };
let nexaLeaveCalendarRequest = null;

async function refreshLeaveCalendar(force = false) {
  if (nexaLeaveCalendarRequest) return nexaLeaveCalendarRequest;
  if (nexaLeaveCalendar.ready && !force) return nexaLeaveCalendar.available;
  const client = window.NexaCloud?.client;
  if (!client) return false;
  nexaLeaveCalendarRequest = (async () => {
    try {
      const { data, error } = await client.from('nexahr_company_holidays_v1')
        .select('holiday_date,name').order('holiday_date', { ascending: true });
      if (error) throw error;
      nexaLeaveCalendar.holidays = (data || []).filter(row => /^\d{4}-\d{2}-\d{2}$/.test(row.holiday_date));
      nexaLeaveCalendar.available = true;
      nexaLeaveCalendar.errorCode = '';
    } catch (error) {
      // The holiday-table migration is intentionally optional until it is applied.
      nexaLeaveCalendar.holidays = [];
      nexaLeaveCalendar.available = false;
      nexaLeaveCalendar.errorCode = String(error?.code || 'CALENDAR_UNAVAILABLE');
    } finally {
      nexaLeaveCalendar.ready = true;
      nexaLeaveCalendarRequest = null;
    }
    return nexaLeaveCalendar.available;
  })();
  return nexaLeaveCalendarRequest;
}

function nexaLeaveDays(start, end) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(start || '')) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(String(end || '')) || start > end) return 0;
  const holidays = new Set(nexaLeaveCalendar.holidays.map(row => row.holiday_date));
  return range(start, end).filter(day => weekday(day) && !holidays.has(day)).length;
}

function nexaLeaveBalance(employeeIndex, rows = requests) {
  const employee = people[employeeIndex];
  const entitlement = employee?.annualLeaveDays;
  if (employee?.annualLeaveConfigured !== true || entitlement === null || entitlement === undefined || !Number.isFinite(Number(entitlement)) || Number(entitlement) < 0 || Number(entitlement) > 365) return null;
  const year = today.slice(0, 4);
  const yearStart = `${year}-01-01`;
  const yearEnd = `${year}-12-31`;
  const used = (rows || []).reduce((sum, row) => {
    const index = Number.isInteger(row?.[5]) ? row[5] : people.findIndex(person => person.name === row?.[0]);
    if (index !== employeeIndex || row?.[4] !== 'Miratuar' || !['Leje vjetore', 'Leje annuale'].includes(row?.[1])) return sum;
    const from = row[2] > yearStart ? row[2] : yearStart;
    const to = row[3] < yearEnd ? row[3] : yearEnd;
    return from <= to ? sum + nexaLeaveDays(from, to) : sum;
  }, 0);
  return Number(entitlement) - used;
}

function nexaLeaveBalanceForEmployeeRow(employee, rows = []) {
  const entitlement = employee?.annual_leave_days;
  if (employee?.annual_leave_entitlement_configured !== true || entitlement === null || entitlement === undefined || !Number.isFinite(Number(entitlement)) || Number(entitlement) < 0 || Number(entitlement) > 365) return null;
  const year = today.slice(0, 4);
  const yearStart = `${year}-01-01`;
  const yearEnd = `${year}-12-31`;
  const used = (rows || []).reduce((sum, row) => {
    if (row?.status !== 'approved' || !['vacation', 'annual'].includes(row?.category)) return sum;
    const from = row.start_date > yearStart ? row.start_date : yearStart;
    const to = row.end_date < yearEnd ? row.end_date : yearEnd;
    return from <= to ? sum + nexaLeaveDays(from, to) : sum;
  }, 0);
  return Number(entitlement) - used;
}

function nexaHolidayCalendarStatus() {
  if (!nexaLeaveCalendar.ready) return 'Kalendari i festave po kontrollohet.';
  if (!nexaLeaveCalendar.available) return 'Kalendar festash jo i konfiguruar; llogaritja përjashton vetëm fundjavat.';
  return `${nexaLeaveCalendar.holidays.length} festa të kompanisë të regjistruara.`;
}

function leaveEntitlementChoice(index) {
  const employee = people[Number(index)];
  const input = document.querySelector('#leaveEntitlementDays');
  const status = document.querySelector('#leaveEntitlementState');
  if (input) input.value = employee?.annualLeaveConfigured ? String(employee.annualLeaveDays) : '';
  if (status) status.textContent = employee?.annualLeaveConfigured
    ? `Entitlement-i vjetor është shënuar si i konfirmuar: ${employee.annualLeaveDays} ditë.`
    : 'Nuk ka entitlement të konfirmuar. Vlerat e vjetra ose parazgjedhjet nuk përdoren në bilanc.';
}

async function leaveEntitlementSettings(employeeIndex = people.findIndex(person => person.dbId)) {
  if (!window.NexaWorkspace?.isHr()) return toast('Vetëm HR mund të ndryshojë entitlement-in e lejes.');
  const selectable = people.some(person => person.dbId);
  if (!selectable) return toast('Nuk ka kartela punonjësish të lidhura me databazën.');
  if (!people[employeeIndex]?.dbId) employeeIndex = people.findIndex(person => person.dbId);
  const options = people.map((person, index) => `<option value="${index}" ${index === employeeIndex ? 'selected' : ''} ${person.dbId ? '' : 'disabled'}>${esc(person.name)} · ${esc(person.employeeCode || sid(index))}${person.dbId ? '' : ' · pa kartelë cloud'}</option>`).join('');
  modal(`<div class="wideform"><div class="cvsmall">POLITIKA E LEJES</div><h2>Entitlement vjetor</h2><p class="details-note">Regjistro vetëm ditët e konfirmuara nga politika e kompanisë. Ky modul nuk përcakton të drejtë ligjore, maturim ose mbartje.</p>
    <form id="leaveEntitlementForm"><label>Punonjësi<select name="employee" onchange="leaveEntitlementChoice(this.value)">${options}</select></label>
      <label>Ditë vjetore të konfirmuara<input id="leaveEntitlementDays" name="days" type="number" min="0" max="365" step="0.25" required></label>
      <p id="leaveEntitlementState" class="details-note" role="status"></p>
      <button class="primary">Ruaj entitlement-in</button>
      <button class="outline" type="button" onclick="clearLeaveEntitlement()">Hiq konfirmimin</button>
    </form><p class="details-note">Një vlerë e hequr ruhet si histori në kartelë, por nuk përdoret për llogaritjen e bilancit.</p></div>`);
  leaveEntitlementChoice(employeeIndex);
  document.querySelector('#leaveEntitlementForm')?.addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    const index = Number(values.employee);
    const employee = people[index];
    const days = Number(values.days);
    if (!employee?.dbId || !Number.isFinite(days) || days < 0 || days > 365 || Math.round(days * 4) !== days * 4) {
      return toast('Zgjidh kartelë cloud dhe vendos 0–365 ditë, me hapa prej 0,25.');
    }
    const button = form.querySelector('button.primary');
    if (button) button.disabled = true;
    try {
      await window.NexaCloud.rpc('nexahr_leave_entitlement_set_v1', { p_employee_id: employee.dbId, p_days: days });
      employee.annualLeaveDays = days;
      employee.annualLeaveConfigured = true;
      await window.NexaWorkspace.refresh();
      $('#dialog').close();
      if (current === sections[2]) leaves();
      toast('Entitlement-i vjetor u ruajt si i konfirmuar.');
    } catch (error) {
      toast(leavePolicyError(error));
      if (button) button.disabled = false;
    }
  });
}

async function clearLeaveEntitlement() {
  if (!window.NexaWorkspace?.isHr()) return toast('Vetëm HR mund të ndryshojë entitlement-in e lejes.');
  const index = Number(document.querySelector('#leaveEntitlementForm')?.elements.employee?.value);
  const employee = people[index];
  if (!employee?.dbId) return toast('Zgjidh kartelë punonjësi të lidhur me cloud-in.');
  try {
    await window.NexaCloud.rpc('nexahr_leave_entitlement_set_v1', { p_employee_id: employee.dbId, p_days: null });
    employee.annualLeaveConfigured = false;
    employee.annualLeaveDays = null;
    await window.NexaWorkspace.refresh();
    $('#dialog').close();
    if (current === sections[2]) leaves();
    toast('Entitlement-i u çaktivizua; balanca nuk do ta përdorë vlerën e ruajtur.');
  } catch (error) {
    toast(leavePolicyError(error));
  }
}

async function leaveCalendarSettings() {
  if (!window.NexaWorkspace?.isHr()) return toast('Vetëm HR mund të administrojë kalendarin e lejeve.');
  await refreshLeaveCalendar();
  if (!nexaLeaveCalendar.available) {
    modal(`<div class="wideform"><div class="cvsmall">KALENDARI I LEJEVE</div><h2>Konfigurimi nuk është gati</h2><p class="details-note">Tabela e festave nuk është e disponueshme. Administratori duhet të aplikojë migrimin e politikës së lejeve para se të regjistrohen data këtu.</p><p class="qawarn">Ditët e llogaritura aktualisht përjashtojnë vetëm të shtunat dhe të dielat.</p><button class="outline" type="button" onclick="nexaRunDiagnostics()">Kontrollo konfigurimin</button></div>`);
    return;
  }
  const items = nexaLeaveCalendar.holidays.map((holiday, index) => `
    <tr><td>${fmt(holiday.holiday_date)}</td><td>${esc(holiday.name)}</td>
      <td><button class="outline" type="button" onclick="removeCompanyHoliday(${index})">Hiq</button></td></tr>`).join('');
  modal(`<div class="wideform"><div class="cvsmall">POLITIKA E KOMPANISË</div><h2>Festat dhe ditët jo-pune</h2>
    <p class="details-note">Regjistro vetëm ditët që kompania konfirmon si festa. Nuk ngarkohen automatikisht festa ligjore ose të dhëna nga interneti.</p>
    <form id="nexaHolidayForm"><div class="dformgrid"><label>Data<input type="date" name="date" required></label><label>Emërtimi<input name="name" maxlength="120" required></label></div><button class="primary">Shto festën</button></form>
    <h3 class="qaheading">Datat e regjistruara (${nexaLeaveCalendar.holidays.length})</h3>
    ${table(['Data','Emërtimi','Veprimi'], items)}
    <p class="details-note">${esc(nexaHolidayCalendarStatus())} Bilanci nuk përfshin mbartje ose përllogaritje mujore të maturimit.</p></div>`);
  document.querySelector('#nexaHolidayForm')?.addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    const button = form.querySelector('button[type="submit"],button:not([type])');
    if (button) button.disabled = true;
    try {
      await window.NexaCloud.rpc('nexahr_company_holiday_set_v1', {
        p_holiday_date: values.date,
        p_name: values.name.trim(),
        p_delete: false,
      });
      await refreshLeaveCalendar(true);
      leaveCalendarSettings();
      if (current === sections[2]) leaves();
      if (typeof pwLoad === 'function' && NexaWorkspace.isPortal()) await pwLoad();
    } catch (error) {
      toast(leavePolicyError(error));
      if (button) button.disabled = false;
    }
  });
}

async function removeCompanyHoliday(index) {
  const holiday = nexaLeaveCalendar.holidays[index];
  if (!holiday || !window.NexaWorkspace?.isHr()) return;
  try {
    await window.NexaCloud.rpc('nexahr_company_holiday_set_v1', {
      p_holiday_date: holiday.holiday_date,
      p_name: '',
      p_delete: true,
    });
    await refreshLeaveCalendar(true);
    leaveCalendarSettings();
    if (current === sections[2]) leaves();
    if (typeof pwLoad === 'function' && NexaWorkspace.isPortal()) await pwLoad();
  } catch (error) {
    toast(leavePolicyError(error));
  }
}

function leavePolicyError(error) {
  const code = String(error?.code || '');
  const message = String(error?.message || '');
  if (code === 'PGRST202' || /could not find the function/i.test(message)) {
    return 'Migrimi i politikës së lejeve nuk është aplikuar ende. Njofto administratorin.';
  }
  if (code === 'PGRST205' || code === '42P01' || /could not find the table|relation .* does not exist/i.test(message)) {
    return 'Tabela e politikës së lejeve nuk është instaluar ende. Balanca mbetet e pakonfiguruar.';
  }
  if (code === 'PGRST204' || code === '42703' || /column .* does not exist/i.test(message)) {
    return 'Kolona e politikës së lejeve nuk është instaluar ende. Balanca mbetet e pakonfiguruar.';
  }
  if (/schema cache/i.test(message)) {
    return 'Skema e politikës së lejeve nuk është rifreskuar. Rifresko faqen ose njofto administratorin.';
  }
  if (code === '42501') return 'Llogaria nuk ka leje për të ndryshuar politikën e lejeve.';
  if (/fetch|network|timeout/i.test(message)) return 'Lidhja cloud dështoi. Kontrollo internetin dhe provo përsëri.';
  return 'Ndryshimi nuk u ruajt. Kontrollo vlerat dhe provo përsëri.';
}
