// Admin-only NexaHR factory reset UI. The server and one-use OIDC gate are authoritative.
(() => {
  const backupEndpoint = 'https://nwnnvsodfyviegoymazi.supabase.co/functions/v1/nexahr-backup-control';
  const resetEndpoint = 'https://nwnnvsodfyviegoymazi.supabase.co/functions/v1/nexahr-factory-reset-control';
  const PHRASE = 'RESET_NEXA_LIVE';
  let resetBusy = false;
  let resetGeneration = 0;

  const profile = () => window.NexaWorkspace?.profile || null;
  const resetErrors = {
    setup: 'Shërbimi i resetimit nuk është gati. Njofto administratorin e sistemit.',
    admin: 'Vetëm administratori i Nexa-s mund ta përdorë.',
    login: 'Sesioni mbaroi. Hyr përsëri si administrator.',
    github: 'Nuk u verifikua workflow-i në server. Provo përsëri më vonë.',
    dispatch: 'Serveri nuk e pranoi kërkesën për reset.',
    approval: 'Autorizimi njëpërdorimësh për reset nuk u krijua.',
    backup: 'Backup-i i freskët nuk u gjet ose nuk është më i pranueshëm. Krijo një backup të ri.',
    no_backup: 'Reset-i u ndal: nuk ka backup të plotë e të suksesshëm.',
    stale_backup: 'Backup-i është më i vjetër se afati i sigurisë. Krijo një të ri.',
    confirm: 'Konfirmimi i resetit nuk u pranua.',
    active: 'Ka një reset tjetër në proces. Kontrollo statusin; mos e nis dy herë.',
    unconfirmed: 'Gjendja nuk u konfirmua. Rifresko statusin para çdo veprimi tjetër.',
  };

  async function request(endpoint, payload) {
    const jwt = await window.NexaCloud.getAccessToken();
    if (!jwt) throw new Error(resetErrors.login);
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + jwt },
      body: JSON.stringify(payload),
      cache: 'no-store',
      signal: AbortSignal.timeout(30000),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(resetErrors[data.error] || 'Kërkesa nuk u konfirmua. Rifresko statusin.');
      error.code = data.error || 'unknown';
      throw error;
    }
    return data;
  }

  function resetDate(value) {
    try {
      return new Intl.DateTimeFormat('sq-AL', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Tirane' }).format(new Date(value));
    } catch {
      return 'datë e panjohur';
    }
  }

  function wait(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

  function openFactoryReset() {
    const initialProfile = profile();
    if (initialProfile?.role !== 'admin' || resetBusy) return;
    const profileId = initialProfile.id;
    const generation = ++resetGeneration;
    const state = { phase: 'ready', backupId: '', resetId: '' };

    modal(`<style>
      .nx-factory-reset{max-width:780px}
      .nx-factory-reset label{display:block!important;margin:0 0 14px!important;font-size:14px!important;font-weight:600!important;color:#273550!important}
      .nx-factory-reset input[type=text]{display:block!important;box-sizing:border-box!important;width:100%!important;min-height:46px!important;margin:7px 0 0!important;padding:10px 12px!important;border:1px solid #cbd5e1!important;border-radius:9px!important;background:#fff!important;color:#17243a!important;font:inherit!important;font-weight:400!important}
      .nx-factory-reset .nx-lead{margin:0 0 14px!important;color:#65748e!important}
      .nx-factory-reset .nx-summary{display:grid;gap:8px;margin:14px 0;padding:13px 15px;border:1px solid #e2e8f0;border-radius:10px;background:#f8fafc;color:#3c4c65}
      .nx-factory-reset .nx-summary-line{margin:0!important;line-height:1.45}
      .nx-factory-reset .nx-summary-line strong{display:inline-block;min-width:68px;color:#1e2b42}
      .nx-factory-reset .nx-irreversible{margin:10px 0 16px!important;color:#65748e!important;font-size:13px!important;line-height:1.45}
      .nx-factory-reset .nx-steps{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:15px 0 10px}
      .nx-factory-reset .nx-step{padding:8px 10px;border:1px solid #e2e8f0;border-radius:999px;background:#f8fafc;color:#69778e;text-align:center;font-size:13px;font-weight:700}
      .nx-factory-reset .nx-step.is-current{border-color:#b8c8eb;background:#eef3ff;color:#284b91}
      .nx-factory-reset .nx-step.is-done{border-color:#b9dfc5;background:#effaf2;color:#25623a}
      .nx-factory-reset .nx-status{margin:10px 0 8px!important;color:#33445e!important;min-height:22px}
      .nx-factory-reset .nx-result{margin:8px 0 12px!important;padding:10px 12px;border:1px solid #cfe5d5;border-radius:9px;background:#f3faf5;color:#245738}
      .nx-factory-reset .nx-check{display:flex!important;align-items:flex-start;gap:10px;margin:14px 0!important;line-height:1.45}
      .nx-factory-reset .nx-check input{flex:0 0 auto;width:18px;height:18px;margin:2px 0 0!important}
      .nx-factory-reset .nx-phrase{margin-top:10px!important}
      .nx-factory-reset .nx-phrase code{font-size:13px;color:#33445e}
      .nx-factory-reset .row{gap:10px;flex-wrap:wrap}
      .nx-factory-reset button:disabled{opacity:.55;cursor:not-allowed}
      .nx-factory-reset .nx-danger{background:#a92c27!important;border-color:#a92c27!important;color:#fff!important}
      .nx-factory-reset .nx-refresh{font-size:13px!important}
      @media(max-width:520px){.nx-factory-reset .nx-steps{grid-template-columns:1fr}.nx-factory-reset .nx-summary-line strong{min-width:62px}}
    </style>
    <div class="wideform nx-factory-reset">
      <div class="cvsmall">NEXAHR · ADMIN</div>
      <h2>Reset NexaHR</h2>
      <p class="nx-lead">Pastro të dhënat e punës, ruaj hyrjen e adminit.</p>
      <div class="nx-summary" aria-label="Çfarë fshihet dhe çfarë ruhet">
        <p class="nx-summary-line"><strong>Fshihen</strong> të dhënat HR/workspace, ftesat, komentet dhe skedarët në të dy bucket-at Storage.</p>
        <p class="nx-summary-line"><strong>Ruhen</strong> profilet admin, cilësimet dhe llogaritë Auth. Manageri mbetet pa profil NexaHR, ndaj nuk hyn dot.</p>
      </div>
      <p class="nx-irreversible"><strong>Fshirja është e përhershme.</strong> Së pari krijohet backup; asgjë nuk fshihet gjatë këtij hapi.</p>
      <div class="nx-steps" aria-label="Dy hapa">
        <span id="nx-reset-step-backup" class="nx-step is-current">1 · Backup</span>
        <span id="nx-reset-step-confirm" class="nx-step">2 · Konfirmo resetin</span>
      </div>
      <p id="nx-reset-message" class="nx-status" role="status" aria-live="polite">Hapi 1 nga 2: krijo backup-in e ri.</p>
      <p id="nx-reset-backup-result" class="nx-result" hidden></p>
      <div class="row">
        <button class="primary" id="nx-reset-backup" type="button">Krijo backup dhe vazhdo</button>
        <button class="outline nx-refresh" id="nx-reset-refresh" type="button">Kontrollo statusin</button>
      </div>
      <div id="nx-reset-final" hidden>
        <label class="nx-check"><input id="nx-reset-understood" type="checkbox"> E kuptoj: të dhënat HR/workspace dhe skedarët fshihen; admini mbetet me qasje, ndërsa manageri jo.</label>
        <label class="nx-phrase" for="nx-reset-confirm">Shkruaj frazën <code>${PHRASE}</code><input id="nx-reset-confirm" type="text" autocomplete="off" spellcheck="false"></label>
        <div class="row"><button class="primary nx-danger" id="nx-reset-start" type="button" disabled>Fshi të dhënat tani</button></div>
      </div>
    </div>`);

    const message = document.getElementById('nx-reset-message');
    const backupResult = document.getElementById('nx-reset-backup-result');
    const backupButton = document.getElementById('nx-reset-backup');
    const finalPanel = document.getElementById('nx-reset-final');
    const understood = document.getElementById('nx-reset-understood');
    const confirm = document.getElementById('nx-reset-confirm');
    const startButton = document.getElementById('nx-reset-start');
    const refreshButton = document.getElementById('nx-reset-refresh');
    const backupStep = document.getElementById('nx-reset-step-backup');
    const confirmStep = document.getElementById('nx-reset-step-confirm');

    const current = () => generation === resetGeneration && message?.isConnected && message.closest('dialog')?.open !== false && profile()?.id === profileId;
    const say = text => { if (current()) message.textContent = text; };
    const updateSteps = () => {
      if (!current()) return;
      const backupDone = ['backup_success', 'starting_reset', 'resetting', 'reset_uncertain', 'reset_done'].includes(state.phase);
      const resetStarted = ['starting_reset', 'resetting', 'reset_uncertain'].includes(state.phase);
      backupStep.classList.toggle('is-done', backupDone);
      backupStep.classList.toggle('is-current', !backupDone);
      confirmStep.classList.toggle('is-current', state.phase === 'backup_success' || resetStarted);
      confirmStep.classList.toggle('is-done', state.phase === 'reset_done');
    };
    const sync = () => {
      if (!current()) return;
      backupButton.disabled = resetBusy;
      refreshButton.disabled = resetBusy;
      if (startButton) startButton.disabled = resetBusy || state.phase !== 'backup_success' || !understood.checked || confirm.value !== PHRASE;
      if (startButton && resetBusy) startButton.textContent = state.phase === 'resetting' ? 'Reset-i po kryhet…' : 'Po dërgohet…';
      else if (startButton) startButton.textContent = 'Fshi të dhënat tani';
      updateSteps();
    };
    const showBackupSuccess = run => {
      state.backupId = String(run.id || '');
      state.phase = 'backup_success';
      finalPanel.hidden = false;
      backupResult.hidden = false;
      backupResult.textContent = `Backup-i #${state.backupId} u verifikua me sukses më ${resetDate(run.time)}. Asgjë nuk është fshirë.`;
      say('Backup-i kaloi. Plotëso konfirmimin e fundit për të vazhduar.');
      sync();
    };
    const showBackupFailure = run => {
      state.backupId = '';
      state.phase = 'backup_failed';
      finalPanel.hidden = true;
      backupResult.hidden = false;
      backupResult.textContent = `Backup-i #${String(run?.id || '')} nuk përfundoi me sukses. Reset-i mbetet i bllokuar.`;
      say('Backup-i dështoi. Asnjë reset nuk është nisur. Kontrollo statusin ose provo përsëri.');
      sync();
    };
    const renderResetRun = run => {
      if (!run) { say('Nuk u gjet ekzekutim resetimi. Kontrollo statusin ose krijo backup-in.'); return false; }
      state.resetId = String(run.id || '');
      const prefix = `Reset #${state.resetId} · `;
      if (run.status === 'completed') {
        if (run.conclusion === 'success') {
          state.phase = 'reset_done';
          say(prefix + 'përfundoi. Admini, cilësimet dhe kopjet e backup-it u ruajtën.');
        } else if (run.conclusion === 'cancelled') {
          state.phase = 'reset_uncertain';
          say(prefix + 'u anulua. Kontrollo raportin e rikthimit para çdo tentative tjetër.');
        } else {
          state.phase = 'reset_uncertain';
          say(prefix + 'dështoi. Mos e nis përsëri pa konfirmuar gjendjen dhe rikthimin.');
        }
        sync();
        return false;
      }
      state.phase = 'resetting';
      say(prefix + (run.status === 'in_progress' ? 'po kryhet…' : 'është në radhë…'));
      sync();
      return true;
    };
    const checkBackup = async (id = '') => {
      const data = await request(backupEndpoint, { action: 'status', ...(id ? { id } : {}) });
      if (!current()) return false;
      const run = data.run;
      if (!run) {
        state.backupId = '';
        state.phase = 'ready';
        finalPanel.hidden = true;
        backupResult.hidden = true;
        say('Nuk u gjet backup i ri. Shtyp “Krijo backup dhe vazhdo”.');
        sync();
        return false;
      }
      if (run.status === 'completed') {
        if (run.conclusion === 'success') showBackupSuccess(run);
        else showBackupFailure(run);
        return false;
      }
      state.backupId = String(run.id || '');
      state.phase = 'backing_up';
      finalPanel.hidden = true;
      backupResult.hidden = true;
      say(`Backup-i #${state.backupId} ${run.status === 'in_progress' ? 'po kryhet…' : 'është në radhë…'}`);
      sync();
      return true;
    };
    const pollBackup = async (id = '') => {
      for (let i = 0; current() && i < 240; i++) {
        if (i > 0) await wait(15000);
        if (!current()) return;
        const running = await checkBackup(id);
        if (!running) return;
      }
      if (current()) say('Backup-i vazhdon. Shtyp “Kontrollo statusin”; reset-i mbetet i bllokuar deri në sukses.');
    };
    const checkReset = async (id = '') => {
      const payload = id ? { action: 'status', id } : { action: 'current' };
      const data = await request(resetEndpoint, payload);
      if (!current()) return false;
      return renderResetRun(data.run);
    };
    const pollReset = async (id = '') => {
      for (let i = 0; current() && i < 480; i++) {
        if (i > 0) await wait(15000);
        if (!current()) return;
        if (!(await checkReset(id))) return;
      }
      if (current()) say('Reset-i vazhdon në server. Shtyp “Kontrollo statusin” për ta rifreskuar.');
    };

    backupButton.addEventListener('click', async () => {
      if (!current() || profile()?.role !== 'admin' || resetBusy) return;
      resetBusy = true;
      state.phase = 'starting_backup';
      finalPanel.hidden = true;
      backupResult.hidden = true;
      say('Po krijohet backup-i i ri. Reset-i nuk nis pa sukses.');
      sync();
      try {
        const data = await request(backupEndpoint, { action: 'start' });
        if (!current()) return;
        if (data.run?.id) state.backupId = String(data.run.id);
        say(data.run?.id ? `Backup-i #${state.backupId} u nis; po verifikohet…` : 'Backup-i u kërkua; po verifikohet…');
        await pollBackup(state.backupId);
      } catch (error) {
        say(error.name === 'TimeoutError' ? 'Kërkesa vonoi. Kontrollo statusin para se të provosh sërish.' : error.message);
      } finally { resetBusy = false; sync(); }
    });

    const startReset = async () => {
      if (!current() || profile()?.role !== 'admin' || resetBusy) return;
      if (state.phase !== 'backup_success' || !state.backupId || !understood.checked || confirm.value !== PHRASE) {
        say('Për të vazhduar: backup i suksesshëm, kutia e shënuar dhe fraza e saktë.');
        return;
      }
      resetBusy = true;
      state.phase = 'starting_reset';
      sync();
      say('Po verifikohet backup-i dhe autorizimi. Reset-i nis vetëm pasi serveri t’i pranojë kontrollet.');
      try {
        const data = await request(resetEndpoint, { action: 'start', backup_id: state.backupId, confirm: PHRASE });
        if (!current()) return;
        if (data.run?.id) state.resetId = String(data.run.id);
        say(data.already_running ? 'Ekziston një reset në proces. Po kontrollohet…' : 'Kërkesa u pranua; po kontrollohet…');
        await pollReset(state.resetId);
      } catch (error) {
        if (error.code === 'active') {
          try { await checkReset(); await pollReset(state.resetId); }
          catch (statusError) { state.phase = 'reset_uncertain'; say(statusError.message || 'Statusi nuk u verifikua. Kontrollo statusin para çdo veprimi tjetër.'); }
        } else {
          say(error.name === 'TimeoutError' ? 'Përgjigjja vonoi. Kontrollo statusin para çdo tentative tjetër.' : error.message);
        }
      } finally { resetBusy = false; sync(); }
    };
    startButton.addEventListener('click', startReset);
    understood.addEventListener('change', sync);
    confirm.addEventListener('input', sync);
    refreshButton.addEventListener('click', async () => {
      if (!current() || resetBusy) return;
      resetBusy = true;
      sync();
      try {
        if (state.phase === 'starting_reset' || state.phase === 'resetting' || state.phase === 'reset_uncertain' || state.phase === 'reset_done') {
          if (await checkReset(state.resetId)) await pollReset(state.resetId);
        } else if (state.phase === 'backup_success') {
          await checkBackup(state.backupId);
        } else if (state.backupId || state.phase === 'backing_up') {
          if (await checkBackup(state.backupId)) await pollBackup(state.backupId);
        } else {
          try { if (await checkReset()) await pollReset(); }
          catch (error) { if (error.code === 'no_run') await checkBackup(); else throw error; }
        }
      } catch (error) {
        say(error.name === 'TimeoutError' ? 'Kontrolli vonoi. Provo sërish.' : error.message);
      } finally { resetBusy = false; sync(); }
    });

    sync();
  }

  window.nexaFactoryReset = openFactoryReset;
})();
