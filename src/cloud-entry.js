import { createClient } from '@supabase/supabase-js';

const client = createClient(__SUPABASE_URL__, __SUPABASE_PUBLISHABLE_KEY__, {
  auth: {
    autoRefreshToken: true,
    detectSessionInUrl: true,
    persistSession: true,
    storageKey: 'nexahr-auth-v1',
  },
  realtime: { params: { eventsPerSecond: 5 } },
});

const assetBucket = 'nexahr-workspace-assets';
const safeName = (name) => String(name || 'file').normalize('NFKD').replace(/[^\w.-]+/g, '-').slice(-100);

window.NexaCloud = {
  client,
  assetBucket,
  getSession: async () => {
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    return data.session;
  },
  getAccessToken: async () => (await client.auth.getSession()).data.session?.access_token || '',
  signIn: (email, password) => client.auth.signInWithPassword({ email, password }),
  signOut: () => client.auth.signOut({ scope: 'local' }),
  onAuthStateChange: (callback) => client.auth.onAuthStateChange(callback),
  rpc: async (name, params = {}) => {
    const { data, error } = await client.rpc(name, params);
    if (error) throw error;
    return data;
  },
  isAsset: (value) => Boolean(value && typeof value === 'object' && value.__nexa_asset === true && typeof value.path === 'string'),
  uploadAsset: async (file) => {
    if (!(file instanceof Blob)) throw new TypeError('Skedari nuk është Blob/File.');
    if (!file.size || file.size > 5 * 1024 * 1024) throw new Error('Skedari duhet të jetë deri në 5 MB.');
    const { data: { user }, error: userError } = await client.auth.getUser();
    if (userError || !user) throw new Error('Hyr përsëri për të ruajtur skedarin.');
    const name = safeName(file.name || 'skedar');
    const path = `${user.id}/${crypto.randomUUID()}-${name}`;
    const { error } = await client.storage.from(assetBucket).upload(path, file, {
      cacheControl: '3600',
      contentType: file.type || 'application/octet-stream',
      upsert: false,
    });
    if (error) throw error;
    return { __nexa_asset: true, bucket: assetBucket, path, name, type: file.type || 'application/octet-stream', size: file.size };
  },
  uploadHrFile: async (file, originalName = '') => {
    if (!(file instanceof Blob)) throw new TypeError('Skedari nuk është Blob/File.');
    if (!file.size || file.size > 5 * 1024 * 1024) throw new Error('Skedari duhet të jetë deri në 5 MB.');
    if (!['admin', 'hr'].includes(window.NexaWorkspace?.profile?.role)) {
      throw new Error('Vetëm HR mund të ruajë dokumente të personelit.');
    }
    if (!(await file.slice(0, 5).text()).startsWith('%PDF-')) {
      throw new Error('Arkivi HR pranon vetëm dokumente PDF të vlefshme.');
    }
    const { data: { user }, error: userError } = await client.auth.getUser();
    if (userError || !user) throw new Error('Hyr përsëri për të ruajtur skedarin.');
    const candidate = safeName(originalName || file.name || 'dokument.pdf');
    const name = candidate.toLowerCase().endsWith('.pdf') ? candidate : `${candidate}.pdf`;
    const path = `${user.id}/${crypto.randomUUID()}-${name}`;
    const { error } = await client.storage.from('nexahr-hr-files').upload(path, file, {
      cacheControl: '3600',
      contentType: 'application/pdf',
      upsert: false,
    });
    if (error) throw error;
    return { __nexa_asset: true, bucket: 'nexahr-hr-files', path, name, type: 'application/pdf', size: file.size };
  },
  downloadAsset: async (asset) => {
    if (!window.NexaCloud.isAsset(asset)) throw new TypeError('Referenca e skedarit është e pavlefshme.');
    const { data, error } = await client.storage.from(asset.bucket || assetBucket).download(asset.path);
    if (error) throw error;
    return data;
  },
  removeAsset: async (asset) => {
    if (!window.NexaCloud.isAsset(asset)) return;
    const { error } = await client.storage.from(asset.bucket || assetBucket).remove([asset.path]);
    if (error) throw error;
  },
  subscribeWorkspace: (callback, onStatus = () => {}) => client
    .channel('nexahr-workspace-v1')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'nexahr_workspace_state_v1' }, callback)
    .subscribe(onStatus),
  subscribeLeaves: (callback, onStatus = () => {}) => client
    .channel('nexahr-leave-requests-v1')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'leave_requests' }, callback)
    .subscribe(onStatus),
  subscribeAttendance: (callback, onStatus = () => {}) => client
    .channel('nexahr-attendance-entries-v1')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'attendance_entries' }, callback)
    .subscribe(onStatus),
  removeChannel: (channel) => client.removeChannel(channel),
};
