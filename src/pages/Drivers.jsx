import React, { useMemo, useState } from 'react';
import { Search, Trophy, Medal, Flag, Hash, ChevronRight, Users, BarChart3 } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { useF1 } from '../lib/dataContext';
import { SectionHeading, Badge, DriverPortrait, Stat, EmptyState, ChangeIndicator } from '../components/UI';
import { ChartBox, ChartTooltip, CHART_COLORS, axisStyle, gridStyle } from '../components/Charts';
import DriverModal from '../components/DriverModal';
import { ordinal } from '../lib/format';

export default function Drivers({ tab = 'profiles' }) {
  const { seasonData, navigate } = useF1();
  const [activeTab, setActiveTab] = useState(tab);
  const [query, setQuery] = useState('');
  const [teamFilter, setTeamFilter] = useState('all');
  const [sort, setSort] = useState('position');
  const [selected, setSelected] = useState(null);

  React.useEffect(() => setActiveTab(tab), [tab]);

  const drivers = useMemo(() => {
    if (!seasonData) return [];
    let list = [...seasonData.driverStandings];
    if (teamFilter !== 'all') list = list.filter((d) => d.teamId === teamFilter);
    if (query) list = list.filter((d) => `${d.name} ${d.shortName} ${d.teamName} ${d.nationality}`.toLowerCase().includes(query.toLowerCase()));
    const key = sort === 'position' ? (a, b) => a.position - b.position : (a, b) => (b[sort] ?? 0) - (a[sort] ?? 0);
    return list.sort(key);
  }, [seasonData, query, teamFilter, sort]);

  if (!seasonData) return <EmptyState title="Loading drivers" message="Fetching official driver roster…" />;
  const all = seasonData.driverStandings;
  const topPoints = [...all].sort((a, b) => b.points - a.points).slice(0, 12).map((d) => ({ name: d.shortName || d.name, points: d.points, color: d.teamColour }));
  const topWins = [...all].sort((a, b) => (b.wins ?? 0) - (a.wins ?? 0) || b.points - a.points).slice(0, 10).map((d) => ({ name: d.shortName || d.name, wins: d.wins ?? 0, color: d.teamColour }));

  return (
    <div className="space-y-6 animate-fade-up">
      <SectionHeading eyebrow={`${seasonData.season} Roster`} title="Drivers"
        subtitle="Official driver profiles, headshots, nationality, team and championship statistics."
        action={<Badge tone="red">{all.length} DRIVERS</Badge>} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5 panel p-1">
          {[['profiles', 'Driver Profiles'], ['stats', 'Statistics']].map(([id, label]) => (
            <button key={id} onClick={() => setActiveTab(id)} className={`px-4 py-2 rounded-lg font-display font-bold text-xs uppercase tracking-wider transition ${activeTab === id ? 'bg-[#e8002d] text-white' : 'muted hover:text-[var(--text)]'}`}>{label}</button>
          ))}
        </div>
        {activeTab === 'profiles' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 inset rounded-lg border border-[var(--border)] px-2.5 py-1.5">
              <Search size={14} className="dim" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search driver…" className="bg-transparent outline-none text-xs w-36 placeholder:text-[var(--dim)]" />
            </div>
            <select value={teamFilter} onChange={(e) => setTeamFilter(e.target.value)} className="inset border border-[var(--border)] rounded-lg px-2.5 py-1.5 text-xs outline-none">
              <option value="all">All Teams</option>
              {seasonData.constructorStandings.map((t) => <option key={t.teamId} value={t.teamId}>{t.shortName || t.teamName}</option>)}
            </select>
            <select value={sort} onChange={(e) => setSort(e.target.value)} className="inset border border-[var(--border)] rounded-lg px-2.5 py-1.5 text-xs outline-none">
              <option value="position">Championship Pos</option>
              <option value="points">Points</option>
              <option value="wins">Wins</option>
              <option value="podiums">Podiums</option>
              <option value="poles">Poles</option>
            </select>
          </div>
        )}
      </div>

      {activeTab === 'profiles' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {drivers.map((d) => (
            <button key={d.driverId} onClick={() => setSelected(d)} className="panel panel-hover overflow-hidden text-left group">
              <div className="relative h-44 overflow-hidden" style={{ background: `linear-gradient(145deg, ${d.teamColour}33, rgba(0,0,0,.2) 65%)` }}>
                <div className="absolute inset-0 grid-bg opacity-35" />
                <div className="absolute top-3 left-3 flex items-center gap-1.5">
                  <Badge tone={d.position <= 3 ? 'gold' : 'neutral'}>P{String(d.position).padStart(2, '0')}</Badge>
                  <Badge style={{ borderColor: `${d.teamColour}66`, color: d.teamColour }}>#{d.number ?? '—'}</Badge>
                </div>
                <div className="absolute top-3 right-3 font-num font-black text-4xl opacity-20" style={{ color: d.teamColour }}>{d.shortName || ''}</div>
                <DriverPortrait driver={d} className="absolute bottom-0 right-1 w-36 h-44" />
                <div className="absolute bottom-2.5 left-3">
                  <div className="font-display font-black text-xl uppercase leading-none text-[var(--text)]">{d.shortName || d.name}</div>
                  <div className="muted text-[11px] mt-1">{d.flag} {d.nationality || '—'}</div>
                </div>
              </div>
              <div className="p-4 space-y-3">
                <div>
                  <div className="font-display font-bold uppercase text-sm truncate group-hover:accent transition">{d.name}</div>
                  <div className="muted text-[11px] truncate">{d.teamName || '—'}</div>
                </div>
                <div className="grid grid-cols-4 gap-1 inset rounded-lg border border-[var(--border)] py-2 text-center">
                  {[['PTS', d.points], ['WINS', d.wins ?? 0], ['POD', d.podiums ?? 0], ['POLE', d.poles ?? 0]].map(([l, v]) => (
                    <div key={l}><div className="font-num font-extrabold text-base leading-none">{v}</div><div className="eyebrow text-[8px] mt-1">{l}</div></div>
                  ))}
                </div>
                <div className="flex items-center justify-between text-[11px] muted">
                  <span className="inline-flex items-center gap-1">Rank change <ChangeIndicator change={d.change} /></span>
                  <span className="inline-flex items-center gap-1 accent font-display font-bold uppercase tracking-wider">Profile <ChevronRight size={13} /></span>
                </div>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Stat label="Drivers" value={all.length} />
            <Stat label="Race Winners" value={all.filter((d) => (d.wins ?? 0) > 0).length} accent="var(--red)" />
            <Stat label="Total Wins" value={all.reduce((a, d) => a + (d.wins ?? 0), 0)} />
            <Stat label="Podiums" value={all.reduce((a, d) => a + (d.podiums ?? 0), 0)} />
          </div>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            <ChartBox title="Championship Points — Top 12" subtitle={`Official ${seasonData.season} drivers' standings`} height={330}>
              <BarChart data={topPoints} layout="vertical" margin={{ top: 0, right: 24, left: 12, bottom: 0 }}>
                <CartesianGrid {...gridStyle} vertical horizontal={false} />
                <XAxis type="number" {...axisStyle} />
                <YAxis type="category" dataKey="name" {...axisStyle} width={54} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(232,0,45,.08)' }} />
                <Bar dataKey="points" name="Points" radius={[0, 4, 4, 0]}>
                  {topPoints.map((d, i) => <Cell key={i} fill={d.color || CHART_COLORS[i % CHART_COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ChartBox>
            <ChartBox title="Race Wins — Top 10" subtitle="Verified race victories" height={330}>
              <BarChart data={topWins} layout="vertical" margin={{ top: 0, right: 24, left: 12, bottom: 0 }}>
                <CartesianGrid {...gridStyle} vertical horizontal={false} />
                <XAxis type="number" allowDecimals={false} {...axisStyle} />
                <YAxis type="category" dataKey="name" {...axisStyle} width={54} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(232,0,45,.08)' }} />
                <Bar dataKey="wins" name="Wins" fill="#e8002d" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ChartBox>
          </div>
          <div className="panel overflow-x-auto">
            <div className="p-4 border-b border-[var(--border)] font-display font-bold uppercase text-sm">Complete Driver Statistics</div>
            <table className="f1-table">
              <thead><tr><th>Pos</th><th>Driver</th><th>Nat</th><th>Team</th><th>Pts</th><th>Wins</th><th>Podiums</th><th>Poles</th><th>Best</th><th>Δ</th></tr></thead>
              <tbody>
                {all.map((d) => (
                  <tr key={d.driverId} className="cursor-pointer" onClick={() => setSelected(d)}>
                    <td className="font-display font-black text-lg">{d.position}</td>
                    <td><div className="flex items-center gap-2"><DriverPortrait driver={d} className="w-7 h-9" glow={false} /><span className="font-semibold text-xs">{d.name}</span></div></td>
                    <td className="text-xs">{d.flag} <span className="muted">{d.nationality}</span></td>
                    <td className="text-xs muted">{d.teamName}</td>
                    <td className="font-num font-bold">{d.points}</td>
                    <td className="font-num">{d.wins ?? 0}</td>
                    <td className="font-num">{d.podiums ?? 0}</td>
                    <td className="font-num">{d.poles ?? 0}</td>
                    <td className="font-num muted">{d.bestFinish ? ordinal(d.bestFinish) : '—'}</td>
                    <td><ChangeIndicator change={d.change} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <DriverModal driver={selected} season={seasonData} calendar={seasonData.calendar} onClose={() => setSelected(null)} />
    </div>
  );
}
