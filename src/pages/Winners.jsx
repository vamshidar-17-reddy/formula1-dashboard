import React, { useMemo, useState } from 'react';
import { Trophy, CalendarDays, Search, ChevronRight } from 'lucide-react';
import { useF1 } from '../lib/dataContext';
import { HERO } from '../lib/assets';
import { fmtDate } from '../lib/format';
import { SectionHeading, Badge, DriverPortrait, TeamLogo, EmptyState, Img } from '../components/UI';

export default function Winners({ tab = 'latest' }) {
  const { seasonData, historical, navigate } = useF1();
  const [activeTab, setActiveTab] = useState(tab);
  const [year, setYear] = useState(2026);
  const [query, setQuery] = useState('');
  React.useEffect(() => setActiveTab(tab), [tab]);

  const years = useMemo(() => Object.keys(historical?.seasons || {}).map(Number).sort((a, b) => b - a), [historical]);
  const seasonWinners = historical?.seasons?.[year] || [];
  const filtered = seasonWinners.filter((w) => !query || `${w.winnerName} ${w.raceName} ${w.teamName} ${w.country}`.toLowerCase().includes(query.toLowerCase()));

  if (!seasonData) return <EmptyState title="Loading winners" message="Fetching verified race winners…" />;

  const latestRace = seasonData.latestRace;
  const currentSeasonWinners = historical?.seasons?.[seasonData.season] || [];
  const lastHistorical = currentSeasonWinners.at(-1);
  const winnerName = lastHistorical?.winnerName || latestRace?.winner?.name || latestRace?.results?.[0]?.name;
  const winnerTeam = lastHistorical?.teamName || latestRace?.winner?.teamName;
  const winnerDriver = seasonData.driverStandings.find((d) => d.name === winnerName)
    || { name: winnerName, image: lastHistorical?.driverImage, teamColour: seasonData.constructorStandings.find((t) => t.teamName === winnerTeam)?.color };
  const winnerTeamObj = seasonData.constructorStandings.find((t) => t.teamId === lastHistorical?.teamId || t.teamName === winnerTeam);
  const podium = (latestRace?.results || []).slice(0, 3);
  const winsByDriver = currentSeasonWinners.reduce((m, w) => { m[w.winnerName] = (m[w.winnerName] || 0) + 1; return m; }, {});
  const topWinners = Object.entries(winsByDriver).sort((a, b) => b[1] - a[1]).slice(0, 5);

  return (
    <div className="space-y-6 animate-fade-up">
      <SectionHeading eyebrow="Race Victories" title="Race Winners"
        subtitle="Verified Grand Prix winners and podiums from official race classifications."
        action={<Badge tone="gold"><Trophy size={12} /> {currentSeasonWinners.length} WINNERS IN {seasonData.season}</Badge>} />

      <div className="flex gap-1.5 panel p-1 w-fit">
        {[['latest', 'Latest Winner'], ['history', 'Historical Winners']].map(([id, label]) => (
          <button key={id} onClick={() => setActiveTab(id)} className={`px-4 py-2 rounded-lg font-display font-bold text-xs uppercase tracking-wider transition ${activeTab === id ? 'bg-[#e8002d] text-white' : 'muted hover:text-[var(--text)]'}`}>{label}</button>
        ))}
      </div>

      {activeTab === 'latest' ? (
        <>
          <div className="panel relative overflow-hidden min-h-[300px] flex items-end">
            <Img src={HERO.italy} alt="F1 car racing" fallback={null} className="absolute inset-0 w-full h-full object-cover opacity-45" />
            <div className="absolute inset-0" style={{ background: 'linear-gradient(90deg, rgba(8,9,11,.96) 0%, rgba(8,9,11,.72) 55%, rgba(232,0,45,.18) 100%)' }} />
            <div className="absolute top-0 inset-x-0 h-1 red-bar" />
            <div className="relative z-10 w-full p-6 sm:p-9 grid grid-cols-1 md:grid-cols-[1fr_auto] gap-6 items-end">
              <div>
                <Badge tone="gold"><Trophy size={12} /> LATEST GRAND PRIX WINNER · {seasonData.season}</Badge>
                <div className="font-display font-black italic uppercase text-4xl sm:text-5xl lg:text-6xl leading-[0.92] mt-4 text-white">{winnerName || 'Unavailable'}</div>
                <div className="flex flex-wrap items-center gap-3 mt-4">
                  {winnerTeamObj?.logo && <TeamLogo src={winnerTeamObj.logo} alt={winnerTeam} className="h-8 w-auto" />}
                  <span className="text-white/85 font-semibold text-sm">{winnerTeam || '—'}</span>
                </div>
                <div className="muted text-xs mt-2 text-white/65">
                  <CalendarDays size={12} className="inline mr-1" /> {latestRace?.raceName || '—'} · {latestRace?.date ? fmtDate(latestRace.date) : ''}
                </div>
              </div>
              <DriverPortrait driver={{ ...winnerDriver, teamColour: winnerTeamObj?.color || 'var(--red)' }} className="w-44 h-56 sm:w-52 sm:h-64 justify-self-center md:justify-self-end" />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-5">
            <div className="panel p-5">
              <SectionHeading eyebrow={latestRace?.raceName || ''} title="Latest Podium" />
              {podium.length ? (
                <div className="space-y-3">
                  {podium.map((p, i) => {
                    const d = seasonData.driverStandings.find((x) => x.driverId === p.driverId || x.name === p.name);
                    const t = seasonData.constructorStandings.find((x) => x.teamId === p.teamId);
                    return (
                      <div key={p.driverId} className="inset rounded-xl border border-[var(--border)] p-3 flex items-center gap-4" style={{ borderLeft: `4px solid ${t?.color || 'var(--red)'}` }}>
                        <div className="font-display font-black text-3xl w-10" style={{ color: i === 0 ? 'var(--gold)' : i === 1 ? 'var(--silver)' : 'var(--bronze)' }}>P{i + 1}</div>
                        <DriverPortrait driver={{ name: d?.name || p.name, image: d?.image ?? null, teamColour: t?.color }} className="w-14 h-16" />
                        <div className="flex-1 min-w-0">
                          <div className="font-display font-bold uppercase text-base truncate">{d?.name || p.name}</div>
                          <div className="muted text-xs flex items-center gap-2">{t?.logo && <TeamLogo src={t.logo} alt={t.teamName} className="h-4 w-10" />}{t?.shortName || p.teamId || '—'}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-num font-black text-xl">{p.points ?? 0}</div>
                          <div className="eyebrow text-[9px]">PTS</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : <EmptyState title="Podium classification unavailable" message="Detailed podium results are bundled for the current season only. Historical winners remain available." />}
            </div>

            <div className="panel p-5">
              <SectionHeading eyebrow={`${seasonData.season} Season`} title="Most Race Wins"
                action={<button onClick={() => setActiveTab('history')} className="accent text-xs font-display font-bold uppercase inline-flex items-center gap-1 hover:underline">All Winners <ChevronRight size={13} /></button>} />
              <div className="space-y-2.5">
                {topWinners.map(([name, count], i) => {
                  const d = seasonData.driverStandings.find((x) => x.name === name);
                  return (
                    <div key={name} className="inset rounded-lg border border-[var(--border)] p-2.5 flex items-center gap-3">
                      <span className="font-display font-black text-lg w-6" style={{ color: i === 0 ? 'var(--gold)' : 'var(--muted)' }}>{i + 1}</span>
                      <DriverPortrait driver={{ ...d, name: d?.name || name, teamColour: d?.teamColour || seasonData.constructorStandings.find((t) => t.teamId === d?.teamId)?.color }} className="w-9 h-11" glow={false} />
                      <div className="flex-1 min-w-0 text-sm font-semibold truncate">{name}</div>
                      <Badge tone={i === 0 ? 'gold' : 'neutral'}>{count} WINS</Badge>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="panel p-5">
            <SectionHeading eyebrow={`${seasonData.season} Winners by Round`} title="Season Victory Log"
              action={<button onClick={() => navigate('schedule/results')} className="accent text-xs font-display font-bold uppercase inline-flex items-center gap-1 hover:underline">Race Results <ChevronRight size={13} /></button>} />
            <div className="overflow-x-auto">
              <table className="f1-table">
                <thead><tr><th>Round</th><th>Grand Prix</th><th>Country</th><th>Winner</th><th>Team</th><th>Date</th></tr></thead>
                <tbody>
                  {currentSeasonWinners.map((w) => (
                    <tr key={`${w.round}-${w.raceId}`}>
                      <td className="font-display font-bold accent">R{String(w.round).padStart(2, '0')}</td>
                      <td className="text-xs font-semibold">{w.raceName}</td>
                      <td className="muted text-xs">{w.country}</td>
                      <td><div className="flex items-center gap-2"><DriverPortrait driver={{ name: w.winnerName, image: w.driverImage, teamColour: seasonData.constructorStandings.find((t) => t.teamId === w.teamId)?.color }} className="w-7 h-9" glow={false} /><span className="text-xs font-bold">{w.winnerName}</span></div></td>
                      <td className="text-xs muted flex items-center gap-1.5">{w.teamLogo && <TeamLogo src={w.teamLogo} alt={w.teamName} className="w-9 h-5" />}{w.teamName}</td>
                      <td className="muted text-xs">{fmtDate(w.date)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <label className="eyebrow">Season:</label>
              <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="inset border border-[var(--border)] rounded-lg px-3 py-2 text-xs font-bold outline-none">
                {years.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
              <Badge>{filtered.length} RACES</Badge>
            </div>
            <div className="flex items-center gap-2 inset rounded-lg border border-[var(--border)] px-2.5 py-1.5">
              <Search size={14} className="dim" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search winner / GP…" className="bg-transparent outline-none text-xs w-44 placeholder:text-[var(--dim)]" />
            </div>
          </div>
          {filtered.length ? (
            <div className="panel overflow-x-auto">
              <table className="f1-table">
                <thead><tr><th>Round</th><th>Grand Prix</th><th>Circuit / Country</th><th>Winner</th><th>Team</th><th>Date</th></tr></thead>
                <tbody>
                  {filtered.map((w) => (
                    <tr key={`${w.round}-${w.raceId}`}>
                      <td className="font-display font-bold accent">R{String(w.round).padStart(2, '0')}</td>
                      <td className="text-xs font-semibold">{w.raceName}</td>
                      <td className="muted text-xs">{w.circuitName} · {w.country}</td>
                      <td><div className="flex items-center gap-2"><DriverPortrait driver={{ name: w.winnerName, image: w.driverImage, teamColour: seasonData.constructorStandings.find((t) => t.teamId === w.teamId)?.color }} className="w-7 h-9" glow={false} /><span className="text-xs font-bold">{w.winnerName}</span></div></td>
                      <td className="text-xs muted flex items-center gap-1.5">{w.teamLogo && <TeamLogo src={w.teamLogo} alt={w.teamName} className="w-9 h-5" />}{w.teamName}</td>
                      <td className="muted text-xs">{fmtDate(w.date)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <EmptyState title="No winners found" message="No historical race winners match this filter." />}
        </div>
      )}
    </div>
  );
}
