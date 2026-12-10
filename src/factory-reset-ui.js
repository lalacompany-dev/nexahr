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
      .nx-factory-reset{max-width:780px}.nx-factory-reset label{display:block!important;margin:0 0 14px!important;font-size:14px!important;font-weight:600!important;color:#273550!important}
      .nx-factory-reset input[type=text]{display:block!important;box-sizing:border-box!important;width:100%!important;min-height:46px!important;margin:7px 0 0!important;padding:10px 12px!important;border:1px solid #cbd5e1!important;border-radius:9px!important;background:#fff!important;color:#17243a!important;font:inherit!important;font-weight:400!important}
      .nx-factory-reset .nx-warning{padding:13px 15px;border:1px solid #f2c184;border-radius:10px;background:#fff7ed;color:#743c08;margin:14px 0}
      .nx-factory-reset .nx-stop{padding:13px 15px;border:1px solid #e7b4b4;border-radius:10px;background:#fff1f1;color:#7a2525;margin:14px 0}
      .nx-factory-reset .row{gap:12px;flex-wrap:wrap}.nx-factory-reset button:disabled{opacity:.55;cursor:not-allowed}
      .nx-factory-reset .nx-danger{background:#a92c27!important;border-color:#a92c27!important;color:#fff!important}
    </style>
    <div class="wideform nx-factory-reset">
      <div class="cvsmall">NEXAHR · ADMINISTRIM I KUJDESHËM</div>
      <h2>Reset to factory</h2>
      <p id="nx-reset-message" role="status" aria-live="polite">Asnjë e dhënë nuk është ndryshuar. Fillimisht krijohet një backup i ri.</p>
      <div class="nx-stop"><strong>Veprim shkatërrues:</strong> reset-i fshin kartelat e punonjësve, departamentet, prezencën, lejet, pagat, rekrutimin, njoftimet, dokumentet, ftesat, workspace-in/komentet dhe profilet jo-admin. Pasi fshihet, rikuperimi kërkon rikthimin e backup-it.</div>
      <div class="nx-warning"><strong>Do të ruhen:</strong> llogaritë Supabase Auth, të gjitha profilet admin, cilësimet ekzistuese të workspace-it, skema/RLS, porta private e miratimit dhe kopjet në Cloudflare R2. Auth nuk fshihet. Profilet jo-admin hiqen; llogaritë e tyre Auth mbeten, por pa profil NexaHR nuk mund të hyjnë në aplikacion.</div>
      <div class="nx-warning"><strong>Rendi i sigurisë:</strong> kërkohet backup i plotë e i suksesshëm; nëse ai dështon ose të dhënat live nuk përputhen me snapshot-in, reset-i ndalet. Mbaji përdoruesit jashtë ndryshimeve deri në mbylljen e workflow-it. Pasi backup-i kalon, duhet konfirmim i dytë i veçantë dhe të shkruhet ${PHRASE}. Snapshot me 0 dokumente Storage lejohet vetëm pasi backup-i verifikohet; gjatë rikthimit ai do të fshijë objektet aktuale në të dy bucket-at.</div>
      <p id="nx-reset-backup-result" class="details-note" hidden></p>
      <div class="row">
        <button class="primary" id="nx-reset-backup" type="button">Krijo backup para resetit</button>
        <button class="outline" id="nx-reset-check-backup" type="button">Kontrollo backup-in e fundit</button>
      </div>
      <div id="nx-reset-final" hidden>
        <label><input id="nx-reset-understood" type="checkbox"> E kuptoj: të dhënat HR do të fshihen, ndërsa llogaritë Auth, profili admin dhe cilësimet bazë ruhen.</label>
        <label for="nx-reset-confirm">Për konfirmimin e dytë, shkruaj ${PHRASE}<input id="nx-reset-confirm" type="text" autocomplete="off" spellcheck="false"></label>
        <div class="row"><button class="primary nx-danger" id="nx-reset-start" type="button" disabled>Fshi të dhënat e Nexa-s</button></div>
      </div>
      <div class="row"><button class="outline" id="nx-reset-refresh" type="button">Rifresko statusin</button></div>
    </div>`);

    const message = document.getElementById('nx-reset-message');
    const backupResult = document.getElementById('nx-reset-backup-result');
    const backupButton = document.getElementById('nx-reset-backup');
    const checkBackupButton = document.getElementById('nx-reset-check-backup');
    const finalPanel = document.getElementById('nx-reset-final');
    const understood = document.getElementById('nx-reset-understood');
    const confirm = document.getElementById('nx-reset-confirm');
    const startButton = document.getElementById('nx-reset-start');
    const refreshButton = document.getElementById('nx-reset-refresh');

    const current = () => generation === resetGeneration && message?.isConnected && message.closest('dialog')?.open !== false && profile()?.id === profileId;
    const say = text => { if (current()) message.textContent = text; };
    const sync = () => {
      if (!current()) return;
      backupButton.disabled = resetBusy;
      checkBackupButton.disabled = resetBusy;
      refreshButton.disabled = resetBusy;
      if (startButton) startButton.disabled = resetBusy || state.phase !== 'backup_success' || !understood.checked || confirm.value !== PHRASE;
      if (startButton && resetBusy) startButton.textContent = state.phase === 'resetting' ? 'Reset-i po kryhet…' : 'Po dërgohet…';
      else if (startButton) startButton.textContent = 'Fshi të dhënat e Nexa-s';
    };
    const showBackupSuccess = run => {
      state.backupId = String(run.id || '');
      state.phase = 'backup_success';
      finalPanel.hidden = false;
      backupResult.hidden = false;
      backupResult.textContent = `Backup-i #${state.backupId} përfundoi me sukses më ${resetDate(run.time)}. Reset-i nuk ka nisur. Kontrollo përmbledhjen e run-it në GitHub; pas kësaj jep konfirmimin e dytë.`;
      say('Backup-i i detyrueshëm kaloi. Ende nuk është fshirë asgjë.');
      sync();
    };
    const showBackupFailure = run => {
      state.backupId = '';
      state.phase = 'backup_failed';
      finalPanel.hidden = true;
      backupResult.hidden = false;
      backupResult.textContent = `Backup-i #${String(run?.id || '')} nuk përfundoi me sukses. Reset-i është i bllokuar.`;
      say('Backup-i dështoi ose u anulua. Asnjë reset nuk është nisur. Kontrollo GitHub Actions.');
      sync();
    };
    const renderResetRun = run => {
      if (!run) { say('Nuk u gjet ende ekzekutim resetimi.'); return false; }
      state.resetId = String(run.id || '');
      const prefix = `Reset #${state.resetId} · `;
      if (run.status === 'completed') {
        if (run.conclusion === 'success') {
          state.phase = 'reset_done';
          say(prefix + 'përfundoi me sukses. Llogaritë Auth, profili admin, cilësimet bazë dhe kopjet në R2 u ruajtën.');
        } else if (run.conclusion === 'cancelled') {
          state.phase = 'reset_uncertain';
          say(prefix + 'u anulua. Kontrollo Summary për ROLLBACK_SUCCEEDED/ROLLBACK_FAILED para çdo tentative tjetër.');
        } else {
          state.phase = 'reset_uncertain';
          say(prefix + 'dështoi. Mos e nis përsëri derisa Summary të konfirmojë rollback-un dhe gjendjen live.');
        }
        return false;
      }
      state.phase = 'resetting';
      say(prefix + (run.status === 'in_progress' ? 'po kryhet në server…' : 'në radhë…'));
      return true;
    };
    const checkBackup = async (id = '') => {
      const data = await request(backupEndpoint, { action: 'status', ...(id ? { id } : {}) });
      if (!current()) return false;
      const run = data.run;
      if (!run) { say('Nuk u gjet backup manual i nisur. Shtyp “Krijo backup para resetit”.'); return false; }
      if (run.status === 'completed') {
        if (run.conclusion === 'success') showBackupSuccess(run);
        else showBackupFailure(run);
        return false;
      }
      state.backupId = String(run.id || '');
      state.phase = 'backing_up';
      say(`Backup-i #${state.backupId} ${run.status === 'in_progress' ? 'po kryhet në server…' : 'është në radhë…'}`);
      return true;
    };
    const pollBackup = async (id = '') => {
      for (let i = 0; current() && i < 240; i++) {
        if (i > 0) await wait(15000);
        if (!current()) return;
        const running = await checkBackup(id);
        if (!running) return;
      }
      if (current()) say('Backup-i vazhdon në server. Shtyp “Rifresko statusin”; reset-i mbetet i bllokuar deri në sukses.');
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
      if (current()) say('Paneli ndaloi kontrollin automatik. Reset-i vazhdon në server; shtyp “Rifresko statusin”.');
    };

    backupButton.addEventListener('click', async () => {
      if (!current() || profile()?.role !== 'admin' || resetBusy) return;
      resetBusy = true;
      state.phase = 'starting_backup';
      finalPanel.hidden = true;
      backupResult.hidden = true;
      say('Po kërkohet backup i ri nga serveri. Reset-i nuk nis nëse backup-i nuk përfundon me sukses…');
      sync();
      try {
        const data = await request(backupEndpoint, { action: 'start' });
        if (!current()) return;
        if (data.run?.id) state.backupId = String(data.run.id);
        say(data.run?.id ? `Backup-i #${state.backupId} u nis; po pritet verifikimi…` : 'Kërkesa për backup u pranua; po lexohet statusi…');
        await pollBackup(state.backupId);
      } catch (error) {
        say(error.name === 'TimeoutError' ? 'Kërkesa vonoi. Rifresko statusin; mos nis një veprim të dytë pa kontroll.' : error.message);
      } finally { resetBusy = false; sync(); }
    });

    checkBackupButton.addEventListener('click', async () => {
      if (!current() || profile()?.role !== 'admin' || resetBusy) return;
      resetBusy = true;
      state.phase = 'checking_backup';
      say('Po verifikohet backup-i më i fundit. Serveri pranon vetëm një kopje të freskët e të suksesshme.');
      sync();
      try {
        if (await checkBackup(state.backupId)) await pollBackup(state.backupId);
      } catch (error) { say(error.name === 'TimeoutError' ? 'Kontrolli vonoi. Shtyp “Rifresko statusin”.' : error.message); }
      finally { resetBusy = false; sync(); }
    });

    const startReset = async () => {
      if (!current() || profile()?.role !== 'admin' || resetBusy) return;
      if (state.phase !== 'backup_success' || !state.backupId || !understood.checked || confirm.value !== PHRASE) {
        say('Reset-i mbetet i bllokuar: kërkohet backup i suksesshëm, kutia e konfirmimit dhe fraza e saktë.');
        return;
      }
      resetBusy = true;
      state.phase = 'starting_reset';
      sync();
      say('Po verifikohet backup-i i freskët dhe autorizimi admin. Fshirja nis vetëm nëse serveri i pranon të gjitha kontrollet…');
      try {
        const data = await request(resetEndpoint, { action: 'start', backup_id: state.backupId, confirm: PHRASE });
        if (!current()) return;
        if (data.run?.id) state.resetId = String(data.run.id);
        say(data.already_running ? 'Ekziston një reset tjetër në proces. Po lexohet statusi…' : 'Kërkesa u pranua; po lexohet statusi nga serveri…');
        await pollReset(state.resetId);
      } catch (error) {
        if (error.code === 'active') {
          try { await checkReset(); await pollReset(state.resetId); }
          catch (statusError) { say(statusError.message || 'Reset-i aktiv nuk u verifikua; rifresko statusin.'); }
        } else {
          say(error.name === 'TimeoutError' ? 'Përgjigjja vonoi. Rifresko statusin para se të bësh ndonjë veprim tjetër.' : error.message);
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
