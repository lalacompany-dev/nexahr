  // NexaHR live restore. Server-side role check and one-use approval are authoritative.
  const restoreEndpoint = 'https://nwnnvsodfyviegoymazi.supabase.co/functions/v1/nexahr-restore-control';
  const EMPTY_STORAGE_PHRASE = 'RESTORE_ZERO_STORAGE_NEXA_LIVE';
  const RESTORE_NOTES_CONFIRMED = true;
  const getRestoreProfile = () => window.NexaWorkspace?.profile || null;
  let restoreBusy = false, restoreGeneration = 0, restoreStatusRunId = '';
  const restoreErrors = {
    setup: 'Shërbimi i rikthimit nuk është gati. Njofto administratorin e sistemit.',
    admin: 'Vetëm administratori i Nexa-s mund ta përdorë.',
    login: 'Sesioni mbaroi. Hyr përsëri si administrator.',
    github: 'Nuk u lexuan kopjet e serverit. Provo përsëri më vonë.',
    dispatch: 'Serveri nuk e pranoi kërkesën për rikthim.',
    approval: 'Nuk u krijua autorizimi njëpërdorimësh për këtë rikthim.',
    approval_service: 'Autorizimi i rikthimit nuk u verifikua. Asnjë rikthim nuk është konfirmuar.',
    clarify_notes: 'Nisja është bllokuar derisa të sqarohet çfarë duhet bërë me “shënimet nga sistemi”.',
    no_backup: 'Nuk ka kopje të suksesshme për rikthim.',
    backup: 'Kopja e zgjedhur nuk u gjet më. Rifresko listën.',
    confirm: 'Konfirmimi i rikthimit nuk u pranua.',
    confirm_empty_storage: 'Mungon konfirmimi i dytë për snapshot-in me 0 objekte Storage.',
    origin: 'Kërkesa erdhi nga një origjinë e palejuar.',
    unconfirmed: 'Gjendja nuk u konfirmua. Rifresko para se të bësh ndonjë veprim tjetër.',
    no_run: 'Nuk ka ende ekzekutim rikthimi.',
  };
  function updateRestoreNav() {
    let node = document.getElementById('nexa-restore-nav');
    if (getRestoreProfile()?.role !== 'admin') { node?.remove(); return; }
    if (!node) {
      node = document.createElement('button');
      node.id = 'nexa-restore-nav';
      node.type = 'button';
      node.className = 'navitem';
      node.innerHTML = I('database') + ' Rikthe kopje';
      node.onclick = () => openServerRestore();
      document.querySelector('#sidebar .sidebottom')?.prepend(node);
    }
  }
  async function restoreCall(payload) {
    const jwt = await window.NexaCloud.getAccessToken();
    if (!jwt) throw new Error(restoreErrors.login);
    const res = await fetch(restoreEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + jwt },
      body: JSON.stringify(payload),
      cache: 'no-store',
      signal: AbortSignal.timeout(30000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const error = new Error(restoreErrors[data.error] || 'Kërkesa nuk u konfirmua. Provo përsëri.');
      error.code = data.error || 'unknown';
      throw error;
    }
    return data;
  }
  function restoreDate(value) {
    try { return new Intl.DateTimeFormat('sq-AL', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Tirane' }).format(new Date(value)); }
    catch { return 'datë e panjohur'; }
  }
  function renderRestoreRun(run, say) {
    if (!run) { say('Nuk ka ende ekzekutim rikthimi.'); return false; }
    const prefix = 'Rikthimi #' + run.id + ' · ';
    if (run.status === 'completed') {
      if (run.conclusion === 'success') say(prefix + 'Përfundoi me sukses. Auth nuk është përfshirë.');
      else if (run.conclusion === 'cancelled') say(prefix + 'U anulua. Nëse kishte nisur faza live, gjendja duhet verifikuar para një tentative tjetër.');
      else say(prefix + 'Dështoi. Kontrollo gjendjen live dhe kopjen para rikthimit para çdo tentative tjetër.');
      return false;
    }
    say(prefix + (run.status === 'in_progress' ? 'Po kryhet në server… mund të zgjasë.' : 'Në radhë të serverit…'));
    return true;
  }
  async function openServerRestore() {
    const profile = getRestoreProfile();
    if (profile?.role !== 'admin' || restoreBusy) return;
    const profileId = profile.id, generation = ++restoreGeneration;
    restoreStatusRunId = '';
    modal(`<style>.nx-restore-form{max-width:760px}.nx-restore-form label{display:block!important;margin:0 0 14px!important;font-size:14px!important;font-weight:600!important;color:#273550!important}.nx-restore-form select,.nx-restore-form input[type=text]{display:block!important;box-sizing:border-box!important;width:100%!important;min-height:46px!important;margin:7px 0 0!important;padding:10px 12px!important;border:1px solid #cbd5e1!important;border-radius:9px!important;background:#fff!important;color:#17243a!important;font:inherit!important;font-weight:400!important}.nx-restore-form .nx-warning{padding:13px 15px;border:1px solid #f2c184;border-radius:10px;background:#fff7ed;color:#743c08;margin:14px 0}.nx-restore-form .nx-blocked{padding:13px 15px;border:1px solid #e7b4b4;border-radius:10px;background:#fff1f1;color:#7a2525;margin:14px 0}.nx-restore-form .row{gap:12px;flex-wrap:wrap}.nx-restore-form button:disabled{opacity:.55;cursor:not-allowed}</style><div class="wideform nx-restore-form"><div class="cvsmall">NEXAHR · RIKTHIM I SIGURT</div><h2>Rikthe nga kopja rezervë</h2><p id="nx-restore-message" role="status" aria-live="polite">Po ngarkohet lista e kopjeve…</p><label for="nx-restore-snapshot">Zgjidh kopjen e suksesshme<select id="nx-restore-snapshot" disabled><option value="">Po ngarkohet…</option></select></label><div class="nx-warning"><strong>Çfarë zëvendësohet:</strong> të dhënat e 13 tabelave dhe dokumentet në dy bucket-at Supabase Storage. Llogaritë Supabase Auth nuk preken. Para çdo shkrimi workflow verifikon manifestin, hash-et dhe arkivat, si dhe krijon një kopje të gjendjes live.</div><div class="nx-warning"><strong>Paralajmërim për 0 objekte Storage:</strong> një kopje e plotë, e verifikuar, me 0 objekte lejohet. Në atë rast rikthimi do të fshijë të gjitha objektet aktuale në të dy bucket-at Storage. Numri merret nga manifesti i verifikuar në server. Për siguri, paneli kërkon edhe frazën e dytë më poshtë; workflow-i e zbaton si kusht kur manifesti tregon 0. Para çdo shkrimi krijohet backup sigurie live.</div><div class="nx-blocked" id="nx-restore-notes-block">Rikthimi është i bllokuar: <code>nexahr_workspace_state_v1</code> ruan gjendjen e workspace-it dhe mund të përmbajë shënime nga sistemi. Sqaroni nëse ato duhen ruajtur apo zëvendësuar para se të aktivizohet ekzekutimi.</div><label><input id="nx-restore-understood" type="checkbox" disabled> E kuptoj që do të zëvendësohen të dhënat live dhe dokumentet e zgjedhura; Auth përjashtohet.</label><label for="nx-restore-confirm">Për konfirmim të qartë, shkruaj RESTORE_NEXA_LIVE<input id="nx-restore-confirm" type="text" autocomplete="off" spellcheck="false" disabled></label><label for="nx-restore-empty-confirm">Për konfirmimin e veçantë të snapshot-it me 0 objekte, shkruaj RESTORE_ZERO_STORAGE_NEXA_LIVE<input id="nx-restore-empty-confirm" type="text" autocomplete="off" spellcheck="false" disabled></label><div class="row"><button class="primary" id="nx-restore-start" type="button" disabled>Rikthimi është i bllokuar</button><button class="outline" id="nx-restore-refresh" type="button">Rifresko gjendjen</button></div></div>`);
    const message = document.getElementById('nx-restore-message');
    const select = document.getElementById('nx-restore-snapshot');
    const start = document.getElementById('nx-restore-start');
    const understood = document.getElementById('nx-restore-understood');
    const confirm = document.getElementById('nx-restore-confirm');
    const emptyConfirm = document.getElementById('nx-restore-empty-confirm');
    const refresh = document.getElementById('nx-restore-refresh');
    const notesBlock = document.getElementById('nx-restore-notes-block');
    if (RESTORE_NOTES_CONFIRMED) {
      if (notesBlock) {
        notesBlock.classList.remove('nx-blocked');
        notesBlock.classList.add('nx-warning');
        notesBlock.textContent = 'Sipas konfirmimit tënd, snapshot-i do të zëvendësojë edhe gjendjen dhe komentet e ruajtura në nexahr_workspace_state_v1.';
      }
      if (understood) understood.disabled = false;
      if (confirm) confirm.disabled = false;
      if (emptyConfirm) emptyConfirm.disabled = false;
    }
    const current = () => generation === restoreGeneration && message?.isConnected && message.closest('dialog')?.open !== false && getRestoreProfile()?.id === profileId;
    const say = text => { if (current()) message.textContent = text; };
    const sync = () => {
      if (start) start.disabled = !RESTORE_NOTES_CONFIRMED || !select?.value || !understood?.checked || confirm?.value !== 'RESTORE_NEXA_LIVE' || emptyConfirm?.value !== EMPTY_STORAGE_PHRASE || restoreBusy;
      if (start && RESTORE_NOTES_CONFIRMED) start.textContent = restoreBusy ? 'Po dërgohet…' : 'Rikthe në Nexa live';
    };
    const statusCheck = async () => {
      if (!current()) return;
      try {
        const result = restoreStatusRunId
          ? await restoreCall({ action: 'status', id: restoreStatusRunId })
          : await restoreCall({ action: 'current' });
        if (!current()) return;
        if (result.run?.id) restoreStatusRunId = String(result.run.id);
        return renderRestoreRun(result.run, say);
      } catch (error) {
        if (error.code === 'no_run') { say('Nuk ka ende ekzekutim rikthimi.'); return false; }
        throw error;
      }
    };
    const poll = async () => {
      for (let i = 0; current() && i < 960; i++) {
        if (i > 0) await new Promise(done => setTimeout(done, Math.min(15000 + i * 5000, 60000)));
        if (!current()) return;
        try { if (!(await statusCheck())) return; }
        catch (error) { say(error.name === 'TimeoutError' ? 'Kontrolli i statusit vonoi. Shtyp “Rifresko gjendjen”.' : error.message); return; }
      }
      if (current()) say('Paneli ndaloi kontrollin automatik; ekzekutimi vazhdon në server. Shtyp “Rifresko gjendjen” për statusin.');
    };
    const load = async () => {
      try {
        const data = await restoreCall({ action: 'list' });
        if (!current()) return;
        select.replaceChildren();
        const placeholder = document.createElement('option');
        placeholder.value = '';
        placeholder.textContent = data.runs?.length ? 'Zgjidh kopjen…' : 'Nuk ka kopje të suksesshme';
        select.append(placeholder);
        for (const run of data.runs || []) {
          const option = document.createElement('option');
          option.value = String(run.id) + '|' + String(run.attempt);
          option.textContent = restoreDate(run.time) + ' · ' + (run.source === 'automatic' ? 'automatike' : 'manuale') + ' · #' + String(run.id);
          select.append(option);
        }
        select.disabled = !data.runs?.length;
        say(data.runs?.length ? 'Kopjet vijnë nga backup-i i serverit. Zgjidh një të suksesshme.' : 'Nuk ka ende kopje të përfunduara me sukses.');
        if (!data.runs?.length) return;
        await statusCheck();
      } catch (error) { say(error.name === 'TimeoutError' ? 'Përgjigjja vonoi. Provo përsëri.' : error.message); }
    };
    const startRestore = async () => {
      if (!current() || getRestoreProfile()?.role !== 'admin' || restoreBusy) return;
      if (!RESTORE_NOTES_CONFIRMED) { say(restoreErrors.clarify_notes); return; }
      if (!understood.checked || confirm.value !== 'RESTORE_NEXA_LIVE' || emptyConfirm.value !== EMPTY_STORAGE_PHRASE) { say('Plotëso konfirmimin e përgjithshëm dhe frazën e veçantë për 0 objekte Storage para nisjes.'); return; }
      const [backup_id, backup_attempt] = select.value.split('|');
      if (!backup_id || !backup_attempt) { say('Zgjidh një kopje rezervë.'); return; }
      restoreBusy = true; sync();
      say('Po kërkohet rikthim i konfirmuar. Serveri mbron gjendjen live dhe verifikon manifestin, hash-et dhe të dy arkivat; nëse snapshot-i ka 0 objekte, kontrollon edhe frazën e dytë…');
      try {
        const result = await restoreCall({ action: 'start', backup_id, backup_attempt, confirm: 'RESTORE_NEXA_LIVE', confirm_empty_storage: EMPTY_STORAGE_PHRASE });
        if (!current()) return;
        if (result.run?.id) restoreStatusRunId = String(result.run.id);
        say(result.already_running ? 'Ka një rikthim tjetër në proces. Po lexohet statusi…' : 'Kërkesa u pranua; po lexohet statusi nga serveri…');
        await poll();
      } catch (error) {
        say(error.name === 'TimeoutError' ? 'Përgjigjja vonoi. Rifresko gjendjen para se të bësh ndonjë veprim tjetër.' : error.message);
      } finally { restoreBusy = false; sync(); }
    };
    select?.addEventListener('change', sync);
    understood?.addEventListener('change', sync);
    confirm?.addEventListener('input', sync);
    emptyConfirm?.addEventListener('input', sync);
    start?.addEventListener('click', startRestore);
    refresh?.addEventListener('click', async () => {
      refresh.disabled = true;
      try { if (await statusCheck()) await poll(); }
      catch (error) { say(error.name === 'TimeoutError' ? 'Kontrolli vonoi. Provo përsëri.' : error.message); }
      finally { if (current()) refresh.disabled = false; }
    });
    window.nexaRestoreStatus = () => statusCheck().then(active => active && poll()).catch(error => say(error.message));
    sync();
    await load();
  }
  window.nexaUpdateRestoreNav = updateRestoreNav;
  window.nexaServerRestore = () => openServerRestore();
