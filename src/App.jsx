import React, { useEffect, useMemo, useState } from 'react';
import {
  Home, CalendarDays, Users, Flag, Trophy, Radio, BarChart3, Settings,
  ChevronDown, Menu, X, Sun, Moon, RefreshCw, Zap, Activity, Gauge,
  CalendarClock, ClipboardList, ListOrdered, Shield, Timer, MapPin, FileText,
} from 'lucide-react';
import { DataProvider, useF1 } from './lib/dataContext';
import { asset } from './lib/assets';
import { fmtDate, fmtDateTime } from './lib/format';
import { Badge } from './components/UI';
import HomePage from './pages/Home';
import Schedule from './pages/Schedule';
import Drivers from './pages/Drivers';
import Teams from './pages/Teams';
import Winners from './pages/Winners';
import Championship from './pages/Championship';
import LiveTiming from './pages/LiveTiming';
import Analytics from './pages/Analytics';
import SettingsPage from './pages/Settings';

const NAV = [
  { id: 'home', label: 'Home', icon: Home },
  {
    id: 'schedule', label: 'Schedule', icon: CalendarDays, children: [
      { id: 'schedule', label: 'Grand Prix Calendar', icon: CalendarDays },
      { id: 'schedule/practice', label: 'Practice Sessions', icon: CalendarClock },
      { id: 'schedule/qualifying', label: 'Qualifying', icon: Timer },
      { id: 'schedule/results', label: 'Race Results', icon: ClipboardList },
    ],
  },
  {
    id: 'drivers', label: 'Drivers', icon: Users, children: [
      { id: 'drivers', label: 'Profiles', icon: Users },
      { id: 'drivers/stats', label: 'Statistics', icon: BarChart3 },
    ],
  },
  {
    id: 'teams', label: 'Teams', icon: Flag, children: [
      { id: 'teams', label: 'Profiles', icon: Flag },
      { id: 'teams/standings', label: 'Constructor Standings', icon: ListOrdered },
    ],
  },
  {
    id: 'winners', label: 'Race Winners', icon: Trophy, children: [
      { id: 'winners', label: 'Latest', icon: Trophy },
      { id: 'winners/history', label: 'Historical', icon: FileText },
    ],
  },
  {
    id: 'championship', label: 'World Championship', icon: Shield, children: [
      { id: 'championship/drivers', label: 'Drivers', icon: Users },
      { id: 'championship/constructors', label: 'Constructors', icon: Shield },
    ],
  },
  { id: 'live', label: 'Live Timing', icon: Radio },
  {
    id: 'analytics', label: 'Analytics', icon: BarChart3, children: [
      { id: 'analytics/speed', label: 'Speed Comparison', icon: Gauge },
      { id: 'analytics/drivers', label: 'Driver Comparison', icon: Activity },
      { id: 'analytics/performance', label: 'Performance Charts', icon: BarChart3 },
    ],
  },
  { id: 'settings', label: 'Settings', icon: Settings },
];

function Sidebar({ open, onClose }) {
  const { route, navigate, liveState, seasonData } = useF1();
  const [expanded, setExpanded] = useState(() => {
    const init = {};
    NAV.forEach((n) => { if (n.children) init[n.id] = route.startsWith(n.id); });
    return init;
  });

  useEffect(() => {
    const next = {};
    NAV.forEach((n) => { if (n.children) next[n.id] = route.startsWith(n.id) || expanded[n.id]; });
    setExpanded((prev) => ({ ...prev, ...next }));
  }, [route]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (id) => { navigate(id); onClose(); };

  return (
    <>
      {open && <div className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm lg:hidden" onClick={onClose} />}
      <aside className={`fixed top-0 left-0 z-50 h-screen w-[262px] flex flex-col border-r border-[var(--border)] transition-transform duration-300 lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}
        style={{ background: 'var(--bg-deep)' }}>
        <div className="h-16 px-5 flex items-center justify-between border-b border-[var(--border)] shrink-0">
          <button onClick={() => go('home')} className="flex items-center gap-2.5 text-left">
            <div className="font-display font-black italic text-2xl tracking-tighter leading-none f1-wordmark" style={{ fontSize: 26 }}>F<span>1</span></div>
            <div>
              <div className="font-display font-black text-[13px] uppercase tracking-[.16em] leading-none">DASHBOARD</div>
              <div className="eyebrow text-[8px] tracking-[.22em] mt-1">RACING COMMAND</div>
            </div>
          </button>
          <button onClick={onClose} className="lg:hidden p-1.5 rounded-lg hover:bg-[var(--surface)]" aria-label="Close menu"><X size={18} /></button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          <div className="eyebrow px-3 mb-2 text-[9px]">F1 DASHBOARD</div>
          {NAV.map((item) => {
            const Icon = item.icon;
            const isParentActive = route === item.id || (item.children && route.startsWith(item.id + '/'));
            if (!item.children) {
              return (
                <button key={item.id} onClick={() => go(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left text-[13px] font-semibold transition relative ${isParentActive ? 'text-white' : 'muted hover:text-[var(--text)] hover:bg-[var(--surface)]'}`}
                  style={isParentActive ? { background: 'var(--red-soft)', color: 'var(--text)' } : undefined}>
                  {isParentActive && <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full red-bar" />}
                  <Icon size={16} style={isParentActive ? { color: '#ff4769' } : undefined} className="shrink-0" />
                  <span className="flex-1">{item.label}</span>
                  {item.id === 'live' && liveState.isLive && <span className="w-2 h-2 rounded-full live-dot" style={{ background: '#ff4769' }} />}
                </button>
              );
            }
            return (
              <div key={item.id}>
                <button onClick={() => setExpanded((e) => ({ ...e, [item.id]: !e[item.id] }))}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left text-[13px] font-semibold transition ${isParentActive ? 'text-[var(--text)]' : 'muted hover:text-[var(--text)] hover:bg-[var(--surface)]'}`}>
                  <Icon size={16} style={isParentActive ? { color: '#ff4769' } : undefined} className="shrink-0" />
                  <span className="flex-1">{item.label}</span>
                  <ChevronDown size={14} className={`transition-transform ${expanded[item.id] ? 'rotate-180' : ''}`} />
                </button>
                {expanded[item.id] && (
                  <div className="ml-5 pl-3 border-l border-[var(--border)] mt-1 space-y-0.5">
                    {item.children.map((ch) => {
                      const active = route === ch.id;
                      const ChildIcon = ch.icon;
                      return (
                        <button key={ch.id} onClick={() => go(ch.id)}
                          className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-xs transition ${active ? 'font-bold text-[var(--text)]' : 'muted hover:text-[var(--text)]'}`}
                          style={active ? { background: 'var(--red-soft)' } : undefined}>
                          <ChildIcon size={13} style={active ? { color: '#ff4769' } : undefined} />
                          <span className="truncate">{ch.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="p-3 border-t border-[var(--border)] shrink-0">
          <div className="inset rounded-xl border border-[var(--border)] p-3">
            <div className="flex items-center justify-between">
              <span className="eyebrow text-[9px]">SEASON</span>
              <Badge tone="red">{seasonData?.season || '—'}</Badge>
            </div>
            <div className="muted text-[10px] mt-2 leading-relaxed">
              Official standings, verified results &amp; real OpenF1 telemetry.
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}

function TopBar({ onMenu }) {
  const { route, navigate, prefs, updatePrefs, syncState, refresh, liveState, seasonData } = useF1();
  const current = useMemo(() => {
    for (const n of NAV) {
      if (n.id === route) return { label: n.label, parent: null };
      if (n.children) {
        const c = n.children.find((x) => x.id === route);
        if (c) return { label: c.label, parent: n.label };
      }
    }
    return { label: 'Home', parent: null };
  }, [route]);

  return (
    <header className="sticky top-0 z-30 h-16 border-b border-[var(--border)] backdrop-blur-xl flex items-center justify-between gap-3 px-4 sm:px-6"
      style={{ background: 'color-mix(in srgb, var(--bg) 88%, transparent)' }}>
      <div className="flex items-center gap-3 min-w-0">
        <button onClick={onMenu} className="lg:hidden p-2 rounded-lg inset border border-[var(--border)]" aria-label="Open menu"><Menu size={18} /></button>
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-display font-black italic f1-wordmark text-2xl hidden sm:block">F<span>1</span></span>
          <span className="hidden sm:block h-5 w-px bg-[var(--border-strong)]" />
          <div className="min-w-0">
            {current.parent && <div className="eyebrow text-[9px] leading-none">{current.parent}</div>}
            <div className="font-display font-bold text-sm sm:text-base uppercase tracking-wide truncate">{current.label}</div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {liveState.isLive ? (
          <button onClick={() => navigate('live')} className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-display font-bold text-[11px] uppercase tracking-wider" style={{ background: 'var(--red-soft)', color: '#ff4769', border: '1px solid rgba(232,0,45,.4)' }}>
            <span className="w-1.5 h-1.5 rounded-full live-dot" style={{ background: '#ff4769' }} /> LIVE SESSION
          </button>
        ) : (
          <button onClick={() => navigate('live')} className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg inset border border-[var(--border)] muted text-[11px] font-display font-bold uppercase tracking-wider hover:text-[var(--text)]">
            <Radio size={12} /> NO LIVE SESSION
          </button>
        )}
        <span className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg inset border border-[var(--border)] muted text-[11px]">
          <Zap size={12} className="accent" />
          {syncState.status === 'api-synced' ? 'API Synced' : syncState.status === 'syncing' ? 'Syncing…' : 'Verified Snapshot'}
        </span>
        <select value={prefs.season} onChange={(e) => updatePrefs({ season: Number(e.target.value) })} className="inset border border-[var(--border)] rounded-lg px-2 py-1.5 text-xs font-bold outline-none" aria-label="Season">
          {(seasonData ? [2026, 2025, 2024, 2023, 2022] : [2026]).map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <button onClick={() => refresh(true)} disabled={syncState.status === 'syncing'} className="p-2 rounded-lg inset border border-[var(--border)] hover:border-[var(--red)] transition" title="Refresh data from APIs" aria-label="Refresh data">
          <RefreshCw size={15} className={syncState.status === 'syncing' ? 'animate-spin accent' : ''} />
        </button>
        <button onClick={() => updatePrefs({ theme: prefs.theme === 'dark' ? 'light' : 'dark' })} className="p-2 rounded-lg inset border border-[var(--border)] hover:border-[var(--red)] transition" title="Toggle theme" aria-label="Toggle theme">
          {prefs.theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        </button>
      </div>
    </header>
  );
}

function Ticker() {
  const { seasonData, meta, navigate } = useF1();
  if (!seasonData) return null;
  const items = [];
  const last = seasonData.latestRace;
  if (last?.results?.[0]) items.push(`🏆 ${last.season || seasonData.season} WINNER · ${last.results[0].name}`);
  const leader = seasonData.driverStandings[0];
  if (leader) items.push(`⚡ CHAMPIONSHIP LEADER · ${leader.name} (${leader.points} PTS)`);
  const topTeam = seasonData.constructorStandings[0];
  if (topTeam) items.push(`🛡 CONSTRUCTORS LEADER · ${topTeam.shortName || topTeam.teamName} (${topTeam.points} PTS)`);
  if (meta?.nextRace) items.push(`🏁 NEXT GP · ${meta.nextRace.raceName} · ${fmtDateTime(meta.nextRace.sessions?.Race || meta.nextRace.dateStart)}`);
  (last?.results || []).slice(0, 3).forEach((p) => items.push(`P${p.position} ${p.name} (+${p.points})`));
  const content = [...items, ...items];
  return (
    <div className="h-8 border-b border-[var(--border)] overflow-hidden flex items-center" style={{ background: 'var(--bg-deep)' }}>
      <div className="ticker-track flex items-center gap-8 whitespace-nowrap text-[11px] font-display font-bold uppercase tracking-wider muted px-4">
        {content.map((x, i) => <button key={i} onClick={() => navigate('home')} className="hover:accent transition">{x}</button>)}
      </div>
    </div>
  );
}

function Router() {
  const { route, seasonData, loadingSeason, prefs } = useF1();
  useEffect(() => {
    document.documentElement.setAttribute('data-compact', prefs.compact ? 'true' : 'false');
    document.documentElement.setAttribute('data-animate', prefs.animate ? 'true' : 'false');
  }, [prefs.compact, prefs.animate]);

  const [section, sub] = route.split('/');
  let content;
  switch (section) {
    case 'schedule': content = <Schedule tab={sub || 'calendar'} />; break;
    case 'drivers': content = <Drivers tab={sub || 'profiles'} />; break;
    case 'teams': content = <Teams tab={sub || 'profiles'} />; break;
    case 'winners': content = <Winners tab={sub || 'latest'} />; break;
    case 'championship': content = <Championship tab={sub || 'drivers'} />; break;
    case 'live': content = <LiveTiming />; break;
    case 'analytics': content = <Analytics tab={sub || 'speed'} />; break;
    case 'settings': content = <SettingsPage />; break;
    default: content = <HomePage />;
  }
  if (!seasonData && section !== 'settings') return <div className="panel p-8 muted text-sm">Loading verified F1 data…</div>;
  return loadingSeason ? <div className="space-y-5 animate-fade-up"><div className="skeleton h-12 w-64 rounded-xl" /><div className="skeleton h-72 rounded-xl" /></div> : content;
}

function Shell() {
  const [menu, setMenu] = useState(false);
  const { meta } = useF1();
  return (
    <div className="min-h-screen flex" style={{ background: 'var(--bg)' }}>
      <Sidebar open={menu} onClose={() => setMenu(false)} />
      <div className="flex-1 min-w-0 lg:ml-[262px] flex flex-col">
        <TopBar onMenu={() => setMenu(true)} />
        <Ticker />
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-[1600px] w-full mx-auto">
          <Router />
        </main>
        <footer className="border-t border-[var(--border)] px-4 sm:px-6 lg:px-8 py-5 text-[11px] muted flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="font-display font-black italic f1-wordmark text-lg">F<span>1</span></span>
            <span>· FORMULA 1 DASHBOARD · Not affiliated with Formula 1®</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span>Data: OpenF1 · f1api.dev · Jolpica · formula1.com</span>
            {meta?.generatedAt && <span>Snapshot: {fmtDate(meta.generatedAt)}</span>}
          </div>
        </footer>
      </div>
    </div>
  );
}

export default function App() {
  return <DataProvider><Shell /></DataProvider>;
}
