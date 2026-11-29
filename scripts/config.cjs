// Public client configuration, not a service credential. Override only as a pair.
if (!process.env.SUPABASE_URL && !process.env.SUPABASE_PUBLISHABLE_KEY) {
  process.env.SUPABASE_URL='https://nwnnvsodfyviegoymazi.supabase.co';
  process.env.SUPABASE_PUBLISHABLE_KEY='sb_publishable_Q1RXuXCSegsg3vjkcc0G1g_GHvpo_8k';
}
const u=process.env.SUPABASE_URL||'', k=process.env.SUPABASE_PUBLISHABLE_KEY||'';
if(!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(u)||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(k)) throw Error('Vendos SUPABASE_URL dhe SUPABASE_PUBLISHABLE_KEY te Variables. Lejohet vetëm Publishable key.');
