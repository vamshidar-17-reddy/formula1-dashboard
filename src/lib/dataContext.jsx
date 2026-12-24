import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { loadBundled, checkLiveSession, syncSeasonFromApi, fetchLiveNews } from './api';
import { FALLBACK_DRIVER } from './assets';

const DataContext = createContext(null);
const STORE = 'f1dash:prefs:v1';

function loadPrefs() {
  try { return JSON.parse(localStorage.getItem(STORE) || '{}'); } catch { return {}; }
}
function savePrefs(p) {
  try { localStorage.setItem(STORE, JSON.stringify(p)); } catch { /* ignore */ }
}

function readHash() {
  const h = window.location.hash.replace(/^#\/?/, '');
  return h || 'home';
}

export function DataProvider({ children }) {
  const [prefs, setPrefs] = useState(() => ({
    theme: 'dark', season: 2026, compact: false, showFlags: true, animate: true, timezone: 'local', ...loadPrefs(),
  }));
  const [route, setRoute] = useState(readHash);
  const [meta, setMeta] = useState(null);
  const [seasonData, setSeasonData] = useState(null);
  const [historical, setHistorical] = useState(null);
  const [news, setNews] = useState([]);
  const [timingReplay, setTimingReplay] = useState(null);
  const [liveState, setLiveState] = useState({ isLive: false, session: null, error: null });
  const [syncState, setSyncState] = useState({ status: 'loading', message: 'Loading verified snapshot…', lastSync: null });
  const [loadingSeason, setLoadingSeason] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', prefs.theme);
    savePrefs(prefs);
  }, [prefs]);

  useEffect(() => {
    const onHash = () => { setRoute(readHash()); window.scrollTo({ top: 0, behavior: 'smooth' }); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigate = useCallback((path) => {
    const clean = String(path).replace(/^#?\/?/, '');
    if (readHash() === clean) { setRoute(clean); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    else window.location.hash = `#/${clean}`;
  }, []);

  const updatePrefs = useCallback((patch) => setPrefs((p) => ({ ...p, ...patch })), []);

  const loadSeason = useCallback(async (year) => {
    setLoadingSeason(true);
    try {
      const data = await loadBundled(`season-${year}.json`);
      setSeasonData(data);
    } catch (e) {
      setSyncState((s) => ({ ...s, status: 'error', message: `Season ${year} snapshot unavailable: ${e.message}` }));
    } finally { setLoadingSeason(false); }
  }, []);

  // Initial verified bundle load (instant, offline-safe)
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [m, h, n, t] = await Promise.all([
          loadBundled('meta.json'), loadBundled('historical-winners.json'),
          loadBundled('news.json'), loadBundled('timing-replay.json'),
        ].map((p) => p.catch(() => null)));
        if (!alive) return;
        setMeta(m);
        setHistorical(h);
        setNews(n?.items || []);
        setTimingReplay(t);
        await loadSeason(prefs.season);
        if (!alive) return;
        setSyncState({ status: 'snapshot', message: 'Verified data snapshot loaded', lastSync: m?.generatedAt || null });
      } catch (e) {
        setSyncState({ status: 'error', message: `Failed to load local data: ${e.message}` });
      }
    })();
    return () => { alive = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (meta) loadSeason(prefs.season); }, [prefs.season, meta, loadSeason]);

  const refresh = useCallback(async (force = true) => {
    setSyncState((s) => ({ ...s, status: 'syncing', message: 'Checking OpenF1 & official standings…' }));
    const live = await checkLiveSession(force);
    setLiveState(live);
    const [sync, freshNews] = await Promise.all([
      syncSeasonFromApi(prefs.season, force),
      force ? fetchLiveNews().catch(() => null) : Promise.resolve(null),
    ]);
    if (freshNews?.length) setNews(freshNews);

    if (sync.driverRows) {
      setSeasonData((prev) => {
        if (!prev || prev.season !== prefs.season) return prev;
        const map = new Map(prev.driverStandings.map((d) => [d.driverId, d]));
        const merged = sync.driverRows.map((row) => {
          const old = map.get(row.driverId) || {};
          return {
            ...old,
            position: row.position,
            previousPosition: old.position ?? row.position,
            change: (old.position ?? row.position) - row.position,
            points: row.points,
            wins: row.wins ?? old.wins ?? 0,
            teamId: row.teamId,
            teamName: row.team?.teamName || old.teamName,
            driverId: row.driverId,
            name: old.name || `${row.driver?.name || ''} ${row.driver?.surname || ''}`.trim(),
            shortName: old.shortName || row.driver?.shortName,
            number: old.number ?? row.driver?.number ?? null,
            nationality: old.nationality || row.driver?.nationality || null,
            image: old.image || FALLBACK_DRIVER,
            flag: old.flag || null,
            podiums: old.podiums ?? 0, poles: old.poles ?? 0,
          };
        }).sort((a, b) => b.points - a.points || a.position - b.position);
        return { ...prev, driverStandings: merged, drivers: merged, _apiSyncedAt: new Date().toISOString() };
      });
    }
    if (sync.constructorRows) {
      setSeasonData((prev) => {
        if (!prev || prev.season !== prefs.season) return prev;
        const map = new Map(prev.constructorStandings.map((t) => [t.teamId, t]));
        const merged = sync.constructorRows.map((row, i) => {
          const old = map.get(row.teamId) || {};
          return { ...old, position: row.position ?? i + 1, teamId: row.teamId, teamName: row.team?.teamName || old.teamName, points: row.points, wins: old.wins ?? 0, podiums: old.podiums ?? 0 };
        }).sort((a, b) => b.points - a.points);
        return { ...prev, constructorStandings: merged };
      });
    }
    const errCount = sync.errors.length;
    setSyncState({
      status: errCount === 3 ? 'snapshot' : 'api-synced',
      message: errCount === 3 ? 'APIs unreachable — displaying verified snapshot'
        : errCount ? `Synced (${errCount} endpoint${errCount > 1 ? 's' : ''} unavailable)` : 'Live API sync complete',
      lastSync: new Date().toISOString(),
    });
    return { live, sync };
  }, [prefs.season]);

  // Background light sync once on start (non-blocking)
  useEffect(() => {
    if (!meta) return;
    const t = setTimeout(() => { refresh(false).catch(() => {}); }, 1200);
    return () => clearTimeout(t);
  }, [meta]); // eslint-disable-line react-hooks/exhaustive-deps

  // Poll live session status every 60s when a session is active
  useEffect(() => {
    if (!liveState.isLive) return;
    const id = setInterval(() => { checkLiveSession(true).then(setLiveState).catch(() => {}); }, 60000);
    return () => clearInterval(id);
  }, [liveState.isLive]);

  const value = {
    prefs, updatePrefs, route, navigate, meta, seasonData, historical, news, timingReplay,
    liveState, syncState, loadingSeason, refresh, setLiveState,
  };
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useF1() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useF1 must be used inside DataProvider');
  return ctx;
}
