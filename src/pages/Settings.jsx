import React from 'react';
import { Moon, Sun, RefreshCw, Database, Globe, Palette, CheckCircle2, AlertTriangle, Trash2, ExternalLink, Calendar, SlidersHorizontal } from 'lucide-react';
import { useF1 } from '../lib/dataContext';
import { clearCache, OPENF1, F1API } from '../lib/api';
import { SectionHeading, Badge, Stat } from '../components/UI';
import { fmtDate } from '../lib/format';

function Toggle({ checked, onChange, label, desc }) {
  return (
    <button onClick={() => onChange(!checked)} className="w-full flex items-center justify-between gap-4 p-3.5 rounded-xl inset border border-[var(--border)] hover:border-[var(--border-strong)] transition text-left">
      <div><div className="text-sm font-semibold">{label}</div><div className="muted text-[11px] mt-0.5">{desc}</div></div>
      <div className={`w-11 h-6 rounded-full relative shrink-0 transition ${checked ? 'bg-[#e8002d]' : 'bg-[var(--surface-3)]'}`}>
        <span className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${checked ? 'left-6' : 'left-1'}`} />
      </div>
    </button>
  );
}

export default function Settings() {
  const { prefs, updatePrefs, meta, seasonData, syncState, refresh, loadingSeason } = useF1();
  const seasons = meta?.availableSeasons || [2026, 2025, 2024, 2023, 2022];

  return (
    <div className="space-y-6 animate-fade-up">
      <SectionHeading eyebrow="Preferences" title="Settings"
        subtitle="Theme, season, data refresh and display options — saved on this device."
        action={<Badge tone={syncState.status === 'api-synced' ? 'green' : 'neutral'}>{syncState.status === 'api-synced' ? 'API SYNCED' : 'VERIFIED SNAPSHOT'}</Badge>} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* APPEARANCE */}
        <div className="panel p-5 space-y-4">
          <div className="eyebrow flex items-center gap-2"><Palette size={14} className="accent" /> APPEARANCE</div>
          <div className="grid grid-cols-2 gap-3">
            <button onClick={() => updatePrefs({ theme: 'dark' })} className={`p-4 rounded-xl border text-left transition ${prefs.theme === 'dark' ? 'border-[#e8002d] bg-[var(--red-soft)]' : 'border-[var(--border)] inset hover:border-[var(--border-strong)]'}`}>
              <Moon size={20} className="accent mb-2" />
              <div className="font-display font-bold uppercase text-sm">Dark Racing</div>
              <div className="muted text-[11px] mt-0.5">Charcoal + F1 red</div>
            </button>
            <button onClick={() => updatePrefs({ theme: 'light' })} className={`p-4 rounded-xl border text-left transition ${prefs.theme === 'light' ? 'border-[#e8002d] bg-[var(--red-soft)]' : 'border-[var(--border)] inset hover:border-[var(--border-strong)]'}`}>
              <Sun size={20} style={{ color: 'var(--red)' }} className="mb-2" />
              <div className="font-display font-bold uppercase text-sm">Light Paddock</div>
              <div className="muted text-[11px] mt-0.5">Clean bright layout</div>
            </button>
          </div>
        </div>

        {/* SEASON & DATA */}
        <div className="panel p-5 space-y-4">
          <div className="eyebrow flex items-center gap-2"><Calendar size={14} className="accent" /> SEASON &amp; DATA REFRESH</div>
          <div>
            <label className="text-xs font-semibold block mb-1.5">Active Championship Season</label>
            <select value={prefs.season} onChange={(e) => updatePrefs({ season: Number(e.target.value) })} className="w-full inset border border-[var(--border)] rounded-lg px-3 py-2.5 text-sm outline-none">
              {seasons.map((y) => <option key={y} value={y}>{y} Season</option>)}
            </select>
          </div>
          <div className="inset rounded-xl border border-[var(--border)] p-3.5 text-xs space-y-1.5">
            <div className="flex items-center gap-2 font-semibold">
              {syncState.status === 'error' ? <AlertTriangle size={14} style={{ color: 'var(--gold)' }} /> : <CheckCircle2 size={14} style={{ color: '#4ade80' }} />}
              {syncState.message}
            </div>
            <div className="muted">Snapshot generated: {meta?.generatedAt ? fmtDate(meta.generatedAt) : '—'}</div>
            <div className="muted">Last live API check: {syncState.lastSync ? fmtDate(syncState.lastSync) : 'Not yet'}</div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => refresh(true)} disabled={loadingSeason || syncState.status === 'syncing'}
              className="px-4 py-2.5 rounded-lg bg-[#e8002d] hover:bg-[#ff1e4a] text-white text-xs font-display font-bold uppercase tracking-wider inline-flex items-center gap-2 disabled:opacity-50">
              <RefreshCw size={14} className={syncState.status === 'syncing' ? 'animate-spin' : ''} /> Refresh All Data
            </button>
            <button onClick={() => { clearCache(); refresh(true); }} className="px-4 py-2.5 rounded-lg inset border border-[var(--border)] hover:border-[var(--red)] text-xs font-display font-bold uppercase tracking-wider inline-flex items-center gap-2">
              <Trash2 size={14} /> Clear API Cache
            </button>
          </div>
        </div>

        {/* DISPLAY */}
        <div className="panel p-5 space-y-3">
          <div className="eyebrow flex items-center gap-2"><SlidersHorizontal size={14} className="accent" /> DISPLAY PREFERENCES</div>
          <Toggle checked={prefs.showFlags} onChange={(v) => updatePrefs({ showFlags: v })} label="Nationality Flags" desc="Show country & driver flags in tables and cards" />
          <Toggle checked={prefs.compact} onChange={(v) => updatePrefs({ compact: v })} label="Compact Density" desc="Tighter table rows and card padding" />
          <Toggle checked={prefs.animate} onChange={(v) => updatePrefs({ animate: v })} label="Animations" desc="Enable page transitions and live pulse effects" />
          <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl inset border border-[var(--border)]">
            <div><div className="text-sm font-semibold">Session Times</div><div className="muted text-[11px] mt-0.5">Display schedule times in local or UTC</div></div>
            <select value={prefs.timezone} onChange={(e) => updatePrefs({ timezone: e.target.value })} className="inset border border-[var(--border)] rounded-lg px-2.5 py-1.5 text-xs outline-none">
              <option value="local">Local</option>
              <option value="utc">UTC</option>
            </select>
          </div>
        </div>

        {/* DATA SOURCES */}
        <div className="panel p-5 space-y-4">
          <div className="eyebrow flex items-center gap-2"><Database size={14} className="accent" /> DATA SOURCES &amp; INTEGRITY</div>
          <div className="grid grid-cols-3 gap-2">
            <Stat label="Active Season" value={seasonData?.season ?? '—'} />
            <Stat label="Races" value={seasonData?.calendar?.length ?? '—'} />
            <Stat label="Drivers" value={seasonData?.driverStandings?.length ?? '—'} />
          </div>
          <div className="space-y-2 text-xs">
            <a href={OPENF1} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-2 p-3 rounded-lg inset border border-[var(--border)] hover:border-[var(--red)] transition">
              <span><strong>OpenF1 API</strong><span className="muted block text-[11px]">Sessions, positions, laps, pit, stints, car_data telemetry, weather</span></span>
              <ExternalLink size={14} className="accent shrink-0" />
            </a>
            <a href={F1API} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-2 p-3 rounded-lg inset border border-[var(--border)] hover:border-[var(--red)] transition">
              <span><strong>f1api.dev</strong><span className="muted block text-[11px]">Official championship standings, calendars, results &amp; recent winners (2024+)</span></span>
              <ExternalLink size={14} className="accent shrink-0" />
            </a>
            <a href="https://api.jolpi.ca/ergast/f1/" target="_blank" rel="noreferrer" className="flex items-center justify-between gap-2 p-3 rounded-lg inset border border-[var(--border)] hover:border-[var(--red)] transition">
              <span><strong>Jolpica / Ergast Archive</strong><span className="muted block text-[11px]">Verified historical race winners &amp; podiums (2000–2023)</span></span>
              <ExternalLink size={14} className="accent shrink-0" />
            </a>
            <a href="https://www.formula1.com/en/latest/all.xml" target="_blank" rel="noreferrer" className="flex items-center justify-between gap-2 p-3 rounded-lg inset border border-[var(--border)] hover:border-[var(--red)] transition">
              <span><strong>Formula1.com</strong><span className="muted block text-[11px]">Official news RSS, team logos, car renders, photography &amp; driver portraits</span></span>
              <ExternalLink size={14} className="accent shrink-0" />
            </a>
          </div>
          <p className="muted text-[11px] leading-relaxed">
            All displayed results, points and championship positions come from these verified sources.
            Where an API has no data (for example an off-season live session, or per-round results for archived years),
            the dashboard explicitly shows an unavailable state — never fabricated or simulated values.
          </p>
        </div>
      </div>
    </div>
  );
}
