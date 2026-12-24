import React, { useMemo, useState } from 'react';
import { CalendarDays, Clock, Flag, MapPin, Trophy, Filter, Search, ChevronRight, Timer, Gauge } from 'lucide-react';
import { useF1 } from '../lib/dataContext';
import { fmtDate, fmtDateTime, fmtTime, fmtUtc, statusStyle } from '../lib/format';
import { SectionHeading, Badge, StatusBadge, Img, EmptyState, Modal, DriverPortrait, TeamLogo, CountryFlag } from '../components/UI';

const TABS = [
  { id: 'calendar', label: 'Grand Prix Calendar' },
  { id: 'practice', label: 'Practice Sessions' },
  { id: 'qualifying', label: 'Qualifying' },
  { id: 'results', label: 'Race Results' },
];

function SessionCell({ label, date, utc }) {
  return (
    <div className="inset rounded-lg border border-[var(--border)] px-2.5 py-2 min-w-[92px]">
      <div className="eyebrow text-[9px]">{label}</div>
      <div className="font-num font-bold text-xs mt-0.5">{utc ? fmtUtc(date) : fmtDateTime(date).replace(/^\w{3},\s*/, '')}</div>
      <div className="dim text-[10px]">{fmtDate(date)}</div>
    </div>
  );
}

export default function Schedule({ tab = 'calendar' }) {
  const { seasonData, meta, prefs, navigate } = useF1();
  const [activeTab, setActiveTab] = useState(tab);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);

  React.useEffect(() => setActiveTab(tab), [tab]);

  const utc = prefs.timezone === 'utc';
  const calendar = useMemo(() => {
    if (!seasonData) return [];
    return seasonData.calendar.filter((r) => {
      if (filter !== 'all' && r.status !== filter) return false;
      if (query && !`${r.raceName} ${r.country} ${r.circuitName} ${r.location}`.toLowerCase().includes(query.toLowerCase())) return false;
      return true;
    });
  }, [seasonData, filter, query]);

  if (!seasonData) return <EmptyState title="Loading calendar" message="Fetching verified season calendar…" />;
  const next = meta?.nextRace;

  return (
    <div className="space-y-6 animate-fade-up">
      <SectionHeading
        eyebrow={`${seasonData.season} Season`}
        title="Race Calendar & Sessions"
        subtitle="Official Grand Prix dates, practice, qualifying, race times and verified results."
        action={<Badge tone="red">{seasonData.calendar.length} GRAND PRIX</Badge>}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 panel p-1">
          {TABS.map((t) => (
            <button key={t.id} onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-2 rounded-lg font-display font-bold text-xs uppercase tracking-wider transition ${activeTab === t.id ? 'bg-[#e8002d] text-white' : 'muted hover:text-[var(--text)]'}`}>
              {t.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 inset rounded-lg border border-[var(--border)] px-2.5 py-1.5">
            <Search size={14} className="dim" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search GP / circuit…" className="bg-transparent outline-none text-xs w-40 placeholder:text-[var(--dim)]" />
          </div>
          <div className="flex items-center gap-1.5">
            <Filter size={14} className="dim" />
            <select value={filter} onChange={(e) => setFilter(e.target.value)} className="inset border border-[var(--border)] rounded-lg px-2.5 py-1.5 text-xs outline-none">
              <option value="all">All Races</option>
              <option value="Upcoming">Upcoming</option>
              <option value="Completed">Completed</option>
              <option value="In Progress">In Progress</option>
            </select>
          </div>
          <button onClick={() => navigate('settings')} className="inset border border-[var(--border)] rounded-lg px-2.5 py-1.5 text-xs muted hover:text-[var(--text)]" title="Change season in Settings">
            {utc ? 'UTC' : 'Local'} · {prefs.season}
          </button>
        </div>
      </div>

      {activeTab !== 'calendar' && next && (
        <div className="panel p-4 flex flex-wrap items-center justify-between gap-3" style={{ borderColor: 'rgba(232,0,45,.35)' }}>
          <div className="flex items-center gap-3">
            <span className="w-2 h-2 rounded-full live-dot" style={{ background: '#ff4769' }} />
            <div>
              <div className="eyebrow">Next up · 2027 Season Opener</div>
              <div className="font-display font-bold uppercase text-sm">{next.raceName} — {next.country}</div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {Object.entries(next.sessions || {}).map(([k, v]) => <SessionCell key={k} label={k.toUpperCase()} date={v} utc={utc} />)}
          </div>
        </div>
      )}

      {activeTab === 'calendar' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {calendar.map((r) => (
            <div key={r.round} className="panel panel-hover overflow-hidden flex flex-col">
              <div className="relative h-32 inset grid-bg flex items-center justify-center p-3">
                {r.circuitImage
                  ? <Img src={r.circuitImage} alt={`${r.circuitName} layout`} fallback={null} className="max-h-full max-w-full object-contain opacity-90 hover:scale-105 transition duration-300" />
                  : <MapPin size={36} className="dim" />}
                <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                  <Badge tone="red">R{String(r.round).padStart(2, '0')}</Badge>
                  <StatusBadge status={r.status} />
                </div>
                {r.countryFlag && <CountryFlag src={r.countryFlag} country={r.country} className="absolute top-2.5 right-2.5 w-7 h-4" />}
              </div>
              <div className="p-4 flex-1 flex flex-col gap-3">
                <div>
                  <div className="font-display font-bold uppercase text-base leading-tight">{r.raceName}</div>
                  <div className="muted text-[11px] mt-1 flex items-center gap-1.5"><MapPin size={12} /> {r.circuitName} · {r.country}</div>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <CalendarDays size={14} className="accent" />
                  <span className="font-num font-bold">{fmtDateTime(r.date)}</span>
                  <span className="dim">· {utc ? fmtUtc(r.date) : fmtTime(r.date) + ' local'}</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {['fp1', 'fp2', 'fp3', 'qualifying'].map((k) => r.sessions?.[k]?.date && <div key={k} className="inset rounded border border-[var(--border)] px-2 py-1 text-[10px] flex justify-between gap-1">
                    <span className="eyebrow text-[9px]">{k === 'qualifying' ? 'QUALI' : k.toUpperCase()}</span>
                    <span className="font-num">{utc ? fmtUtc(r.sessions[k].date) : fmtTime(r.sessions[k].date)}</span>
                  </div>)}
                </div>
                {r.winner ? (
                  <div className="inset rounded-lg border border-[var(--border)] px-3 py-2 flex items-center gap-2 mt-auto">
                    <Trophy size={15} style={{ color: 'var(--gold)' }} />
                    <div className="min-w-0 flex-1">
                      <div className="eyebrow text-[9px]">Winner</div>
                      <div className="text-xs font-bold truncate">{r.winner.name}</div>
                    </div>
                    <Badge tone="gold">P1</Badge>
                  </div>
                ) : <div className="mt-auto text-[11px] dim flex items-center gap-1"><Clock size={12} /> Winner not yet decided</div>}
                <button onClick={() => setSelected(r)} className="w-full py-2 rounded-lg border border-[var(--border)] inset text-xs font-display font-bold uppercase tracking-wider hover:border-[var(--red)] hover:accent transition flex items-center justify-center gap-1">Session Details <ChevronRight size={14} /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'practice' && (
        <div className="panel overflow-x-auto">
          <table className="f1-table">
            <thead><tr><th>Round</th><th>Grand Prix</th><th>FP1</th><th>FP2</th><th>FP3</th><th>Status</th></tr></thead>
            <tbody>
              {calendar.map((r) => (
                <tr key={r.round}>
                  <td className="font-display font-bold accent">R{String(r.round).padStart(2, '0')}</td>
                  <td className="font-semibold text-xs">{r.raceName}</td>
                  {['fp1', 'fp2', 'fp3'].map((k) => <td key={k} className="text-xs font-num">{r.sessions?.[k]?.date ? (utc ? fmtUtc(r.sessions[k].date) : fmtDateTime(r.sessions[k].date).replace(/^\w{3},\s*/, '')) : '—'}</td>)}
                  <td><StatusBadge status={r.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'qualifying' && (
        <div className="panel overflow-x-auto">
          <table className="f1-table">
            <thead><tr><th>Round</th><th>Grand Prix</th><th>Circuit</th><th>Qualifying</th><th>Sprint Qualifying</th><th>Status</th><th>Pole Sitter</th></tr></thead>
            <tbody>
              {calendar.map((r) => {
                const q = seasonData.qualiResultsByRound?.[r.round]?.find((x) => x.gridPosition === 1);
                return (
                  <tr key={r.round}>
                    <td className="font-display font-bold accent">R{String(r.round).padStart(2, '0')}</td>
                    <td className="font-semibold text-xs">{r.raceName}</td>
                    <td className="muted text-xs">{r.circuitName}</td>
                    <td className="text-xs font-num">{r.sessions?.qualifying?.date ? (utc ? fmtUtc(r.sessions.qualifying.date) : fmtDateTime(r.sessions.qualifying.date).replace(/^\w{3},\s*/, '')) : '—'}</td>
                    <td className="text-xs font-num">{r.sessions?.sprintQualifying?.date ? (utc ? fmtUtc(r.sessions.sprintQualifying.date) : fmtDateTime(r.sessions.sprintQualifying.date).replace(/^\w{3},\s*/, '')) : '—'}</td>
                    <td><StatusBadge status={r.status} /></td>
                    <td className="text-xs font-semibold">{q ? q.name : <span className="dim">Not in snapshot</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'results' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <label className="eyebrow">Select Race:</label>
            <select id="race-round" onChange={(e) => {
              const r = seasonData.calendar.find((x) => x.round === Number(e.target.value));
              if (r) setSelected(r);
            }} defaultValue={seasonData.latestRace?.round || calendar[0]?.round} className="inset border border-[var(--border)] rounded-lg px-3 py-2 text-xs outline-none">
              {seasonData.calendar.filter((r) => r.status === 'Completed').map((r) => <option key={r.round} value={r.round}>R{r.round} · {r.raceName}</option>)}
            </select>
          </div>
          {selected?.results?.length ? (
            <div className="panel overflow-x-auto">
              <div className="p-4 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="eyebrow">Official Classification</div>
                  <div className="font-display font-bold text-lg uppercase">{selected.raceName}</div>
                </div>
                <Badge tone="green">{selected.results.length} CLASSIFIED</Badge>
              </div>
              <table className="f1-table">
                <thead><tr><th>Pos</th><th>Driver</th><th>Team</th><th>Grid</th><th>Time / Status</th><th className="text-right">Points</th></tr></thead>
                <tbody>
                  {selected.results.map((x) => {
                    const d = seasonData.driverStandings.find((z) => z.driverId === x.driverId || z.name === x.name);
                    const team = seasonData.constructorStandings.find((t) => t.teamId === x.teamId);
                    return (
                      <tr key={`${x.driverId}-${x.position}`}>
                        <td className="font-display font-black text-lg" style={{ color: x.position === 1 ? 'var(--gold)' : x.position === 2 ? 'var(--silver)' : x.position === 3 ? 'var(--bronze)' : 'var(--muted)' }}>P{x.position ?? '—'}</td>
                        <td>
                          <div className="flex items-center gap-2">
                            <DriverPortrait driver={{ name: d?.name || x.name, image: d?.image ?? null, number: d?.number ?? x.number, teamColour: team?.color }} className="w-8 h-10" glow={false} />
                            <span className="font-semibold text-sm">{d?.name || x.name}</span>
                          </div>
                        </td>
                        <td className="text-xs muted">{team?.shortName || x.teamId || '—'}</td>
                        <td className="font-num text-xs">{x.gridPosition ?? '—'}</td>
                        <td className="text-xs muted">{x.retired ? 'DNF' : (x.fastLap ? `FL ${x.fastLap}` : x.time || '—')}</td>
                        <td className="font-num font-bold text-right">{x.points ?? 0}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="Detailed classification unavailable" message={`Full race classification is only bundled for the current ${seasonData.season} season. Select the ${seasonData.season} season in Settings for round-by-round results, or view winners in the Race Winners section.`} action={<button onClick={() => navigate('winners')} className="px-4 py-2 rounded-lg bg-[#e8002d] text-white text-xs font-display font-bold uppercase">View Race Winners</button>} />
          )}
        </div>
      )}

      {/* Session detail modal */}
      <Modal open={!!selected} onClose={() => setSelected(null)} eyebrow={selected ? `Round ${selected.round} · ${selected.country}` : ''} title={selected?.raceName || ''}>
        {selected && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-[1.2fr_1fr] gap-5 items-center">
              <div className="inset rounded-xl border border-[var(--border)] p-5 grid-bg flex items-center justify-center min-h-[190px]">
                {selected.circuitImage ? <Img src={selected.circuitImage} alt={selected.circuitName} fallback={null} className="max-h-44 object-contain" /> : <MapPin size={40} className="dim" />}
              </div>
              <div className="space-y-3 text-sm">
                <div className="flex items-center gap-2"><StatusBadge status={selected.status} /><span className="muted text-xs">{fmtDate(selected.date)}</span></div>
                <div><div className="eyebrow text-[10px]">Circuit</div><div className="font-semibold">{selected.circuitName}</div></div>
                <div><div className="eyebrow text-[10px]">Location</div><div className="font-semibold flex items-center gap-1.5">{selected.countryFlag && <CountryFlag src={selected.countryFlag} country={selected.country} className="w-5 h-3.5" />}{selected.location}, {selected.country}</div></div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="inset rounded-lg p-2"><div className="eyebrow text-[9px]">Laps</div><div className="font-num font-bold">{selected.laps ?? '—'}</div></div>
                  <div className="inset rounded-lg p-2"><div className="eyebrow text-[9px]">Length</div><div className="font-num font-bold text-xs">{selected.circuitLength || '—'}</div></div>
                  <div className="inset rounded-lg p-2"><div className="eyebrow text-[9px]">Corners</div><div className="font-num font-bold">{selected.corners ?? '—'}</div></div>
                </div>
              </div>
            </div>
            <div>
              <div className="eyebrow mb-2 flex items-center gap-1.5"><Timer size={13} /> Session Schedule {utc ? '(UTC)' : '(Local)'}</div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                {Object.entries(selected.sessions || {}).filter(([, v]) => v?.date).map(([k, v]) => (
                  <SessionCell key={k} label={v.name || k.toUpperCase()} date={v.date} utc={utc} />
                ))}
              </div>
            </div>
            {selected.winner && (
              <div className="panel p-4 flex items-center gap-4" style={{ borderColor: 'rgba(245,196,81,.3)' }}>
                <Trophy size={26} style={{ color: 'var(--gold)' }} />
                <div className="flex-1">
                  <div className="eyebrow">Race Winner</div>
                  <div className="font-display font-black text-lg uppercase">{selected.winner.name}</div>
                  <div className="muted text-xs">{selected.winner.teamName}</div>
                </div>
                <Badge tone="gold">P1</Badge>
              </div>
            )}
            {selected.fastLap && <div className="inset rounded-lg p-3 text-xs flex items-center gap-2"><Gauge size={15} className="accent" /> Fastest Lap: <span className="font-num font-bold">{selected.fastLap.time || JSON.stringify(selected.fastLap)}</span></div>}
          </div>
        )}
      </Modal>
    </div>
  );
}
