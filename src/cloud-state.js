/* Shared Supabase workspace, authentication bootstrap and role-gated UI. */
(function () {
  const client = window.NexaCloud?.client;
  const roleNames = { admin: 'Administrator', hr: 'Burime njerëzore', manager: 'Epror', employee: 'Punonjës' };
  const emptyWork = () => ({ hours: {}, hires: {}, logs: [], training: {}, runs: {} });
  let version = 0;
  let authSubscription = null;
  let workspaceChannel = null;
  let leaveChannel = null;
  let attendanceChannel = null;
  let saveInFlight = null;
  let refreshInFlight = null;
  let cloudProfile = null;
  let handledUser = '';
  let sessionLoadPromise = null;
  let sessionLoadUser = '';
  let authEpoch = 0;
  let startupDone = false;
  const blobAssets = new WeakMap();
  const dataUrlAssets = new Map();
  const blobCache = new Map();

  const isHr = () => ['admin', 'hr'].includes(cloudProfile?.role);
  const canWrite = () => isHr();
  const isPortal = () => ['employee', 'manager'].includes(cloudProfile?.role);
  const roleLabel = (role) => roleNames[role] || 'Pa rol';
  const escText = (value) => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const localClock = (value) => value ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Tirane', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(value)) : '';

  function initials(name) {
    return String(name || 'NexaHR').trim().split(/\s+/).slice(0, 2).map(part => part[0] || '').join('').toLocaleUpperCase('sq-AL') || 'NX';
  }

  function showAuth(message = '') {
    document.body.classList.remove('authenticated', 'portal-only', 'open');
    const gate = document.querySelector('#authgate');
    if (gate) gate.hidden = false;
    const error = document.querySelector('#autherror');
    if (error) {
      error.textContent = message;
      error.hidden = !message;
    }
    const form = document.querySelector('#authform');
    const button = form?.querySelector('button[type="submit"]');
    if (button) {
      button.disabled = false;
      button.innerHTML = `${I('log-in')} Hyr në llogari`;
    }
    if (form?.elements.password) form.elements.password.value = '';
  }

  function showLoading(message) {
    const error = document.querySelector('#autherror');
    if (error) {
      error.textContent = message;
      error.hidden = false;
    }
  }

  function authErrorMessage(error) {
    const code = String(error?.code || '');
    const message = String(error?.message || '');
    if (code === 'PGRST202' || /could not find the function/i.test(message)) {
      return 'Hyrja u krye, por RPC-ja e NexaHR mungon ose nuk është e sinkronizuar. Rifresko faqen; nëse vazhdon, njofto administratorin (RPC_MISSING).';
    }
    if (code === '42501' || /permission denied|not allowed/i.test(message)) {
      return 'Llogaria u identifikua, por roli nuk ka leje për këtë hapësirë. Kontakto administratorin (ACCESS_DENIED).';
    }
    if (/failed to fetch|network|timeout/i.test(message)) {
      return 'Nuk u lidhëm me cloud-in. Kontrollo lidhjen e internetit dhe provo përsëri (NETWORK_ERROR).';
    }
    if (code === 'PGRST205' || code === '42P01' || /could not find the table|relation .* does not exist/i.test(message)) {
      return 'Mungon një tabelë e skemës cloud. Administratori duhet të kontrollojë migrimet (SCHEMA_MISSING).';
    }
    if (code === 'PGRST204' || code === '42703' || /column .* does not exist/i.test(message)) {
      return 'Mungon një kolonë e skemës cloud. Rifresko faqen; nëse vazhdon, njofto administratorin (COLUMN_MISSING).';
    }
    if (/schema cache/i.test(message)) {
      return 'Skema cloud nuk është sinkronizuar ende. Rifresko faqen ose njofto administratorin (SCHEMA_NOT_SYNCED).';
    }
    return `Hapësira cloud nuk u ngarkua. Provo përsëri ose kontakto administratorin (${code || 'CLOUD_ERROR'}).`;
  }

  // NexaHR server backup. Only the authenticated user JWT goes to Nexa.
  const backupEndpoint = 'https://nwnnvsodfyviegoymazi.supabase.co/functions/v1/nexahr-backup-control';
  let backupBusy = false, backupGeneration = 0;
  function updateBackupNav(){
    let node=document.getElementById('nexa-backup-nav');
    if(cloudProfile?.role!=='admin'){node?.remove();return;}
    if(!node){node=document.createElement('button');node.id='nexa-backup-nav';node.type='button';node.className='navitem';node.innerHTML=I('database')+' Bëj backup tani';node.onclick=()=>openServerBackup(true);document.querySelector('#sidebar .sidebottom')?.prepend(node);}
  }
  async function openServerBackup(start=true){
    if(cloudProfile?.role!=='admin'||backupBusy)return;
    const profileId=cloudProfile.id, generation=++backupGeneration;
    if(start)backupBusy=true;
    modal(`<div class="wideform"><div class="cvsmall">NEXAHR · KOPJE REZERVË</div><h2>Backup në server</h2><p id="nx-backup-message" role="status" aria-live="polite">${start?'Po dërgohet kërkesa…':'Po lexohet gjendja…'}</p><p class="details-note">Ruhet në Cloudflare R2. Pasi pranohet kërkesa, mund ta mbyllësh faqen.</p><button type="button" class="outline" onclick="nexaBackupStatus()">Rifresko gjendjen</button></div>`);
    const el=document.getElementById('nx-backup-message');
    const current=()=>generation===backupGeneration && el?.isConnected && el.closest('dialog')?.open!==false && cloudProfile?.id===profileId;
    const say=text=>{if(current())el.textContent=text};
    const request=async(action,id)=>{const jwt=await window.NexaCloud.getAccessToken();if(!jwt)throw Error('Hyr përsëri si administrator.');const res=await fetch(backupEndpoint,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+jwt},body:JSON.stringify({action,...(id?{id}:{})}),cache:'no-store',signal:AbortSignal.timeout(25000)});const v=await res.json();if(!res.ok)throw Error(({setup:'Butoni pret aktivizimin e lidhjes me serverin e backup-it.',admin:'Vetëm administratori mund ta përdorë.',login:'Sesioni mbaroi. Hyr përsëri.',github:'Nuk u lexua workflow i backup-it. Kontrollo lejen e serverit.',dispatch:'Serveri i ekzekutimit nuk e pranoi kërkesën.',cooldown:'U bë një kërkesë së fundmi. Rifresko gjendjen; mos e nis dy herë.'})[v.error]||'Nuk u konfirmua gjendja. Rifresko pa nisur një kopje tjetër.');return v};
    const show=run=>{if(!run){say('Nuk u gjet ende ndonjë kopje e nisur manualisht.');return false}const prefix='Kopja #'+run.id+' · ';if(run.status==='completed'){say(prefix+(run.conclusion==='success'?'Përfundoi me sukses.':run.conclusion==='cancelled'?'U anulua.':'Nuk përfundoi me sukses. Kontrollo njoftimin e administratorit.'));return false}say(prefix+(run.status==='in_progress'?'Po kryhet në server…':'Në pritje të serverit…'));return true};
    try{let v=await request(start?'start':'status');if(start)backupBusy=false;if(v.accepted&&!v.run){say('Kërkesa u pranua. Gjendja e ekzekutimit ende nuk është konfirmuar.');return}let r=v.run;for(let i=0;current()&&show(r)&&i<240;i++){await new Promise(done=>setTimeout(done,15000));if(!current())return;v=await request('status',r.id);r=v.run;}}
    catch(e){say(e.name==='TimeoutError'?'Përgjigjja vonoi. Rifresko gjendjen para se të provosh përsëri.':e.message)}finally{if(start)backupBusy=false}
  }
  window.nexaServerBackup=()=>openServerBackup(true);
  window.nexaBackupStatus=()=>openServerBackup(false);

  function fillIdentity() {
    updateBackupNav();
    if (!cloudProfile) return;
    const name = cloudProfile.full_name || cloudProfile.email || 'Përdorues';
    const email = cloudProfile.email || '';
    const nameEl = document.querySelector('#currentUserName');
    const roleEl = document.querySelector('#currentUserRole');
    const avatarEl = document.querySelector('#currentUserAvatar');
    const welcomeEl = document.querySelector('#welcomeText');
    if (nameEl) nameEl.textContent = name;
    if (roleEl) roleEl.textContent = roleLabel(cloudProfile.role);
    if (avatarEl) avatarEl.textContent = initials(name);
    if (welcomeEl) welcomeEl.textContent = `Përshëndetje, ${name}. Të dhënat e kësaj hapësire ruhen në Nexa.`;
    if (typeof qaCloud !== 'undefined') {
      qaCloud.user = { id: cloudProfile.id, email };
      qaCloud.role = cloudProfile.role;
      qaCloud.stale = false;
      qaCloud.time = new Date().toLocaleString('sq-AL');
    }
  }

  function mapEmployee(row, departmentName) {
    const typeNames = { 'full-time': 'Me kohë të plotë', 'part-time': 'Me kohë të pjesshme', contract: 'Kontratë', intern: 'Praktikë' };
    return {
      dbId: row.id,
      userId: row.user_id || null,
      employeeCode: row.employee_code || '',
      name: `${row.first_name || ''} ${row.last_name || ''}`.trim(),
      role: row.job_title || '',
      dep: departmentName || '',
      email: row.work_email || '',
      city: row.location || '',
      phone: row.phone || '',
      type: typeNames[row.employment_type] || 'Me kohë të plotë',
      start: row.start_date || new Date().toISOString().slice(0, 10),
      status: row.status || 'active',
      managerId: row.manager_id || null,
      annualLeaveConfigured: row.annual_leave_entitlement_configured === true,
      annualLeaveDays: row.annual_leave_entitlement_configured === true && row.annual_leave_days != null && Number.isFinite(Number(row.annual_leave_days))
        ? Number(row.annual_leave_days)
        : null,
      verifiedStart: false,
    };
  }

  async function queryRows(table, columns = '*') {
    const { data, error } = await client.from(table).select(columns);
    if (error) throw error;
    return data || [];
  }

  async function queryEmployeeRows(columns) {
    const entitlementColumn = 'annual_leave_entitlement_configured';
    try {
      return await queryRows('employees', `${columns},${entitlementColumn}`);
    } catch (error) {
      const message = String(error?.message || '');
      const missingOptionalColumn = ['42703', 'PGRST204'].includes(String(error?.code || '')) ||
        new RegExp(`column .*${entitlementColumn}.* does not exist|${entitlementColumn}.*schema cache`, 'i').test(message);
      if (!missingOptionalColumn) throw error;
      return queryRows('employees', columns);
    }
  }

  async function readCoreData() {
    const [employeeRows, departmentRows, leaveRows, documentRows, applicationRows, openingRows, attendanceRows, payslipRows, announcementRows] = await Promise.all([
      queryEmployeeRows('id,user_id,employee_code,first_name,last_name,work_email,job_title,department_id,manager_id,employment_type,status,location,phone,start_date,annual_leave_days,created_at'),
      queryRows('departments', 'id,name,description,color'),
      queryRows('leave_requests', 'id,employee_id,category,start_date,end_date,days,reason,status,reviewed_by,reviewed_at,created_at'),
      queryRows('employee_documents', 'id,employee_id,title,category,file_name,storage_path,expiry_date,created_at'),
      queryRows('job_applications', 'id,job_id,candidate_name,candidate_email,candidate_phone,notes,status,applied_at,resume_path,resume_name'),
      queryRows('job_openings', 'id,title,department_id,location,employment_type,status,created_at'),
      queryRows('attendance_entries', 'id,employee_id,work_date,check_in,check_out,note,created_at'),
      queryRows('payslips', 'id,employee_id,period_month,period_year,gross_amount,deductions_amount,net_amount,currency,created_by,created_at'),
      queryRows('announcements', 'id,title,body,created_by,created_at,updated_at'),
    ]);
    const departments = new Map(departmentRows.map(d => [d.id, d]));
    const peopleRows = employeeRows.slice().sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || '')));
    const seededPeople = peopleRows.map(row => mapEmployee(row, departments.get(row.department_id)?.name || ''));
    const idxById = new Map(seededPeople.map((p, i) => [p.dbId, i]));
    const requests = leaveRows.map(row => {
      const index = idxById.get(row.employee_id);
      const employeeName = index === undefined ? 'Punonjës i panjohur' : seededPeople[index].name;
      const categories = { vacation: 'Leje vjetore', annual: 'Leje vjetore', personal: 'Leje personale', unpaid: 'Leje pa pagesë', sick: 'Leje mjekësore', parental: 'Leje prindërore', other: 'Tjetër' };
      const statuses = { pending: 'Në pritje', approved: 'Miratuar', rejected: 'Refuzuar' };
      return [employeeName, categories[row.category] || row.category, row.start_date, row.end_date, statuses[row.status] || row.status, index ?? -1, {
        id: row.id,
        reason: row.reason || '',
        reviewed_by: row.reviewed_by || null,
        reviewed_at: row.reviewed_at || null,
        time: row.reviewed_at || row.created_at || '',
      }];
    });
    const documents = [];
    for (const row of documentRows) {
      const emp = idxById.get(row.employee_id);
      if (emp === undefined) continue;
      const categories = { contract: 'Kontratë', certificate: 'Certifikatë', identity: 'Tjetër', other: 'Tjetër', cv: 'CV', payslip: 'Fletëpagë' };
      documents.push({
        dbId: row.id,
        recordSource: 'employee_documents',
        emp,
        name: row.title,
        cat: categories[row.category] || 'Tjetër',
        date: row.created_at?.slice(0, 10) || today,
        expiry: row.expiry_date || null,
        filename: row.file_name || row.title,
        file: row.storage_path ? { __nexa_asset: true, bucket: 'nexahr-hr-files', path: row.storage_path, name: row.file_name || row.title, type: 'application/pdf' } : null,
      });
    }
    const openings = new Map(openingRows.map(row => [row.id, row]));
    const applications = applicationRows.map(row => {
      const opening = openings.get(row.job_id);
      const statuses = { new: 'E re', screening: 'Në shqyrtim', interview: 'Intervistë', completed: 'Përfunduar', hired: 'Punësuar' };
      const document = row.resume_path ? { __nexa_asset: true, bucket: 'nexahr-hr-files', path: row.resume_path, name: row.resume_name || 'CV.pdf', type: 'application/pdf' } : null;
      return {
        dbId: row.id,
        jobId: row.job_id,
        name: row.candidate_name,
        email: row.candidate_email,
        phone: row.candidate_phone,
        notes: row.notes || '',
        role: opening?.title || 'Pozicion i paregjistruar',
        date: row.applied_at?.slice(0, 10) || today,
        stage: statuses[row.status] || row.status,
        filename: row.resume_name || '',
        file: document,
      };
    });
    const hours = {};
    for (const row of attendanceRows) {
      const emp = idxById.get(row.employee_id);
      if (emp === undefined) continue;
      const start = row.check_in ? new Date(row.check_in) : null;
      const end = row.check_out ? new Date(row.check_out) : null;
      const duration = start && end ? Math.max(0, (end.getTime() - start.getTime()) / 3600000) : 0;
      hours[`${emp}:${row.work_date}`] = {
        status: row.note || 'I pranishëm',
        note: row.note || '',
        h: duration,
        paid: 0,
        a: localClock(start),
        b: localClock(end),
        dbId: row.id,
      };
    }
    for (const row of payslipRows) {
      const emp = idxById.get(row.employee_id);
      if (emp === undefined) continue;
      documents.push({
        dbId: row.id,
        emp,
        name: `Fletëpagë ${row.period_year}-${String(row.period_month).padStart(2, '0')}`,
        cat: 'Fletëpagë',
        date: row.created_at?.slice(0, 10) || today,
        filename: `Fletëpagë-${row.period_year}-${String(row.period_month).padStart(2, '0')}.pdf`,
        pay: { gross: Number(row.gross_amount), deductions: Number(row.deductions_amount), net: Number(row.net_amount), currency: row.currency || 'ALL', month: row.period_month, year: row.period_year },
        file: null,
      });
    }
    const events = announcementRows.map((row, i) => [
      'bell', '#3971c9', '#eaf2ff', row.title, row.body, row.created_at ? new Date(row.created_at).toLocaleString('sq-AL') : `Njoftim ${i + 1}`,
    ]);
    const work = emptyWork();
    work.hours = hours;
    return { people: seededPeople, requests, docs: documents, cvs: applications, events, work, openings };
  }

  function resetArray(target, values) {
    if (Array.isArray(target)) target.splice(0, target.length, ...values);
  }

  async function dataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error || new Error('Nuk u lexua skedari.'));
      reader.readAsDataURL(blob);
    });
  }

  async function packAssets(value, key = '', memo = new WeakMap()) {
    if (value == null || typeof value !== 'object' && typeof value !== 'string') return value;
    if (typeof value === 'string') {
      if (!value.startsWith('data:')) return value;
      if (dataUrlAssets.has(value)) return dataUrlAssets.get(value);
      const response = await fetch(value);
      const blob = await response.blob();
      const ref = await window.NexaCloud.uploadAsset(blob);
      ref.name = key || 'foto.jpg';
      dataUrlAssets.set(value, ref);
      return ref;
    }
    if (window.NexaCloud.isAsset(value)) return value;
    if (value instanceof Blob) {
      if (blobAssets.has(value)) return blobAssets.get(value);
      const ref = await window.NexaCloud.uploadAsset(value);
      ref.name = value.name || key || 'skedar';
      blobAssets.set(value, ref);
      return ref;
    }
    if (memo.has(value)) return memo.get(value);
    const out = Array.isArray(value) ? [] : {};
    memo.set(value, out);
    if (Array.isArray(value)) {
      for (let i = 0; i < value.length; i++) out.push(await packAssets(value[i], String(i), memo));
    } else {
      for (const [k, v] of Object.entries(value)) out[k] = await packAssets(v, k, memo);
    }
    return out;
  }

  async function unpackAssets(value, path = '', memo = new WeakMap()) {
    if (value == null || typeof value !== 'object') return value;
    if (window.NexaCloud.isAsset(value)) {
      const id = `${value.bucket || window.NexaCloud.assetBucket}/${value.path}`;
      if (blobCache.has(id)) return blobCache.get(id);
      const blob = await window.NexaCloud.downloadAsset(value);
      const isPhoto = /(^|[.\[])photo(s)?([.\]0-9]|$)/i.test(path) || /(^|\.)photos(\.|$)/i.test(path);
      const restored = isPhoto ? await dataUrl(blob) : new File([blob], value.name || 'skedar', { type: value.type || blob.type || 'application/octet-stream' });
      blobCache.set(id, restored);
      return restored;
    }
    if (memo.has(value)) return memo.get(value);
    const out = Array.isArray(value) ? [] : {};
    memo.set(value, out);
    if (Array.isArray(value)) {
      for (let i = 0; i < value.length; i++) out.push(await unpackAssets(value[i], `${path}[${i}]`, memo));
    } else {
      for (const [k, v] of Object.entries(value)) out[k] = await unpackAssets(v, path ? `${path}.${k}` : k, memo);
    }
    return out;
  }

  function mapCloudRequest(r, idxByDbId) {
    if (!Array.isArray(r)) return null;
    if (!r[6] || typeof r[6] !== 'object') r[6] = {};
    return r;
  }

  function restoreWorkspace(payload) {
    const restored = payload || {};
    const currentExtra = extra;
    const savedExtra = restored.extra && typeof restored.extra === 'object' ? restored.extra : {};
    for (const key of Object.keys(currentExtra)) delete currentExtra[key];
    Object.assign(currentExtra, savedExtra);
    if (!Array.isArray(currentExtra.people)) currentExtra.people = [];
    if (!Array.isArray(currentExtra.docs)) currentExtra.docs = [];
    if (!Array.isArray(currentExtra.cvs)) currentExtra.cvs = [];
    if (!currentExtra.stages || typeof currentExtra.stages !== 'object') currentExtra.stages = {};
    if (!Array.isArray(currentExtra.requests)) currentExtra.requests = [];

    resetArray(people, Array.isArray(restored.people) ? restored.people : []);
    docs = Array.isArray(restored.docs) ? restored.docs : [];
    cvs = Array.isArray(restored.cvs) ? restored.cvs : [];
    requests = Array.isArray(restored.requests) ? restored.requests.map(mapCloudRequest) : [];
    resetArray(events, Array.isArray(restored.events) ? restored.events : []);
    if (restored.work && typeof restored.work === 'object') work = restored.work;
    else work = emptyWork();
    if (typeof staff !== 'undefined') resetArray(staff, people.map(p => [p.name, p.role, p.dep]));
    if (typeof applyLocalHistory === 'function') applyLocalHistory();
    if (typeof setupWork === 'function') setupWork();
  }

  async function loadSavedWorkspace() {
    const data = await window.NexaCloud.rpc('nexahr_workspace_load_v1');
    const payload = data?.payloads?.workspace;
    version = Number(data?.versions?.workspace || 0);
    return payload || null;
  }

  async function loadInitialWorkspace() {
    const core = await readCoreData();
    return {
      schema: 1,
      people: core.people,
      requests: core.requests,
      docs: core.docs,
      cvs: core.cvs,
      events: core.events,
      work: core.work,
      extra: { people: [], docs: [], cvs: [], stages: {}, requests: [] },
    };
  }

  function leaveRowsForSync() {
    return (requests || []).map(r => {
      const i = Number.isInteger(r[5]) ? r[5] : people.findIndex(p => p.name === r[0]);
      const person = people[i];
      const meta = r[6] && typeof r[6] === 'object' ? r[6] : (r[6] = {});
      meta.id ||= crypto.randomUUID();
      if (!person?.dbId) return null;
      const workdays = typeof nexaLeaveDays === 'function'
        ? nexaLeaveDays(r[2], r[3])
        : typeof range === 'function' && typeof weekday === 'function'
          ? range(r[2], r[3]).filter(weekday).length
          : Math.max(1, Math.ceil((Date.parse(r[3]) - Date.parse(r[2])) / 86400000) + 1);
      const statuses = { 'Në pritje': 'pending', 'Miratuar': 'approved', 'Refuzuar': 'rejected' };
      return {
        id: meta.id || crypto.randomUUID(),
        employee_id: person?.dbId || null,
        category: r[1],
        start_date: r[2],
        end_date: r[3],
        days: workdays,
        reason: meta.reason || '',
        status: statuses[r[4]] || r[4],
        reviewed_at: meta.reviewed_at || meta.time || null,
      };
    }).filter(Boolean);
  }

  async function mergeCoreEmployees() {
    if (!isHr()) return false;
    const [employeeRows, departmentRows] = await Promise.all([
      queryEmployeeRows('id,user_id,employee_code,first_name,last_name,work_email,job_title,department_id,manager_id,employment_type,status,location,phone,start_date,annual_leave_days,created_at'),
      queryRows('departments', 'id,name,description,color'),
    ]);
    const departments = new Map(departmentRows.map(d => [d.id, d]));
    let changed = false;
    for (const row of employeeRows) {
      const departmentName = departments.get(row.department_id)?.name || '';
      let person = people.find(p => p.dbId === row.id || String(p.email || '').toLowerCase() === String(row.work_email || '').toLowerCase());
      if (!person) {
        person = mapEmployee(row, departmentName);
        people.push(person);
        changed = true;
      } else {
        const canonical = mapEmployee(row, departmentName);
        for (const [key, value] of Object.entries(canonical)) {
          if (person[key] !== value) {
            person[key] = value;
            changed = true;
          }
        }
      }
    }
    if (typeof staff !== 'undefined') resetArray(staff, people.map(p => [p.name, p.role, p.dep]));
    return changed;
  }

  async function mergeCoreLeaves() {
    if (!isHr()) return false;
    const rows = await queryRows('leave_requests', 'id,employee_id,category,start_date,end_date,days,reason,status,reviewed_by,reviewed_at,created_at');
    const byDbId = new Map(people.map((p, i) => [p.dbId, i]));
    const existingById = new Map(requests.map((r, i) => [r?.[6]?.id, i]).filter(([id]) => id));
    const categoryNames = { annual: 'Leje vjetore', vacation: 'Leje vjetore', personal: 'Leje personale', unpaid: 'Leje pa pagesë', sick: 'Leje mjekësore', parental: 'Leje prindërore', other: 'Tjetër' };
    const statusNames = { pending: 'Në pritje', approved: 'Miratuar', rejected: 'Refuzuar' };
    let changed = false;
    for (const row of rows) {
      const index = byDbId.get(row.employee_id);
      const mapped = [
        index === undefined ? 'Punonjës i panjohur' : people[index].name,
        categoryNames[row.category] || row.category,
        row.start_date,
        row.end_date,
        statusNames[row.status] || row.status,
        index ?? -1,
      ];
      const existingIndex = existingById.get(row.id);
      if (existingIndex === undefined) {
        requests.push([...mapped, { id: row.id, reason: row.reason || '', reviewed_by: row.reviewed_by || null, reviewed_at: row.reviewed_at || null, time: row.reviewed_at || row.created_at || '' }]);
        existingById.set(row.id, requests.length - 1);
        changed = true;
        continue;
      }
      const existing = requests[existingIndex];
      for (let i = 0; i < mapped.length; i++) {
        if (existing[i] !== mapped[i]) { existing[i] = mapped[i]; changed = true; }
      }
      const meta = existing[6] && typeof existing[6] === 'object' ? existing[6] : (existing[6] = {});
      const next = {
        ...meta,
        id: row.id,
        reason: row.reason || '',
        reviewed_by: row.reviewed_by || null,
        reviewed_at: row.reviewed_at || null,
        time: row.reviewed_at || row.created_at || '',
      };
      if (Object.keys(next).some(key => meta[key] !== next[key])) { existing[6] = next; changed = true; }
    }
    return changed;
  }

  async function mergeCoreDocuments() {
    if (!isHr()) return false;
    const rows = await queryRows('employee_documents', 'id,employee_id,title,category,file_name,storage_path,expiry_date,created_at');
    const byDbId = new Map(people.map((p, i) => [p.dbId, i]));
    const labels = { contract: 'Kontratë', certificate: 'Certifikatë', identity: 'Tjetër', other: 'Tjetër', cv: 'CV', payslip: 'Fletëpagë' };
    let changed = false;
    for (const row of rows) {
      const emp = byDbId.get(row.employee_id);
      if (emp === undefined) continue;
      const file = { __nexa_asset: true, bucket: 'nexahr-hr-files', path: row.storage_path, name: row.file_name || row.title, type: 'application/pdf' };
      let doc = docs.find(d => d.dbId === row.id || (d.file && d.file.path === row.storage_path));
      if (doc) {
        Object.assign(doc, { dbId: row.id, recordSource: 'employee_documents', emp, name: row.title, cat: labels[row.category] || 'Tjetër', date: row.created_at?.slice(0, 10) || today, expiry: row.expiry_date || null, filename: row.file_name || row.title, file });
      } else {
        docs.push({ dbId: row.id, recordSource: 'employee_documents', emp, name: row.title, cat: labels[row.category] || 'Tjetër', date: row.created_at?.slice(0, 10) || today, expiry: row.expiry_date || null, filename: row.file_name || row.title, file });
        changed = true;
      }
    }
    return changed;
  }

  function attendanceRowsForSync() {
    const rows = [];
    for (const [key, value] of Object.entries(work?.hours || {})) {
      const match = /^(\d+):(\d{4}-\d{2}-\d{2})$/.exec(key);
      if (!match) continue;
      const person = people[Number(match[1])];
      if (!person?.dbId || !value || typeof value !== 'object') continue;
      if (value.status === 'Mungesë') continue;
      if (!/^\d{2}:\d{2}$/.test(String(value.a || ''))) continue;
      rows.push({
        employee_id: person.dbId,
        work_date: match[2],
        check_in: value.a,
        check_out: /^\d{2}:\d{2}$/.test(String(value.b || '')) ? value.b : null,
        note: String(value.note || '').slice(0, 500),
      });
    }
    return rows;
  }

  async function mergeCoreAttendance() {
    if (!isHr()) return false;
    const rows = await queryRows('attendance_entries', 'id,employee_id,work_date,check_in,check_out,note,created_at');
    const byDbId = new Map(people.map((p, i) => [p.dbId, i]));
    work ||= emptyWork();
    work.hours ||= {};
    let changed = false;
    for (const row of rows) {
      const employee = byDbId.get(row.employee_id);
      if (employee === undefined) continue;
      const key = `${employee}:${row.work_date}`;
      const existing = work.hours[key];
      const start = row.check_in ? new Date(row.check_in) : null;
      const end = row.check_out ? new Date(row.check_out) : null;
      const next = {
        status: row.note || 'I pranishëm',
        note: row.note || '',
        h: start && end ? Math.max(0, (end.getTime() - start.getTime()) / 3600000) : 0,
        paid: 0,
        a: localClock(start),
        b: localClock(end),
        dbId: row.id,
      };
      if (!existing || !existing.dbId || Object.keys(next).some(name => existing[name] !== next[name])) {
        work.hours[key] = next;
        changed = true;
      }
    }
    return changed;
  }

  async function syncCoreEmployees() {
    const [employeeRows, departmentRows] = await Promise.all([
      queryEmployeeRows('id,user_id,employee_code,first_name,last_name,work_email,job_title,department_id,manager_id,employment_type,status,location,phone,start_date,annual_leave_days'),
      queryRows('departments', 'id,name'),
    ]);
    const byId = new Map(employeeRows.map(row => [row.id, row]));
    const byEmail = new Map(employeeRows
      .filter(row => row.work_email)
      .map(row => [String(row.work_email).trim().toLocaleLowerCase('en-US'), row]));
    const departmentIds = new Map(departmentRows.map(row => [String(row.name).trim().toLocaleLowerCase('sq-AL'), row.id]));
    const types = { 'Me kohë të plotë': 'full-time', 'Me kohë të pjesshme': 'part-time', 'Kontratë': 'contract', 'Praktikë': 'intern' };
    for (const person of people) {
      const emailHint = String(person.email || '').trim().toLocaleLowerCase('en-US');
      const existing = (person.dbId ? byId.get(person.dbId) : null) || (emailHint ? byEmail.get(emailHint) : null);
      const name = String(person.name || '').trim();
      const email = String(person.email || existing?.work_email || '').trim().toLocaleLowerCase('en-US');
      if (!name || !email) {
        if (!existing) throw new Error('Çdo punonjës i ri duhet të ketë emër dhe email pune për t’u ruajtur në NexaHR.');
        continue;
      }
      let departmentId = null;
      const departmentName = String(person.dep || '').trim();
      if (departmentName) {
        const departmentKey = departmentName.toLocaleLowerCase('sq-AL');
        departmentId = departmentIds.get(departmentKey) || null;
        if (!departmentId) {
          const { data: created, error } = await client.from('departments')
            .insert({ name: departmentName, description: '', color: '#64748b' })
            .select('id').single();
          if (error) throw error;
          departmentId = created.id;
          departmentIds.set(departmentKey, departmentId);
        }
      }
      const nameParts = name.split(/\s+/);
      const firstName = nameParts.shift() || 'Punonjës';
      const lastName = nameParts.join(' ') || 'NexaHR';
      const row = {
        employee_code: person.employeeCode || existing?.employee_code || `NX-${crypto.randomUUID().replaceAll('-', '').slice(0, 8).toUpperCase()}`,
        first_name: firstName,
        last_name: lastName,
        work_email: email,
        job_title: String(person.role || '').trim() || 'Punonjës',
        department_id: departmentId,
        manager_id: person.managerId || existing?.manager_id || null,
        employment_type: types[person.type] || 'full-time',
        status: ['active', 'on-leave', 'terminated'].includes(person.status) ? person.status : 'active',
        location: String(person.city || ''),
        phone: String(person.phone || ''),
        start_date: person.start || existing?.start_date || today,
        annual_leave_days: person.annualLeaveDays != null ? Number(person.annualLeaveDays) : (existing?.annual_leave_days ?? undefined),
        user_id: person.userId !== undefined ? (person.userId || null) : (existing?.user_id || null),
      };
      let data, error;
      if (existing) {
        const changed = Object.entries(row).some(([key, value]) => (existing[key] ?? null) !== (value ?? null));
        if (!changed) {
          person.employeeCode ||= existing.employee_code || '';
          person.userId = existing.user_id || null;
          continue;
        }
        ({ data, error } = await client.from('employees').update(row).eq('id', existing.id).select('id,employee_code,user_id').single());
      } else {
        ({ data, error } = await client.from('employees').insert(row).select('id,employee_code,user_id').single());
      }
      if (error) throw error;
      if (existing?.work_email) byEmail.delete(String(existing.work_email).trim().toLocaleLowerCase('en-US'));
      person.dbId = data.id;
      person.employeeCode = data.employee_code || row.employee_code;
      person.userId = data.user_id || null;
      const savedRow = { ...row, id: data.id };
      byId.set(data.id, savedRow);
      byEmail.set(email, savedRow);
    }
    if (typeof staff !== 'undefined') resetArray(staff, people.map(p => [p.name, p.role, p.dep]));
  }

  async function syncCoreDocuments() {
    const categories = { 'Kontratë': 'contract', 'Certifikatë': 'certificate', 'CV': 'cv', 'Fletëpagë': 'payslip', 'Dëshmi': 'other', 'Tjetër': 'other' };
    for (const doc of docs) {
      if (doc.recordSource === 'employee_documents' || doc.recordSource === 'payslips' || doc.dbId) continue;
      const person = people[doc.emp];
      if (!person?.dbId || !doc.file) continue;
      const fileName = doc.filename || doc.file.name || `${doc.name || 'dokument'}.pdf`;
      if (!/\.pdf$/i.test(fileName)) continue;
      let fileRef = doc.file;
      if (!window.NexaCloud.isAsset(fileRef) || fileRef.bucket !== 'nexahr-hr-files') {
        const blob = window.NexaCloud.isAsset(fileRef) ? await window.NexaCloud.downloadAsset(fileRef) : fileRef;
        fileRef = await window.NexaCloud.uploadHrFile(blob, fileName);
      }
      const category = categories[doc.cat] || 'other';
      const { data, error } = await client.from('employee_documents').insert({
        employee_id: person.dbId,
        title: String(doc.name || fileName).slice(0, 200),
        category,
        file_name: fileName,
        storage_path: fileRef.path,
        expiry_date: doc.expiry || null,
        uploaded_by: cloudProfile?.id || null,
      }).select('id').single();
      if (error) throw error;
      doc.file = fileRef;
      doc.filename = fileName;
      doc.dbId = data.id;
      doc.recordSource = 'employee_documents';
    }
  }

  async function persist() {
    if (!isHr()) throw new Error('Vetëm llogaritë HR mund të ruajnë hapësirën e përbashkët.');
    if (!cloudProfile || !version && version !== 0) throw new Error('Hapësira nuk është ngarkuar ende.');
    if (saveInFlight) return saveInFlight;
    saveInFlight = (async () => {
      const manifest = await window.NexaCloud.rpc('nexahr_workspace_manifest_v1');
      if (Number(manifest?.workspace || 0) !== version) {
        throw Object.assign(new Error('Një përdorues tjetër ndryshoi të dhënat.'), { code: '40001' });
      }
      await syncCoreEmployees();
      await syncCoreDocuments();
      const leaveSync = leaveRowsForSync();
      const attendanceSync = attendanceRowsForSync();
      const state = {
        schema: 1,
        people: people,
        docs: docs,
        cvs: cvs,
        requests: requests,
        events: events,
        work: work || emptyWork(),
        extra: extra,
      };
      const payload = await packAssets(state);
      const nextVersions = await window.NexaCloud.rpc('nexahr_workspace_save_v1', {
        p_patch: { workspace: payload, leave_sync: leaveSync, attendance_sync: attendanceSync },
        p_expected: { workspace: version },
      });
      version = Number(nextVersions?.workspace || version + 1);
      return true;
    })().catch(async (error) => {
      if (error?.code === '40001' || /u ndryshuan nga një përdorues tjetër/i.test(error?.message || '')) {
        try {
          await refreshWorkspace(true);
          throw new Error('Një përdorues tjetër ndryshoi të dhënat. U ngarkua gjendja e fundit; kontrollo dhe provo përsëri.');
        } catch (refreshError) {
          if (refreshError.message?.startsWith('Një përdorues tjetër')) throw refreshError;
          throw new Error('U zbulua një ndryshim nga një përdorues tjetër. Rifresko faqen para se të provosh përsëri.');
        }
      }
      throw error;
    }).finally(() => { saveInFlight = null; });
    return saveInFlight;
  }

  async function refreshWorkspace(force = false) {
    if (!isHr() || refreshInFlight) return refreshInFlight;
    refreshInFlight = (async () => {
      const payload = await loadSavedWorkspace();
      if (payload) {
        const hydrated = await unpackAssets(payload);
        restoreWorkspace(hydrated);
        await mergeCoreEmployees();
        await mergeCoreLeaves();
        await mergeCoreDocuments();
        await mergeCoreAttendance();
      } else if (force) {
        version = 0;
        restoreWorkspace(await loadInitialWorkspace());
      }
      return payload;
    })().finally(() => { refreshInFlight = null; });
    return refreshInFlight;
  }

  function rerenderCurrent() {
    if (!document.body.classList.contains('authenticated') || !isHr() || document.querySelector('#dialog')?.open) return;
    if (current === sections?.[0]) {
      renderKpi?.();
      syncHome?.();
    } else if (current) {
      route(current);
    }
  }

  function removeChannels() {
    if (workspaceChannel) window.NexaCloud.removeChannel(workspaceChannel).catch(() => {});
    if (leaveChannel) window.NexaCloud.removeChannel(leaveChannel).catch(() => {});
    if (attendanceChannel) window.NexaCloud.removeChannel(attendanceChannel).catch(() => {});
    workspaceChannel = leaveChannel = attendanceChannel = null;
  }

  function subscribeWorkspace() {
    removeChannels();
    if (!isHr()) return;
    workspaceChannel = window.NexaCloud.subscribeWorkspace(async (change) => {
      const row = change?.new || change?.record || change?.payload?.new;
      if (!row || row.scope !== 'workspace' || Number(row.revision) <= version) return;
      try {
        await refreshWorkspace();
        rerenderCurrent();
        toast('U morën ndryshimet e fundit nga ekipi.');
      } catch (error) {
        console.error('Nuk u rifreskua hapësira e përbashkët.', error);
      }
    });
    leaveChannel = window.NexaCloud.subscribeLeaves(async () => {
      try {
        await mergeCoreLeaves();
        rerenderCurrent();
      } catch (error) {
        console.error('Nuk u rifreskua regjistri i lejeve.', error);
      }
    });
    attendanceChannel = window.NexaCloud.subscribeAttendance(async () => {
      try {
        await mergeCoreAttendance();
        rerenderCurrent();
      } catch (error) {
        console.error('Nuk u rifreskua regjistri i prezencës.', error);
      }
    });
  }

  async function showWorkspace(session, nextProfile) {
    const epoch = ++authEpoch;
    handledUser = session.user.id;
    cloudProfile = nextProfile;
    fillIdentity();
    if (!isHr() && !isPortal()) {
      showAuth('Roli i llogarisë nuk ka leje për NexaHR. Kontakto administratorin.');
      await window.NexaCloud.signOut().catch(() => {});
      return;
    }
    if (typeof refreshLeaveCalendar === 'function') await refreshLeaveCalendar(true);
    if (isPortal()) {
      document.body.classList.add('authenticated', 'portal-only');
      document.querySelector('#authgate')?.setAttribute('hidden', '');
      removeChannels();
      if (typeof pwView === 'function') route(pwPage || 'Puna ime');
      else showAuth('Portali personal nuk është gati. Rifresko faqen.');
      return;
    }

    document.body.classList.remove('authenticated', 'portal-only');
    showLoading('Duke ngarkuar hapësirën e përbashkët…');
    try {
      const saved = await loadSavedWorkspace();
      if (epoch !== authEpoch) return;
      if (saved) {
        restoreWorkspace(await unpackAssets(saved));
        const addedEmployees = await mergeCoreEmployees();
        const addedLeaves = await mergeCoreLeaves();
        const addedDocuments = await mergeCoreDocuments();
        const addedAttendance = await mergeCoreAttendance();
        if (addedEmployees || addedLeaves || addedDocuments || addedAttendance) await persist();
      } else {
        restoreWorkspace(await loadInitialWorkspace());
        await persist();
      }
      if (epoch !== authEpoch) return;
      if (typeof setupWork === 'function') setupWork();
      if (typeof initHomePeriod === 'function') initHomePeriod();
      document.body.classList.add('authenticated');
      document.body.classList.remove('portal-only');
      document.querySelector('#authgate')?.setAttribute('hidden', '');
      fillIdentity();
      if (typeof route === 'function') route(sections[0]);
      subscribeWorkspace();
      const error = document.querySelector('#autherror');
      if (error) error.hidden = true;
    } catch (error) {
      console.error('Nuk u ngarkua NexaHR.', error);
      document.body.classList.remove('authenticated', 'portal-only');
      showAuth(authErrorMessage(error));
    }
  }

  async function sessionProfile(session) {
    if (!session?.user?.id) {
      ++authEpoch;
      handledUser = '';
      sessionLoadUser = '';
      sessionLoadPromise = null;
      cloudProfile = null;
      updateBackupNav();
      removeChannels();
      showAuth();
      return;
    }
    const userId = session.user.id;
    if (handledUser === userId && document.body.classList.contains('authenticated')) return;
    if (sessionLoadPromise && sessionLoadUser === userId) return sessionLoadPromise;
    sessionLoadUser = userId;
    sessionLoadPromise = (async () => {
      const { data, error } = await client.from('profiles').select('id,email,full_name,role').eq('id', userId).maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('Profili i llogarisë nuk u gjet. Kontakto administratorin.');
      await showWorkspace(session, data);
    })();
    try {
      await sessionLoadPromise;
    } finally {
      if (sessionLoadUser === userId) {
        sessionLoadUser = '';
        sessionLoadPromise = null;
      }
    }
  }

  async function signIn(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('button[type="submit"]');
    const error = document.querySelector('#autherror');
    const email = String(form.elements.email?.value || '').trim();
    const password = String(form.elements.password?.value || '');
    if (!email || !password) return;
    if (button) {
      button.disabled = true;
      button.textContent = 'Duke hyrë…';
    }
    if (error) error.hidden = true;
    const { data, error: authError } = await window.NexaCloud.signIn(email, password);
    if (authError) {
      showAuth('Emaili ose fjalëkalimi nuk është i saktë, ose llogaria nuk është konfirmuar.');
      return;
    }
    form.elements.password.value = '';
    try {
      await sessionProfile(data.session);
    } catch (profileError) {
      console.error('Hyrja u krye, por profili cloud dështoi.', profileError);
      showAuth(authErrorMessage(profileError));
    }
  }

  async function logout() {
    removeChannels();
    cloudProfile = null;
    updateBackupNav();
    handledUser = '';
    version = 0;
    document.body.classList.remove('authenticated', 'portal-only');
    showAuth();
    const { error } = await window.NexaCloud.signOut();
    if (error) showAuth('Sesioni u mbyll në këtë pajisje, por nuk u konfirmua nga serveri.');
  }

  function accountModal() {
    if (!cloudProfile) return;
    modal(`<div class="wideform"><div class="cvsmall">LLOGARIA E AUTENTIKUAR</div><h2>${escText(cloudProfile.full_name || cloudProfile.email)}</h2>${row('Email', cloudProfile.email || '—', roleLabel(cloudProfile.role))}<p class="details-note">Rolet dhe lejet zbatohen nga databaza, jo vetëm nga ndërfaqja.</p>${cloudProfile.role === 'admin' ? '<button class="primary" type="button" onclick="nexaManageUsers()">Menaxho rolet</button><button class="primary" type="button" onclick="nexaServerBackup()">Bëj backup tani</button><button class="outline" type="button" onclick="nexaBackupStatus()">Gjendja e backup-it manual</button>' : ''}${isHr() ? '<button class="outline" type="button" onclick="nexaRunDiagnostics()">Kontrollo cloud-in</button><button class="outline" type="button" onclick="nexaAuditLog()">Regjistri i auditimit</button><button class="outline" type="button" onclick="leaveCalendarSettings()">Kalendar festash</button><button class="outline" type="button" onclick="leaveEntitlementSettings()">Entitlement i lejes</button>' : ''}<button class="outline" type="button" onclick="nexaLogout()">${I('log-out')} Dil nga NexaHR</button></div>`);
  }

  async function manageUsers() {
    if (cloudProfile?.role !== 'admin') return toast('Vetëm administratori mund të ndryshojë rolet.');
    modal('<div class="wideform"><div class="cvsmall">KONTROLLI I QASJES</div><h2>Përdoruesit dhe rolet</h2><p>Llogaritë e reja krijohen në Supabase Auth. Këtu caktohet roli i profilit.</p><div id="roleRows" class="limitedlist">Duke ngarkuar…</div><p class="details-note">Mos cakto rolin HR ose administrator pa autorizim nga organizata.</p></div>');
    try {
      const [users, employeeResult] = await Promise.all([
        window.NexaCloud.rpc('nexahr_admin_list_profiles_v1'),
        client.from('employees').select('id,user_id,employee_code,first_name,last_name').order('employee_code'),
      ]);
      if (employeeResult.error) throw employeeResult.error;
      const employees = employeeResult.data || [];
      const box = document.querySelector('#roleRows');
      if (!box) return;
      const employeeOptions = user => {
        const linked = employees.find(employee => employee.user_id === user.id)?.id || '';
        return `<option value="">Pa kartelë punonjësi</option>` + employees.map(employee => {
          const label = `${employee.employee_code || employee.id} · ${employee.first_name} ${employee.last_name}`.trim();
          const occupied = employee.user_id && employee.user_id !== user.id;
          return `<option value="${escText(employee.id)}" ${employee.id === linked ? 'selected' : ''} ${occupied ? 'disabled' : ''}>${escText(label)}${occupied ? ' · e lidhur' : ''}</option>`;
        }).join('');
      };
      box.innerHTML = users.map(user => `<div class="row"><div><strong>${escText(user.full_name || user.email)}</strong><small>${escText(user.email || '')}</small></div><label class="role-select">Roli<select aria-label="Roli për ${escText(user.email || user.id)}" onchange="nexaSetRole('${escText(user.id)}',this.value)">${['admin', 'hr', 'manager', 'employee'].map(role => `<option value="${role}" ${user.role === role ? 'selected' : ''}>${roleNames[role]}</option>`).join('')}</select></label><label class="role-select">Kartela<select aria-label="Kartela për ${escText(user.email || user.id)}" onchange="nexaLinkEmployee('${escText(user.id)}',this.value)">${employeeOptions(user)}</select></label></div>`).join('') || '<p>Nuk ka profile në sistem.</p>';
    } catch (error) {
      const box = document.querySelector('#roleRows');
      if (box) box.textContent = `Përdoruesit nuk u ngarkuan. ${authErrorMessage(error)}`;
    }
  }

  async function setRole(userId, role) {
    if (cloudProfile?.role !== 'admin') return toast('Vetëm administratori mund të ndryshojë rolet.');
    try {
      await window.NexaCloud.rpc('nexahr_admin_set_profile_role_v1', { p_user_id: userId, p_role: role });
      toast('Roli u përditësua në databazë.');
      await manageUsers();
    } catch (error) {
      toast(`Roli nuk u ndryshua. ${authErrorMessage(error)}`);
      await manageUsers();
    }
  }

  async function linkEmployee(userId, employeeId) {
    if (cloudProfile?.role !== 'admin') return toast('Vetëm administratori mund të lidhë llogari me kartela.');
    try {
      await window.NexaCloud.rpc('nexahr_admin_link_employee_v1', { p_user_id: userId, p_employee_id: employeeId || null });
      await refreshWorkspace(true);
      rerenderCurrent();
      toast('Lidhja e llogarisë me kartelën u ruajt.');
      await manageUsers();
    } catch (error) {
      toast(`Lidhja nuk u ruajt. ${authErrorMessage(error)}`);
      await manageUsers();
    }
  }

  function init() {
    if (startupDone || !client) return;
    startupDone = true;
    const form = document.querySelector('#authform');
    if (form) form.addEventListener('submit', signIn);
    window.NexaCloudErrors = { friendly: authErrorMessage };
    window.NexaWorkspace = {
      get profile() { return cloudProfile; },
      get revision() { return version; },
      isHr,
      canWrite,
      isPortal,
      persist,
      boot: () => refreshWorkspace(true),
      refresh: () => refreshWorkspace(),
      logout,
    };
    window.nexaLogout = logout;
    window.nexaAccount = accountModal;
    window.nexaManageUsers = manageUsers;
    window.nexaSetRole = setRole;
    window.nexaLinkEmployee = linkEmployee;
    window.nexaBoot = init;
    window.nexaInitSession = sessionProfile;
    initHomePeriod = function initHomePeriod() {
      const todayEl = document.querySelector('#todayLabel span');
      if (todayEl) todayEl.textContent = new Intl.DateTimeFormat('sq-AL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
      const monthSelect = document.querySelector('#month');
      if (monthSelect) {
        const now = new Date();
        const months = Array.from({ length: 3 }, (_, i) => new Date(now.getFullYear(), now.getMonth() - i, 1));
        monthSelect.innerHTML = months.map(d => `<option value="${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}">${new Intl.DateTimeFormat('sq-AL', { month: 'long', year: 'numeric' }).format(d)}</option>`).join('');
      }
    };

    authSubscription = window.NexaCloud.onAuthStateChange((_event, session) => {
      Promise.resolve().then(() => sessionProfile(session)).catch(error => {
        console.error('Nuk u lexua sesioni NexaHR.', error);
        showAuth(authErrorMessage(error));
      });
    });
    window.NexaCloud.getSession().then(session => sessionProfile(session)).catch(error => {
      console.error('Nuk u inicializua sesioni NexaHR.', error);
      showAuth('Nuk u lidh me Supabase. Kontrollo konfigurimin dhe provo përsëri.');
    });
  }

  window.nexaBoot = init;
})();
