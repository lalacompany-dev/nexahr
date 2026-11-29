/* Admin/HR diagnostics and read-only access to the append-only audit trail. */
function cloudDiagnosticResult(error) {
  const code = String(error?.code || '');
  const message = String(error?.message || '');
  if (code === '42501') return { label: 'Roli nuk ka leje (RLS)', code };
  if (code === 'PGRST202' || /could not find the function/i.test(message)) return { label: 'RPC mungon ose nuk është sinkronizuar', code };
  if (code === 'PGRST205' || code === '42P01' || /could not find the table|relation .* does not exist/i.test(message)) return { label: 'Tabela/migrimi nuk është instaluar', code };
  if (code === 'PGRST204' || code === '42703' || /column .* does not exist/i.test(message)) return { label: 'Kolona/migrimi nuk është instaluar', code };
  if (/fetch|network|timeout/i.test(message)) return { label: 'Lidhja me shërbimin dështoi', code };
  if (/schema cache/i.test(message)) return { label: 'Schema cache nuk është rifreskuar', code };
  return { label: 'Kontrolli dështoi', code };
}

async function nexaRunDiagnostics() {
  if (!window.NexaWorkspace?.isHr()) return toast('Diagnostika e cloud-it është vetëm për HR.');
  modal(`<div class="wideform"><div class="cvsmall">KONTROLL I SIGURT · VETËM LEXIM</div><h2>Diagnostika e NexaHR</h2><p class="details-note">Ky kontroll nuk ndryshon të dhëna. Kontrollon qasjen e sesionit dhe integrimet; leximi nuk dëshmon vetë izolimin e rreshtave nga RLS dhe listimi nuk provon privatësinë e bucket-it.</p><div id="nexaDiagnosticsRows" class="limitedlist">Po kontrollohen shërbimet…</div></div>`);
  const client = window.NexaCloud.client;
  const checks = [
    ['Profili dhe sesioni', async () => {
      const profile = window.NexaWorkspace.profile;
      if (!profile?.id) throw Object.assign(new Error('No active profile'), { code: 'NO_PROFILE' });
      const { data, error } = await client.from('profiles').select('id,role').eq('id', profile.id).maybeSingle();
      if (error) throw error;
      if (!data || data.id !== profile.id) throw Object.assign(new Error('Profile mismatch'), { code: 'PROFILE_MISSING' });
    }],
    ['RPC e hapësirës së përbashkët', async () => { await window.NexaCloud.rpc('nexahr_workspace_load_v1'); }],
    ['Manifesti dhe revision-i', async () => { await window.NexaCloud.rpc('nexahr_workspace_manifest_v1'); }],
    ['Leximi i punonjësve me rolin aktual', async () => {
      const { error } = await client.from('employees').select('id', { count: 'exact', head: true }).limit(1);
      if (error) throw error;
    }],
    ['Kalendar festash i kompanisë', async () => {
      const { error } = await client.from('nexahr_company_holidays_v1').select('holiday_date', { count: 'exact', head: true }).limit(1);
      if (error) throw error;
    }],
    ['Regjistri i auditimit', async () => {
      const { error } = await client.from('nexahr_audit_events_v1').select('id', { count: 'exact', head: true }).limit(1);
      if (error) throw error;
    }],
    ['Listimi i skedarëve workspace me sesionin aktual', async () => {
      const { error } = await client.storage.from('nexahr-workspace-assets').list('', { limit: 1 });
      if (error) throw error;
    }],
  ];
  const results = await Promise.all(checks.map(async ([label, check]) => {
    try { await check(); return { label, ok: true, detail: 'Gati', code: '' }; }
    catch (error) { const result = cloudDiagnosticResult(error); return { label, ok: false, detail: result.label, code: result.code }; }
  }));
  const target = document.querySelector('#nexaDiagnosticsRows');
  if (target) target.innerHTML = results.map(result => `<div class="row"><div><strong>${result.ok ? '✓' : '!' } ${esc(result.label)}</strong><small>${esc(result.detail)}</small></div><span class="tag">${result.ok ? 'Gati' : 'Kontrollo'}</span>${result.code ? `<small class="diagnostic-code">${esc(result.code)}</small>` : ''}</div>`).join('') +
    `<p class="details-note">${results.every(result => result.ok) ? 'Kontrollet teknike kaluan. Kjo nuk zëvendëson testet e roleve, backup/PITR ose provën e rikthimit.' : 'Një ose më shumë kontrolle kërkojnë veprim. Njofto administratorin me emrin dhe kodin e kontrollit; mos dërgo fjalëkalime.'}</p>`;
}

async function nexaAuditLog() {
  if (!window.NexaWorkspace?.isHr()) return toast('Regjistri i auditimit është vetëm për HR.');
  modal(`<div class="wideform"><div class="cvsmall">HISTORIK I PANDRYSHUESHËM</div><h2>Regjistri i auditimit</h2><p class="details-note">Shfaqen aktori, koha, objekti dhe fushat e ndryshuara; vlerat personale ose përmbajtja e dokumenteve nuk kopjohen në audit.</p><div id="nexaAuditRows">Po lexohet regjistri…</div></div>`);
  try {
    const { data, error } = await window.NexaCloud.client.from('nexahr_audit_events_v1')
      .select('id,occurred_at,actor_id,action,entity,entity_id,changed_fields,scope')
      .order('occurred_at', { ascending: false }).limit(100);
    if (error) throw error;
    const rows = (data || []).map(event => `<tr><td>${esc(new Date(event.occurred_at).toLocaleString('sq-AL'))}</td><td>${esc(String(event.actor_id || 'Sistem').slice(0, 12))}</td><td>${esc(event.action)}</td><td>${esc(event.entity)} · ${esc(String(event.entity_id || '').slice(0, 12))}</td><td>${esc((event.changed_fields || []).join(', ') || '—')}</td><td>${esc(event.scope || '—')}</td></tr>`).join('');
    const target = document.querySelector('#nexaAuditRows');
    if (target) target.innerHTML = table(['Koha','Aktori','Veprimi','Objekti','Fushat','Moduli'], rows) + `<p class="details-note">${(data || []).length} ngjarje të fundit. Regjistri nuk ruan vlerat e vjetra/të reja, arsyet e lejeve, pagat ose përmbajtjen e skedarëve.</p>`;
  } catch (error) {
    const result = cloudDiagnosticResult(error);
    const target = document.querySelector('#nexaAuditRows');
    if (target) target.innerHTML = `<p class="qawarn">${esc(result.label)}${result.code ? ` · ${esc(result.code)}` : ''}. Apliko migrimin e auditimit vetëm pas shqyrtimit dhe verifikimit të backup-it.</p>`;
  }
}

window.nexaRunDiagnostics = nexaRunDiagnostics;
window.nexaAuditLog = nexaAuditLog;
