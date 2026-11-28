const u=process.env.SUPABASE_URL||'', k=process.env.SUPABASE_PUBLISHABLE_KEY||'';
if(!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(u)||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(k)) throw Error('Vendos SUPABASE_URL dhe SUPABASE_PUBLISHABLE_KEY te Variables. Lejohet vetëm Publishable key.');
