'use strict';

function createDailyDoneCloud({ config, onSnapshot, onStatus, onIdentity, onError }) {
  const pending = new Map();
  let client, user, channel, household, channelRemoval;
  let generation = 0;
  let queue = Promise.resolve();
  let snapshotQueued = false;
  let ready = false;
  let live = false;
  let refreshFailed = false;
  let lastRead = 0;
  let retryChannel;
  let status = 'Connecting…';
  let initialized = false;

  function updateStatus() {
    if (!navigator.onLine) status = ready ? 'Offline · last synced data' : 'Offline';
    else if (refreshFailed) status = ready ? 'Sync interrupted · last synced data' : 'Sync unavailable';
    else if (ready) status = live ? 'Live household sync' : 'Household sync · reconnecting';
    else status = user ? 'Connecting to household…' : 'Sign in to sync';
    onStatus(status, ready && live && !refreshFailed && navigator.onLine);
  }

  function validConfig() {
    try {
      const url = new URL(config.url);
      const key = config.publishableKey;
      if (url.protocol !== 'https:' || url.pathname !== '/' || url.username || url.password
          || url.search || url.hash || typeof key !== 'string') return false;
      if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return true;
      const parts = key.split('.');
      return parts.length === 3
        && JSON.parse(atob(parts[1].replaceAll('-', '+').replaceAll('_', '/'))).role === 'anon';
    } catch {
      return false;
    }
  }

  function loadSdk() {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = './supabase.js';
      script.onload = resolve;
      script.onerror = () => reject(new Error('The cloud client could not load. Reload to try again.'));
      document.head.append(script);
    });
  }

  function serial(job) {
    const result = queue.then(job);
    queue = result.catch(() => {});
    return result;
  }

  function disconnect() {
    clearTimeout(retryChannel);
    live = false;
    if (!channel) return;
    const previous = channel;
    channel = null;
    channelRemoval = client.removeChannel(previous).catch(() => {});
  }

  async function subscribe(expected) {
    if (channel || !household || !navigator.onLine) return;
    await channelRemoval;
    if (expected !== generation || channel || !household || !navigator.onLine) return;
    const topic = 'dailydone:' + household;
    const next = client.channel(topic, { config: { private: true } });
    channel = next;
    next.on('broadcast', { event: 'changed' }, sync).subscribe(state => {
      if (expected !== generation || channel !== next) return;
      live = state === 'SUBSCRIBED';
      if (live) sync();
      if (state === 'CLOSED') {
        disconnect();
        retryChannel = setTimeout(() => subscribe(expected), 4000);
      }
      updateStatus();
    });
  }

  function acceptSession(session) {
    const next = session?.user.id;
    if (initialized && next === user) return;
    initialized = true;
    generation += 1;
    user = next;
    ready = false;
    refreshFailed = false;
    household = null;
    pending.clear();
    disconnect();
    onIdentity(Boolean(user));
    updateStatus();
    if (user) sync();
  }

  async function request(name, body, expected) {
    const call = () => client.rpc(name, body).abortSignal(AbortSignal.timeout(12000));
    let result = await call();
    if (result.status === 401 && expected === generation) {
      const { error } = await client.auth.refreshSession();
      if (!error && expected === generation) result = await call();
    }
    if (!result.error) return result.data;
    const error = new Error(result.error.message);
    error.status = result.status;
    error.code = result.error.code;
    throw error;
  }

  function apply(snapshot, expected) {
    if (expected !== generation) return false;
    if (snapshot?.version !== 2 || !snapshot.household_id
        || !['pogi', 'ganda'].includes(snapshot.role) || !Array.isArray(snapshot.tasks)
        || !Array.isArray(snapshot.rewards?.awards) || !Array.isArray(snapshot.rewards?.catalog)
        || !Array.isArray(snapshot.rewards?.redemptions)
        || !Number.isSafeInteger(snapshot.rewards?.totals?.balance)) {
      throw new Error('Cloud setup is incomplete. The household database needs the current migration.');
    }
    if (household !== snapshot.household_id) {
      disconnect();
      household = snapshot.household_id;
    }
    ready = true;
    refreshFailed = false;
    onSnapshot(snapshot);
    updateStatus();
    void subscribe(expected);
    return true;
  }

  function sync() {
    if (!user || !navigator.onLine || snapshotQueued) return;
    snapshotQueued = true;
    const expected = generation;
    void serial(async () => {
      snapshotQueued = false;
      if (expected !== generation) {
        sync();
        return;
      }
      if (!navigator.onLine) return;
      lastRead = Date.now();
      try {
        apply(await request('dd_snapshot', {}, expected), expected);
      } catch (error) {
        if (expected !== generation) return;
        if (error.code === '42501' || error.status === 401 || error.status === 403) {
          ready = false;
          household = null;
          disconnect();
          onIdentity(true);
        }
        refreshFailed = true;
        if (!ready) onError(error.message);
        updateStatus();
      }
    });
  }

  function canMutate() {
    return ready && !refreshFailed && navigator.onLine;
  }

  function uncertain(error) {
    return error.status === 0 || [502, 503, 504].includes(error.status);
  }

  function mutate(operation, payload) {
    const expected = generation;
    return serial(async () => {
      if (expected !== generation || !canMutate()) throw new Error('Reconnect before making changes.');
      const fingerprint = JSON.stringify([operation, payload]);
      const requestId = pending.get(fingerprint) || crypto.randomUUID();
      pending.set(fingerprint, requestId);
      const body = { operation, payload: { ...payload, request_id: requestId } };
      try {
        let snapshot;
        try {
          snapshot = await request('dd_mutate', body, expected);
        } catch (error) {
          if (!uncertain(error) || expected !== generation || !navigator.onLine) throw error;
          snapshot = await request('dd_mutate', body, expected);
        }
        pending.delete(fingerprint);
        if (apply(snapshot, expected)) return snapshot;
        return null;
      } catch (error) {
        if (expected !== generation) return null;
        sync();
        if (uncertain(error)) throw new Error('The connection dropped while saving. Refreshing household data.');
        pending.delete(fingerprint);
        throw error;
      }
    });
  }

  async function start() {
    if (!validConfig()) {
      onStatus('Cloud configuration missing or invalid', false);
      onError('Production needs a valid Supabase URL and publishable key.');
      return false;
    }
    try {
      await loadSdk();
      client = window.supabase.createClient(config.url, config.publishableKey, {
        auth: { detectSessionInUrl: false, autoRefreshToken: true, persistSession: true },
      });
      client.auth.onAuthStateChange((event, session) => {
        // Defer RPCs until the SDK releases its auth lock.
        setTimeout(() => {
          acceptSession(session);
          if (event === 'TOKEN_REFRESHED') sync();
        }, 0);
      });
      window.addEventListener('offline', () => { disconnect(); updateStatus(); });
      window.addEventListener('online', () => { updateStatus(); sync(); });
      window.addEventListener('focus', sync);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
      setInterval(() => {
        if (!document.hidden && Date.now() - lastRead >= (live ? 60000 : 10000)) sync();
      }, 2000);
      return true;
    } catch (error) {
      onStatus('Cloud client unavailable', false);
      onError(error.message);
      return false;
    }
  }

  async function signIn(email, password) {
    if (!client) throw new Error('Cloud sign-in is unavailable.');
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }

  async function signOut() {
    if (!client) return;
    const { error } = await client.auth.signOut({ scope: 'local' });
    if (error) throw error;
  }

  return { start, signIn, signOut, sync, mutate, canMutate };
}
