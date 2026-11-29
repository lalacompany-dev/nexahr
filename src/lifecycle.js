/* HR onboarding/offboarding checklists and document-expiry reminders. */
const lifecyclePage = 'Cikli i punonjësit';
sections.push(lifecyclePage);
navicons.push('clipboard-check');
workViews[lifecyclePage] = lifecycleView;
let lifecycleQuery = '';
let lifecycleFilter = 'Të gjitha';

const lifecycleTemplates = {
  onboarding: [
    ['contract', 'Konfirmo kontratën dhe datën e fillimit', 0],
    ['profile', 'Verifiko të dhënat bazë të kartelës', 1],
    ['account', 'Lidh llogarinë dhe cakto rolin e duhur', 1],
    ['policies', 'Dorëzo politikat dhe përfundo orientimin', 5],
    ['equipment', 'Regjistro pajisjet dhe qasjet e punës', 3],
    ['documents', 'Arkivo dokumentet e kërkuara', 5],
  ],
  offboarding: [
    ['decision', 'Konfirmo aktin dhe datën efektive', 0],
    ['access', 'Çaktivizo ose hiq qasjen e llogarisë', 0],
    ['assets', 'Rakordo pajisjet dhe kartën e hyrjes', 2],
    ['leave-payroll', 'Rakordo lejet dhe listëpagesën përfundimtare', 5],
    ['documents', 'Arkivo dokumentet e largimit', 5],
    ['handover', 'Regjistro dorëzimin e përgjegjësive', 5],
  ],
};

function lifecycleData() {
  extra.lifecycle ??= { cases: [], expiryTasks: [] };
  extra.lifecycle.cases ??= [];
  extra.lifecycle.expiryTasks ??= [];
  return extra.lifecycle;
}

function lifecycleStore() {
  return lifecycleData().cases;
}

function lifecyclePersonKey(person) {
  return String(person?.dbId || person?.employeeCode || person?.email || person?.name || '');
}

function lifecycleEmployeeIndex(item) {
  return people.findIndex(person => lifecyclePersonKey(person) === item.employeeKey);
}

function lifecycleAddDays(value, count) {
  const date = new Date(`${value || today}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

function lcStartCase(employeeIndex, kind, source = '') {
  if (!window.NexaWorkspace?.isHr() || !people[employeeIndex] || !['onboarding', 'offboarding'].includes(kind)) return null;
  const person = people[employeeIndex];
  const key = lifecyclePersonKey(person);
  const cases = lifecycleStore();
  const active = cases.find(item => item.employeeKey === key && item.kind === kind && !item.completedAt);
  if (active) return active;
  const targetDate = kind === 'onboarding' ? (person.start || today) : today;
  const item = {
    id: crypto.randomUUID(),
    employeeKey: key,
    kind,
    source: String(source || '').slice(0, 240),
    openedAt: new Date().toISOString(),
    targetDate,
    owner: window.NexaWorkspace.profile?.email || '',
    tasks: lifecycleTemplates[kind].map(([taskKey, label, offset]) => ({
      key: taskKey,
      label,
      dueOn: lifecycleAddDays(targetDate, offset),
      done: false,
      note: '',
      completedAt: null,
    })),
    completedAt: null,
  };
  cases.push(item);
  return item;
}

function lifecycleStatus(item) {
  if (item.completedAt || item.tasks.every(task => task.done)) return 'Përfunduar';
  if (item.tasks.some(task => !task.done && task.dueOn && task.dueOn < today)) return 'Ka detyra me vonesë';
  return 'Në proces';
}

function lifecycleProgress(item) {
  const total = item.tasks.length || 1;
  const done = item.tasks.filter(task => task.done).length;
  return `${done}/${total}`;
}

function lifecycleExpiryRows() {
  return docs.map((doc, index) => {
    const checked = typeof docState === 'function' ? docState(doc, index) : doc;
    if (!checked.expiry) return null;
    const diff = Math.ceil((new Date(`${checked.expiry}T00:00:00Z`) - new Date(`${today}T00:00:00Z`)) / 86400000);
    return diff <= 60 ? { doc: checked, index, diff } : null;
  }).filter(Boolean).sort((a, b) => a.diff - b.diff);
}

function lifecycleDocumentKey(doc, index) {
  return String(doc?.dbId || `${doc?.emp ?? 'unknown'}:${doc?.name || doc?.filename || index}:${doc?.expiry || ''}`);
}

function lifecycleExpiryTask(doc, index) {
  const key = lifecycleDocumentKey(doc, index);
  return lifecycleData().expiryTasks.find(task => task.documentKey === key && !task.done);
}

function lifecycleExpiryFollowUp(index) {
  if (!window.NexaWorkspace?.isHr()) return toast('Vetëm HR mund të planifikojë ndjekje dokumentesh.');
  const row = lifecycleExpiryRows().find(entry => entry.index === Number(index));
  if (!row) return toast('Afati i dokumentit nuk u gjet. Rifresko listën.');
  const key = lifecycleDocumentKey(row.doc, row.index);
  const existing = lifecycleData().expiryTasks.find(task => task.documentKey === key && !task.done);
  const owner = existing?.owner || window.NexaWorkspace.profile?.email || '';
  const dueOn = existing?.dueOn || (row.diff <= 14 ? today : lifecycleAddDays(row.doc.expiry, -14));
  modal(`<div class="wideform"><div class="cvsmall">NDJEKJE E DOKUMENTIT · ${esc(people[row.doc.emp]?.name || 'Punonjës')}</div><h2>${existing ? 'Përditëso detyrën' : 'Planifiko ndjekjen'}</h2><p class="details-note">${esc(row.doc.name || row.doc.filename || 'Dokument')} · skadenca ${fmt(row.doc.expiry)}. Njoftimi mbetet brenda NexaHR; nuk dërgohet email automatik.</p>
    <form id="expiryFollowUpForm"><label>Përgjegjësi (email)<input name="owner" type="email" value="${esc(owner)}" required maxlength="240"></label><label>Afati i ndjekjes<input name="dueOn" type="date" value="${esc(dueOn)}" required></label><label>Veprimi i radhës<input name="action" maxlength="240" value="${esc(existing?.action || 'Kontrollo dokumentin dhe nis rinovimin.')}" required></label><button class="primary">Ruaj detyrën</button></form></div>`);
  document.querySelector('#expiryFollowUpForm')?.addEventListener('submit', async event => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.owner || '') || !/^\d{4}-\d{2}-\d{2}$/.test(values.dueOn || '') || !values.action.trim()) {
      return toast('Kontrollo email-in, afatin dhe veprimin e radhës.');
    }
    const tasks = lifecycleData().expiryTasks;
    let task = tasks.find(item => item.documentKey === key && !item.done);
    if (!task) {
      task = { id: crypto.randomUUID(), documentKey: key, employeeKey: lifecyclePersonKey(people[row.doc.emp]), documentName: row.doc.name || row.doc.filename || 'Dokument', createdAt: new Date().toISOString(), done: false };
      tasks.push(task);
    }
    Object.assign(task, { owner: values.owner.trim(), dueOn: values.dueOn, action: values.action.trim() });
    log?.(row.doc.emp, 'Detyrë ndjekjeje për skadencë dokumenti');
    if (!await saved()) return;
    $('#dialog').close();
    lifecycleView();
  });
}

async function lifecycleCompleteExpiryFollowUp(id) {
  if (!window.NexaWorkspace?.isHr()) return toast('Vetëm HR mund të mbyllë detyra të dokumenteve.');
  const task = lifecycleData().expiryTasks.find(item => item.id === id && !item.done);
  if (!task) return toast('Detyra nuk u gjet ose është mbyllur.');
  task.done = true;
  task.completedAt = new Date().toISOString();
  const employeeIndex = people.findIndex(person => lifecyclePersonKey(person) === task.employeeKey);
  if (employeeIndex >= 0) log(employeeIndex, 'Detyrë rinovimi dokumenti u mbyll');
  if (!await saved()) return;
  lifecycleView();
}

function lifecycleView() {
  if (!window.NexaWorkspace?.isHr()) {
    $('#module').innerHTML = wkHead(lifecyclePage, 'Ky modul është i disponueshëm vetëm për HR.') + '<p class="qawarn">Kontakto administratorin nëse mendon se ky rol është caktuar gabim.</p>';
    return;
  }
  const cases = lifecycleStore().map((item, index) => ({ item, index, personIndex: lifecycleEmployeeIndex(item) }))
    .filter(entry => entry.personIndex >= 0)
    .filter(({ item, personIndex }) => {
      const query = normal(`${people[personIndex].name} ${people[personIndex].dep} ${item.kind} ${item.owner}`);
      return (!lifecycleQuery || query.includes(normal(lifecycleQuery))) &&
        (lifecycleFilter === 'Të gjitha' || lifecycleStatus(item) === lifecycleFilter);
    }).sort((a, b) => String(b.item.openedAt).localeCompare(String(a.item.openedAt)));
  const openCount = lifecycleStore().filter(item => !item.completedAt && !item.tasks.every(task => task.done)).length;
  const expiryFollowUps = lifecycleData().expiryTasks.filter(task => !task.done);
  const overdueCount = lifecycleStore().reduce((sum, item) => sum + item.tasks.filter(task => !task.done && task.dueOn && task.dueOn < today).length, 0) + expiryFollowUps.filter(task => task.dueOn && task.dueOn < today).length;
  const expiryRows = lifecycleExpiryRows();
  $('#module').innerHTML = wkHead('Cikli i punonjësit', 'Checklist për hyrjen dhe largimin e punonjësve, me përgjegjësi dhe afate.',
    wkBtn('Nis checklist','plus','lifecycleNew()') + wkBtn('Rifresko dokumentet','refresh-cw','lifecycleView()','outline')) +
    stats([[openCount,'Checklista aktive','clipboard-list'],[overdueCount,'Detyra me vonesë','clock-alert'],[expiryRows.length,'Dokumente të skaduara / brenda 60 ditësh','file-clock'],[expiryFollowUps.length,'Ndjekje rinovimi të hapura','list-checks']]) +
    `<section class="card wkbody"><div class="wksearch"><h2>Hyrje dhe largime</h2><label class="search">${I('search')}<input aria-label="Kërko checklist" placeholder="Kërko punonjës…" value="${esc(lifecycleQuery)}" oninput="lifecycleQuery=this.value;lifecycleView()"></label>
      <select class="wkselect" aria-label="Filtro checklist" onchange="lifecycleFilter=this.value;lifecycleView()">${['Të gjitha','Në proces','Ka detyra me vonesë','Përfunduar'].map(value => `<option ${lifecycleFilter === value ? 'selected' : ''}>${value}</option>`).join('')}</select></div>
      ${table(['Punonjësi','Procesi','Përparimi','Afati','Gjendja',''], cases.map(({ item, personIndex }) => `<tr><td>${esc(people[personIndex].name)}<small class="ldsmall">${esc(people[personIndex].dep || 'Pa departament')}</small></td><td>${item.kind === 'onboarding' ? 'Hyrje / onboarding' : 'Largim / offboarding'}</td><td>${lifecycleProgress(item)}</td><td>${item.targetDate ? fmt(item.targetDate) : '—'}</td><td>${esc(lifecycleStatus(item))}</td><td>${wkBtn('Hap','arrow-right',`lifecycleOpen('${item.id}')`,'outline')}</td></tr>`).join(''))}</section>
      <section class="card wkbody"><div class="wkhead"><div><h2>Afatet e dokumenteve</h2><p>Skaduar ose skadojnë brenda 60 ditëve. Kontrollo burimin përpara rinovimit.</p></div></div>
      ${table(['Punonjësi','Dokumenti','Skadenca','Gjendja','Veprime'], expiryRows.map(({ doc, index, diff }) => `<tr><td>${esc(people[doc.emp]?.name || 'Punonjës i panjohur')}</td><td>${esc(doc.name || doc.filename || 'Dokument')}</td><td>${doc.expiry ? fmt(doc.expiry) : '—'}</td><td>${diff < 0 ? `Skaduar ${Math.abs(diff)} ditë më parë` : diff === 0 ? 'Skadon sot' : `Skadon pas ${diff} ditësh`}</td><td>${typeof previewDoc === 'function' ? wkBtn('Shiko','file-search',`previewDoc(${index})`,'outline') : ''}${wkBtn(lifecycleExpiryTask(doc,index)?'Përditëso detyrën':'Planifiko ndjekje','list-checks',`lifecycleExpiryFollowUp(${index})`,'outline')}</td></tr>`).join(''))}
      <p class="details-note">Njoftimet dhe ndjekjet janë vetëm për përdorim të brendshëm në këtë ekran; email/SMS nuk dërgohen automatikisht. Sigurohu që përdor dokumentet private sipas rolit dhe politikës së ruajtjes.</p></section>
      <section class="card wkbody"><div class="wkhead"><div><h2>Ndjekjet e planifikuara</h2><p>Detyra të brendshme për rinovimin ose verifikimin e dokumenteve.</p></div></div>${table(['Punonjësi','Dokumenti','Veprimi i radhës','Përgjegjësi','Afati','Gjendja',''], expiryFollowUps.map(task => { const employeeIndex = people.findIndex(person => lifecyclePersonKey(person) === task.employeeKey); const overdue = task.dueOn && task.dueOn < today; return `<tr><td>${esc(people[employeeIndex]?.name || 'Punonjës')}</td><td>${esc(task.documentName || 'Dokument')}</td><td>${esc(task.action || 'Kontrollo rinovimin')}</td><td>${esc(task.owner || '—')}</td><td>${task.dueOn ? fmt(task.dueOn) : '—'}</td><td>${overdue ? 'Me vonesë' : 'Në proces'}</td><td>${wkBtn('Shëno të kryer','check-check',`lifecycleCompleteExpiryFollowUp('${task.id}')`,'outline')}</td></tr>`; }).join(''))}</section>` + wkNote();
}

function lifecycleNew(employeeIndex = 0, kind = 'onboarding') {
  if (!window.NexaWorkspace?.isHr()) return toast('Vetëm HR mund të hapë checklist.');
  modal(`<div class="wideform"><div class="cvsmall">CIKLI I PUNONJËSIT</div><h2>Nis checklist</h2><form id="lifecycleForm"><label>Punonjësi<select name="employee">${empOptions(employeeIndex)}</select></label><label>Procesi<select name="kind"><option value="onboarding" ${kind === 'onboarding' ? 'selected' : ''}>Hyrje / onboarding</option><option value="offboarding" ${kind === 'offboarding' ? 'selected' : ''}>Largim / offboarding</option></select></label><label>Data e synuar<input name="date" type="date" value="${kind === 'onboarding' ? esc(people[employeeIndex]?.start || today) : today}" required></label><label>Përgjegjësi (email)<input name="owner" type="email" value="${esc(window.NexaWorkspace.profile?.email || '')}" required maxlength="240"></label><label>Referenca burimore (opsionale)<input name="source" maxlength="240"></label><button class="primary">Krijo checklist</button></form></div>`);
  $('#lifecycleForm').onsubmit = async event => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const employee = Number(values.employee);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.owner || '')) return toast('Vendos email-in e personit përgjegjës.');
    const existing = lifecycleStore().find(entry => entry.employeeKey === lifecyclePersonKey(people[employee]) && entry.kind === values.kind && !entry.completedAt);
    if (existing) return toast('Ky punonjës ka checklist aktive. Hap dhe përditëso checklist-in ekzistues.');
    const item = lcStartCase(employee, values.kind, values.source);
    if (!item) return toast('Checklist nuk u krijua. Kontrollo punonjësin dhe rolin.');
    item.owner = values.owner.trim();
    item.targetDate = values.date;
    item.tasks = lifecycleTemplates[values.kind].map(([key, label, offset]) => ({
      key, label, dueOn: lifecycleAddDays(values.date, offset), done: false, note: '', completedAt: null,
    }));
    log?.(employee, `Checklist ${values.kind === 'onboarding' ? 'hyrjeje' : 'largimi'} u hap`);
    if (!await saved()) return;
    $('#dialog').close();
    lifecycleView();
  };
}

function lifecycleOpen(id) {
  if (!window.NexaWorkspace?.isHr()) return toast('Vetëm HR mund të shohë checklist.');
  const item = lifecycleStore().find(entry => entry.id === id);
  const employeeIndex = item ? lifecycleEmployeeIndex(item) : -1;
  if (!item || employeeIndex < 0) return toast('Checklist ose punonjësi nuk u gjet.');
  modal(`<div class="wideform"><div class="cvsmall">${item.kind === 'onboarding' ? 'HYRJE' : 'LARGIM'} · ${esc(people[employeeIndex].name)}</div><h2>Checklist e punonjësit</h2><p class="details-note">Afati i synuar: ${item.targetDate ? fmt(item.targetDate) : '—'}${item.source ? ` · Burimi: ${esc(item.source)}` : ''}</p>
    <form id="lifecycleEdit"><label>Përgjegjësi (email)<input name="owner" type="email" value="${esc(item.owner || '')}" required maxlength="240"></label>${item.tasks.map((task, index) => `<fieldset class="tr-tasks"><label class="qacheck"><input type="checkbox" data-done="${index}" ${task.done ? 'checked' : ''}> ${esc(task.label)}</label><div class="dformgrid"><label>Afati<input type="date" data-due="${index}" value="${esc(task.dueOn || '')}"></label><label>Shënim<input data-note="${index}" maxlength="240" value="${esc(task.note || '')}" placeholder="Referencë ose shënim i shkurtër"></label></div></fieldset>`).join('')}
      <label>Gjendja<select name="caseState"><option value="open" ${item.completedAt ? '' : 'selected'}>Në proces</option><option value="done" ${item.completedAt ? 'selected' : ''}>Përfunduar</option></select></label><button class="primary">Ruaj checklist</button></form></div>`);
  $('#lifecycleEdit').onsubmit = async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const owner = String(form.elements.owner.value || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(owner)) return toast('Vendos email-in e personit përgjegjës.');
    const requestedDone = form.elements.caseState.value === 'done';
    if (requestedDone && item.tasks.some((task, index) => !form.querySelector(`[data-done="${index}"]`).checked)) return toast('Përfundo ose shëno me arsye çdo detyrë para mbylljes.');
    item.owner = owner;
    item.tasks = item.tasks.map((task, index) => {
      const done = form.querySelector(`[data-done="${index}"]`).checked;
      return {
        ...task,
        done,
        dueOn: form.querySelector(`[data-due="${index}"]`).value || null,
        note: form.querySelector(`[data-note="${index}"]`).value.trim(),
        completedAt: done ? (task.completedAt || new Date().toISOString()) : null,
      };
    });
    item.completedAt = requestedDone || item.tasks.every(task => task.done) ? (item.completedAt || new Date().toISOString()) : null;
    const employee = lifecycleEmployeeIndex(item);
    if (employee >= 0) log(employee, `Checklist ${item.kind === 'onboarding' ? 'hyrjeje' : 'largimi'} u përditësua`);
    if (!await saved()) return;
    $('#dialog').close();
    lifecycleView();
  };
}
