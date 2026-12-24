import { asset } from './assets';

export const OPENF1 = 'https://api.openf1.org/v1';
export const F1API = 'https://f1api.dev/api';

const CACHE_PREFIX = 'f1dash:v1:';
const memCache = new Map();

function cacheKey(key) { return CACHE_PREFIX + key; }

function readCache(key) {
  if (memCache.has(key)) return memCache.get(key);
  try {
    const raw = localStorage.getItem(cacheKey(key));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return { data: parsed.data, at: parsed.at };
  } catch { return null; }
}

function writeCache(key, data) {
  const entry = { data, at: Date.now() };
  memCache.set(key, entry);
  try { localStorage.setItem(cacheKey(key), JSON.stringify(entry)); } catch { /* quota */ }
}

export async function fetchJson(url, { key = url, ttl = 10 * 60 * 1000, timeout = 9000, force = false } = {}) {
  if (!force) {
    const c = readCache(key);
    if (c && Date.now() - c.at < ttl) return { data: c.data, cached: true, at: c.at, error: null };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    writeCache(key, data);
    return { data, cached: false, at: Date.now(), error: null };
  } catch (err) {
    const stale = readCache(key);
    return { data: stale?.data ?? null, cached: true, at: stale?.at ?? null, error: err.name === 'AbortError' ? 'Request timed out' : err.message };
  } finally {
    clearTimeout(timer);
  }
}

export async function loadBundled(name) {
  const version = typeof __F1_BUILD_ID__ === 'string' ? __F1_BUILD_ID__ : 'dev';
  const res = await fetch(`${asset(`data/${name}`)}?v=${encodeURIComponent(version)}`);
  if (!res.ok) throw new Error(`Bundled data ${name} unavailable`);
  return res.json();
}

/** Check OpenF1 for an active session right now. */
export async function checkLiveSession(force = false) {
  const { data, at, error } = await fetchJson(`${OPENF1}/sessions?session_key=latest`, {
    key: 'openf1:latest-session', ttl: 60 * 1000, force,
  });
  const s = Array.isArray(data) ? data[0] : null;
  if (!s) return { isLive: false, session: null, error: error || 'No session returned by OpenF1', checkedAt: at };
  const now = Date.now();
  const start = new Date(s.date_start).getTime();
  const end = new Date(s.date_end).getTime() + 30 * 60000;
  return { isLive: now >= start && now <= end, session: s, error, checkedAt: at };
}

/** Fetch live timing streams for an active (or replay) OpenF1 session. */
export async function fetchSessionStreams(sessionKey, force = false) {
  const endpoints = ['position', 'laps', 'pit', 'stints', 'weather', 'intervals', 'drivers'];
  const results = await Promise.allSettled(endpoints.map((ep) =>
    fetchJson(`${OPENF1}/${ep}?session_key=${sessionKey}`, {
      key: `openf1:${ep}:${sessionKey}`, ttl: 15 * 1000, timeout: 10000, force,
    }),
  ));
  const out = {};
  let errors = [];
  endpoints.forEach((ep, i) => {
    const r = results[i];
    if (r.status === 'fulfilled' && r.value.data) out[ep] = r.value.data;
    else errors.push(`${ep}: ${r.status === 'rejected' ? r.reason?.message : r.value?.error || 'unavailable'}`);
  });
  return { streams: out, errors, fetchedAt: Date.now() };
}

/** Revalidate official standings & calendar from f1api.dev (rate-limit friendly). */
export async function syncSeasonFromApi(year, force = false) {
  const [dc, cc, season] = await Promise.all([
    fetchJson(`${F1API}/${year}/drivers-championship?limit=50`, { key: `f1:dc:${year}`, ttl: 2 * 60 * 1000, force }),
    fetchJson(`${F1API}/${year}/constructors-championship?limit=30`, { key: `f1:cc:${year}`, ttl: 2 * 60 * 1000, force }),
    fetchJson(`${F1API}/${year}?limit=50`, { key: `f1:season:${year}`, ttl: 5 * 60 * 1000, force }),
  ]);
  return {
    driverRows: dc.data?.drivers_championship || null,
    constructorRows: cc.data?.constructors_championship || null,
    races: season.data?.races || null,
    errors: [dc.error, cc.error, season.error].filter(Boolean),
    syncedAt: Date.now(),
  };
}

/** Fetch official F1 news RSS via a tiny public RSS-to-JSON proxy fallback to bundled news. */
export async function fetchLiveNews() {
  const { data } = await fetchJson('https://api.allorigins.win/raw?url=https%3A%2F%2Fwww.formula1.com%2Fen%2Flatest%2Fall.xml', {
    key: 'f1:news-rss', ttl: 15 * 60 * 1000, timeout: 7000,
  });
  if (typeof data !== 'string') return null;
  const items = [];
  for (const m of data.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const b = m[1];
    const get = (t) => (b.match(new RegExp(`<${t}>([\\s\\S]*?)<\\/${t}>`, 'i'))?.[1] || '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, '').trim();
    if (get('title')) items.push({ title: get('title'), link: get('link'), pubDate: get('pubDate'), description: get('description').slice(0, 260) });
  }
  return items.length ? items.slice(0, 12) : null;
}

export function clearCache() {
  memCache.clear();
  try {
    Object.keys(localStorage).filter((k) => k.startsWith(CACHE_PREFIX)).forEach((k) => localStorage.removeItem(k));
  } catch { /* ignore */ }
}
