import React, { useMemo, useState } from 'react';
import { Gauge, Users, BarChart3, TrendingUp, Trophy, Timer } from 'lucide-react';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, Cell, Area, AreaChart } from 'recharts';
import { useF1 } from '../lib/dataContext';
import { SectionHeading, Badge, Stat, DriverPortrait, TeamLogo, EmptyState } from '../components/UI';
import { ChartBox, ChartTooltip, CHART_COLORS, axisStyle, gridStyle } from '../components/Charts';
import { fmtLap } from '../lib/format';

const TABS = [
  { id: 'speed', label: 'Speed Comparison', icon: Gauge },
  { id: 'drivers', label: 'Driver Comparison', icon: Users },
  { id: 'performance', label: 'Performance Charts', icon: BarChart3 },
];

export default function Analytics({ tab = 'speed' }) {
  const { seasonData, timingReplay } = useF1();
  const [activeTab, setActiveTab] = useState(tab);
  const [driverA, setDriverA] = useState('');
  const [driverB, setDriverB] = useState('');
  React.useEffect(() => setActiveTab(tab), [tab]);

  const allDrivers = seasonData?.driverStandings || [];
  const a = allDrivers.find((d) => d.driverId === driverA) || allDrivers[0];
  const b = allDrivers.find((d) => d.driverId === driverB) || allDrivers[1] || allDrivers[0];

  const telemetryData = useMemo(() => {
    const map = new Map(allDrivers.map((d) => [Number(d.number), d]));
    return Object.entries(timingReplay?.telemetrySpeed || {})
      .map(([num, v]) => {
        const d = map.get(Number(num));
        return { name: d?.shortName || `#${num}`, max: v.maxSpeed, avg: v.avgSpeed, gear: v.topGear, color: d?.teamColour || '#e8002d', number: num };
      })
      .sort((x, y) => y.max - x.max);
  }, [timingReplay, allDrivers]);

  const bestLapData = useMemo(() => {
    const map = new Map(allDrivers.map((d) => [Number(d.number), d]));
    return Object.entries(timingReplay?.bestLaps || {})
      .map(([num, v]) => ({ name: map.get(Number(num))?.shortName || `#${num}`, lap: v.lap_duration, s1: v.sector1, s2: v.sector2, s3: v.sector3 }))
      .filter((x) => x.lap)
      .sort((x, y) => x.lap - y.lap);
  }, [timingReplay, allDrivers]);

  const rounds = seasonData?.calendar || [];
  const cumulativeTrend = useMemo(() => {
    if (!seasonData?.raceResultsByRound) return [];
    const top = [...allDrivers].sort((x, y) => y.points - x.points).slice(0, 5);
    return rounds.filter((r) => r.status === 'Completed').map((r) => {
      const row = { round: `R${r.round}` };
      const totals = {};
      for (const res of (seasonData.raceResultsByRound[r.round] || [])) {
        if (res.driverId) totals[res.driverId] = (totals[res.driverId] || 0) + (res.points || 0);
      }
      top.forEach((d) => {
        const prev = row[`_${d.driverId}`] || 0;
        row[`_${d.driverId}`] = prev + (totals[d.driverId] || 0);
        row[d.shortName || d.name] = row[`_${d.driverId}`];
      });
      return row;
    });
  }, [seasonData, allDrivers, rounds]);

  const teamData = useMemo(() => [...(seasonData?.constructorStandings || [])]
    .sort((a, b) => b.points - a.points)
    .map((t) => ({ name: t.shortName || t.teamName, points: t.points, wins: t.wins ?? 0, podiums: t.podiums ?? 0, color: t.color })), [seasonData]);

  if (!seasonData) return <EmptyState title="Loading analytics" message="Fetching verified performance data…" />;

  const headToHead = a && b ? [
    { metric: 'Championship Points', a: a.points, b: b.points },
    { metric: 'Wins', a: a.wins ?? 0, b: b.wins ?? 0 },
    { metric: 'Podiums', a: a.podiums ?? 0, b: b.podiums ?? 0 },
    { metric: 'Poles', a: a.poles ?? 0, b: b.poles ?? 0 },
    { metric: 'Points Finishes', a: a.pointFinishes ?? 0, b: b.pointFinishes ?? 0 },
  ] : [];

  const raceByRace = a?.finishes?.length ? a.finishes.map((f, i) => ({
    round: `R${f.round}`,
    [a.shortName || 'A']: f.points,
    ...(b?.finishes?.[i] ? { [b.shortName || 'B']: b.finishes[i].points } : {}),
  })) : [];

  return (
    <div className="space-y-6 animate-fade-up">
      <SectionHeading eyebrow={`${seasonData.season} Data Lab`} title="Analytics"
        subtitle="Real telemetry, championship trends and head-to-head driver performance."
        action={<Badge tone="red">VERIFIED DATA ONLY</Badge>} />

      <div className="flex flex-wrap gap-1.5 panel p-1 w-fit">
        {TABS.map((t) => {
          const Icon = t.icon;
          return <button key={t.id} onClick={() => setActiveTab(t.id)}
            className={`px-4 py-2 rounded-lg font-display font-bold text-xs uppercase tracking-wider inline-flex items-center gap-1.5 transition ${activeTab === t.id ? 'bg-[#e8002d] text-white' : 'muted hover:text-[var(--text)]'}`}>
            <Icon size={14} /> {t.label}
          </button>;
        })}
      </div>

      {activeTab === 'speed' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Stat label="Fastest Telemetry Speed" value={telemetryData[0] ? `${telemetryData[0].max} km/h` : '—'} sub={telemetryData[0]?.name} accent="var(--red)" />
            <Stat label="Fastest Lap" value={bestLapData[0] ? fmtLap(bestLapData[0].lap) : '—'} sub={bestLapData[0]?.name} />
            <Stat label="Drivers Sampled" value={telemetryData.length} sub="OpenF1 car_data" />
            <Stat label="Session" value={`#${timingReplay?.sessionKey ?? '—'}`} sub="Last completed session" />
          </div>
          {telemetryData.length ? (
            <>
              <ChartBox title="Top Speed & Average Speed Comparison" subtitle="Real OpenF1 car_data telemetry — highest recorded speed vs average in sampled window (km/h)" height={360}>
                <BarChart data={telemetryData} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid {...gridStyle} />
                  <XAxis dataKey="name" {...axisStyle} angle={-35} textAnchor="end" height={64} interval={0} />
                  <YAxis {...axisStyle} domain={[0, 380]} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(232,0,45,.07)' }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="max" name="Top Speed (km/h)" radius={[4, 4, 0, 0]}>
                    {telemetryData.map((d, i) => <Cell key={i} fill={d.color || CHART_COLORS[i % CHART_COLORS.length]} />)}
                  </Bar>
                  <Bar dataKey="avg" name="Avg Speed (km/h)" fill="rgba(255,255,255,.35)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ChartBox>
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                <ChartBox title="Fastest Lap Times" subtitle="Verified OpenF1 lap_duration (lower is better)" height={300}>
                  <BarChart data={bestLapData} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
                    <CartesianGrid {...gridStyle} />
                    <XAxis dataKey="name" {...axisStyle} angle={-35} textAnchor="end" height={64} interval={0} />
                    <YAxis {...axisStyle} domain={['dataMin - 1', 'dataMax + 1']} tickFormatter={(v) => `${Math.round(v)}s`} />
                    <Tooltip content={<ChartTooltip formatter={(v) => fmtLap(v)} />} />
                    <Bar dataKey="lap" name="Best Lap" fill="#e8002d" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ChartBox>
                <ChartBox title="Sector Time Breakdown (Fastest Lap)" subtitle="S1 / S2 / S3 in seconds" height={300}>
                  <BarChart data={bestLapData} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
                    <CartesianGrid {...gridStyle} />
                    <XAxis dataKey="name" {...axisStyle} angle={-35} textAnchor="end" height={64} interval={0} />
                    <YAxis {...axisStyle} />
                    <Tooltip content={<ChartTooltip formatter={(v) => `${v}s`} />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="s1" name="Sector 1" stackId="s" fill="#e8002d" />
                    <Bar dataKey="s2" name="Sector 2" stackId="s" fill="#27f4d2" />
                    <Bar dataKey="s3" name="Sector 3" stackId="s" fill="#f5c451" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ChartBox>
              </div>
            </>
          ) : <EmptyState title="Telemetry unavailable" message="No OpenF1 car_data telemetry snapshot was captured for comparison." />}
        </div>
      )}

      {activeTab === 'drivers' && (
        <div className="space-y-5">
          <div className="panel p-4 sm:p-5 flex flex-wrap items-end gap-4">
            <div>
              <label className="eyebrow block mb-1.5">Driver A</label>
              <select value={a?.driverId || ''} onChange={(e) => setDriverA(e.target.value)} className="inset border border-[var(--border)] rounded-lg px-3 py-2 text-xs font-semibold outline-none min-w-[190px]">
                {allDrivers.map((d) => <option key={d.driverId} value={d.driverId}>{d.name} ({d.teamName})</option>)}
              </select>
            </div>
            <div className="font-display font-black text-xl dim pb-1">VS</div>
            <div>
              <label className="eyebrow block mb-1.5">Driver B</label>
              <select value={b?.driverId || ''} onChange={(e) => setDriverB(e.target.value)} className="inset border border-[var(--border)] rounded-lg px-3 py-2 text-xs font-semibold outline-none min-w-[190px]">
                {allDrivers.map((d) => <option key={d.driverId} value={d.driverId}>{d.name} ({d.teamName})</option>)}
              </select>
            </div>
          </div>

          {a && b && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-4 items-stretch">
                {[a, b].map((d, idx) => (
                  <div key={d.driverId} className={`panel p-5 flex items-center gap-4 ${idx === 1 ? 'md:flex-row-reverse md:text-right' : ''}`} style={{ borderTop: `3px solid ${d.teamColour}` }}>
                    <DriverPortrait driver={d} className="w-28 h-36" />
                    <div>
                      <div className="eyebrow">{idx === 0 ? 'DRIVER A' : 'DRIVER B'} · P{d.position}</div>
                      <div className="font-display font-black uppercase text-2xl leading-tight mt-1">{d.name}</div>
                      <div className="muted text-xs mt-0.5">{d.flag} {d.nationality} · #{d.number}</div>
                      <div className="muted text-xs">{d.teamName}</div>
                      <div className="font-num font-black text-3xl mt-3" style={{ color: d.teamColour }}>{d.points} <span className="text-xs muted font-display">PTS</span></div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                <ChartBox title="Head-to-Head Statistics" subtitle="Official championship metrics" height={300}>
                  <BarChart data={headToHead} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
                    <CartesianGrid {...gridStyle} />
                    <XAxis dataKey="metric" {...axisStyle} interval={0} />
                    <YAxis {...axisStyle} allowDecimals={false} />
                    <Tooltip content={<ChartTooltip />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="a" name={a.shortName || a.name} fill={a.teamColour || '#e8002d'} radius={[4, 4, 0, 0]} />
                    <Bar dataKey="b" name={b.shortName || b.name} fill={b.teamColour || '#27f4d2'} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ChartBox>
                {raceByRace.length ? (
                  <ChartBox title="Race-by-Race Points" subtitle="Verified points scored per completed Grand Prix" height={300}>
                    <LineChart data={raceByRace} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
                      <CartesianGrid {...gridStyle} />
                      <XAxis dataKey="round" {...axisStyle} />
                      <YAxis {...axisStyle} allowDecimals={false} />
                      <Tooltip content={<ChartTooltip />} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Line type="monotone" dataKey={a.shortName || 'A'} stroke={a.teamColour || '#e8002d'} strokeWidth={2.5} dot={{ r: 3 }} />
                      <Line type="monotone" dataKey={b.shortName || 'B'} stroke={b.teamColour || '#27f4d2'} strokeWidth={2.5} dot={{ r: 3 }} />
                    </LineChart>
                  </ChartBox>
                ) : <EmptyState title="Race-by-race data unavailable" message="Per-round points are bundled for the current season only." />}
              </div>
            </>
          )}
        </div>
      )}

      {activeTab === 'performance' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Stat label="Season" value={seasonData.season} accent="var(--red)" />
            <Stat label="Total Driver Points" value={allDrivers.reduce((s, d) => s + d.points, 0)} />
            <Stat label="Total Constructor Points" value={teamData.reduce((s, t) => s + t.points, 0)} />
            <Stat label="Races Analysed" value={rounds.filter((r) => r.status === 'Completed').length} />
          </div>

          <ChartBox title="Constructor Performance — Points, Wins & Podiums" subtitle="Official championship standings sorted high → low" height={340}>
            <BarChart data={teamData} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid {...gridStyle} />
              <XAxis dataKey="name" {...axisStyle} angle={-30} textAnchor="end" height={64} interval={0} />
              <YAxis {...axisStyle} />
              <Tooltip content={<ChartTooltip />} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="points" name="Points" radius={[4, 4, 0, 0]}>
                {teamData.map((t, i) => <Cell key={i} fill={t.color || CHART_COLORS[i % CHART_COLORS.length]} />)}
              </Bar>
              <Bar dataKey="wins" name="Wins" fill="#f5c451" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ChartBox>

          {cumulativeTrend.length ? (
            <ChartBox title="Championship Points Trend — Top 5 Drivers" subtitle="Cumulative official points across the season" height={340}>
              <AreaChart data={cumulativeTrend} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid {...gridStyle} />
                <XAxis dataKey="round" {...axisStyle} />
                <YAxis {...axisStyle} />
                <Tooltip content={<ChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {[...allDrivers].sort((x, y) => y.points - x.points).slice(0, 5).map((d, i) => (
                  <Area key={d.driverId} type="monotone" dataKey={d.shortName || d.name} stroke={d.teamColour || CHART_COLORS[i]} fill={d.teamColour || CHART_COLORS[i]} fillOpacity={0.08} strokeWidth={2.2} />
                ))}
              </AreaChart>
            </ChartBox>
          ) : <EmptyState title="Season trend unavailable" message="Round-by-round points are bundled for the current season. Switch to the latest season in Settings." />}

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            <ChartBox title="Driver Points Distribution" subtitle="Top 12 championship scorers" height={320}>
              <BarChart data={[...allDrivers].sort((a, b) => b.points - a.points).slice(0, 12).map((d) => ({ name: d.shortName || d.name, points: d.points, color: d.teamColour }))} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid {...gridStyle} />
                <XAxis dataKey="name" {...axisStyle} angle={-35} textAnchor="end" height={64} interval={0} />
                <YAxis {...axisStyle} />
                <Tooltip content={<ChartTooltip />} />
                <Bar dataKey="points" name="Points" radius={[4, 4, 0, 0]}>
                  {[...allDrivers].sort((a, b) => b.points - a.points).slice(0, 12).map((d, i) => <Cell key={i} fill={d.teamColour || CHART_COLORS[i % CHART_COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ChartBox>
            <div className="panel p-5">
              <div className="font-display font-bold uppercase text-sm mb-3 flex items-center gap-2"><Trophy size={15} className="accent" /> Championship Summary</div>
              <div className="space-y-2.5">
                {teamData.slice(0, 6).map((t, i) => (
                  <div key={t.name} className="flex items-center gap-3">
                    <span className="font-display font-bold text-sm w-5" style={{ color: i === 0 ? 'var(--gold)' : 'var(--muted)' }}>{i + 1}</span>
                    <span className="w-1.5 h-6 rounded" style={{ background: t.color }} />
                    <span className="text-xs font-semibold flex-1 truncate">{t.name}</span>
                    <div className="w-32 h-2 rounded-full inset overflow-hidden"><div className="h-full rounded-full" style={{ width: `${(t.points / (teamData[0]?.points || 1)) * 100}%`, background: t.color }} /></div>
                    <span className="font-num font-bold text-sm w-12 text-right">{t.points}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
