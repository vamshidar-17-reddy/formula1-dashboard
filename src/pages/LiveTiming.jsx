import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Radio, Clock, Gauge, Timer, Wrench, CloudSun, AlertCircle, RefreshCw, Database, Info, Flag } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RTooltip, ResponsiveContainer, BarChart, Bar, Cell } from 'recharts';
import { useF1 } from '../lib/dataContext';
import { checkLiveSession, fetchSessionStreams, OPENF1 } from '../lib/api';
import { fetchJson } from '../lib/api';
import { SectionHeading, Badge, StatusBadge, DriverPortrait, Stat, EmptyState, RefreshButton, Skeleton } from '../components/UI';
import { ChartBox, ChartTooltip, axisStyle, gridStyle } from '../components/Charts';
import { fmtDateTime, fmtLap, fmtUtc } from '../lib/format';
import { FALLBACK_DRIVER } from '../lib/assets';

const TABS = [
  { id: 'positions', label: 'Positions', icon: Flag },
  { id: 'laps', label: 'Lap Times & Sectors', icon: Timer },
  { id: 'pits', label: 'Pit Stops & Tyres', icon: Wrench },
  { id: 'telemetry', label: 'Speed & Telemetry', icon: Gauge },
  { id: 'weather', label: 'Weather', icon: CloudSun },
];

function bestOf(laps) {
  let best = null;
  for (const l of laps || []) {
    if (l.lap_duration && (!best || l.lap_duration < best.lap_duration)) best = l;
  }
  return best;
}

function latestByDriver(rows, key = 'driver_number') {
  const map = new Map();
  for (const r of rows || []) map.set(r[key], r);
  return map;
}

export default function LiveTiming() {
  const { seasonData, timingReplay, liveState, setLiveState } = useF1();
  const [tab, setTab] = useState('positions');
  const [streams, setStreams] = useState(null);
  const [telemetry, setTelemetry] = useState(null);
  const [checking, setChecking] = useState(false);
  const [lastPoll, setLastPoll] = useState(null);
  const [streamErrors, setStreamErrors] = useState([]);

  const driverByNumber = useMemo(() => {
    const m = new Map();
    for (const d of seasonData?.driverStandings || []) {
      if (d.number != null) m.set(Number(d.number), d);
    }
    return m;
  }, [seasonData]);

  const driverInfo = useCallback((num) => driverByNumber.get(Number(num)) || ({
    name: `Driver #${num}`, shortName: `#${num}`, number: num, image: FALLBACK_DRIVER, teamColour: '#e8002d',
  }), [driverByNumber]);

  const pollLive = useCallback(async (sessionKey) => {
    const res = await fetchSessionStreams(sessionKey, true);
    setStreams(res.streams);
    setStreamErrors(res.errors);
    setLastPoll(new Date());
    // Telemetry sample: real car_data for the most recent 60 seconds
    const now = new Date();
    const from = new Date(now.getTime() - 60000).toISOString();
    const to = now.toISOString();
    const cd = await fetchJson(`${OPENF1}/car_data?session_key=${sessionKey}&date>${encodeURIComponent(from)}&date<${encodeURIComponent(to)}`, {
      key: `openf1:car_data:${sessionKey}:${Math.floor(now.getTime() / 60000)}`, ttl: 30000, timeout: 9000,
    });
    if (cd.data?.length) setTelemetry(cd.data);
  }, []);

  const checkNow = useCallback(async () => {
    setChecking(true);
    try {
      const live = await checkLiveSession(true);
      setLiveState(live);
      if (live.isLive && live.session?.session_key) await pollLive(live.session.session_key);
      else { setStreams(null); setTelemetry(null); }
    } finally { setChecking(false); }
  }, [pollLive, setLiveState]);

  useEffect(() => {
    if (!liveState.isLive || !liveState.session?.session_key) return;
    pollLive(liveState.session.session_key).catch(() => {});
    const id = setInterval(() => pollLive(liveState.session.session_key).catch(() => {}), 30000);
    return () => clearInterval(id);
  }, [liveState.isLive, liveState.session?.session_key, pollLive]);

  const isLive = liveState.isLive;
  const replay = timingReplay;

  // Unified view model: live streams when active, otherwise last-session real replay
  const positions = useMemo(() => {
    if (isLive && streams?.position) {
      return [...latestByDriver(streams.position).entries()]
        .map(([num, p]) => ({ driver_number: num, position: p.position, date: p.date }))
        .sort((a, b) => a.position - b.position);
    }
    return replay?.positions || [];
  }, [isLive, streams, replay]);

  const laps = useMemo(() => {
    if (isLive && streams?.laps) return streams.laps;
    return replay?.laps || [];
  }, [isLive, streams, replay]);

  const bestLaps = useMemo(() => {
    if (isLive && streams?.laps) {
      const map = new Map();
      for (const l of streams.laps) {
        if (l.lap_duration && (!map.has(l.driver_number) || l.lap_duration < map.get(l.driver_number).lap_duration)) {
          map.set(l.driver_number, { lap_number: l.lap_number, lap_duration: l.lap_duration, sector1: l.duration_sector_1, sector2: l.duration_sector_2, sector3: l.duration_sector_3 });
        }
      }
      return Object.fromEntries(map);
    }
    return replay?.bestLaps || {};
  }, [isLive, streams, replay]);

  const pitStops = useMemo(() => (isLive ? (streams?.pit || []) : (replay?.pitStops || [])), [isLive, streams, replay]);
  const stints = useMemo(() => (isLive ? (streams?.stints || []) : (replay?.stints || [])), [isLive, streams, replay]);
  const weather = useMemo(() => (isLive ? (streams?.weather || []).slice(-4) : (replay?.weather || [])), [isLive, streams, replay]);
  const maxLap = useMemo(() => Math.max(0, ...laps.map((l) => l.lap_number || 0)), [laps]);

  // Telemetry speed summary
  const telemetrySpeed = useMemo(() => {
    if (isLive && telemetry?.length) {
      const stats = new Map();
      for (const c of telemetry) {
        if (typeof c.speed !== 'number') continue;
        const s = stats.get(c.driver_number) || { max: 0, sum: 0, n: 0, gear: 0, drs: 0 };
        s.max = Math.max(s.max, c.speed); s.sum += c.speed; s.n++;
        if (c.n_gear > s.gear) s.gear = c.n_gear;
        if (c.drs) s.drs++;
        stats.set(c.driver_number, s);
      }
      return Object.fromEntries([...stats.entries()].map(([n, s]) => [n, { maxSpeed: s.max, avgSpeed: Math.round(s.sum / s.n), topGear: s.gear, drsSamples: s.drs }]));
    }
    return replay?.telemetrySpeed || {};
  }, [isLive, telemetry, replay]);

  const speedTrace = replay?.speedTraceSample || [];
  const speedChartData = Object.entries(telemetrySpeed)
    .map(([num, v]) => ({ name: driverInfo(num).shortName || `#${num}`, max: v.maxSpeed, avg: v.avgSpeed, color: driverInfo(num).teamColour }))
    .sort((a, b) => b.max - a.max);

  if (!seasonData) return <PageSkeleton />;

  return (
    <div className="space-y-6 animate-fade-up">
      <SectionHeading
        eyebrow="OpenF1 Timing Cloud"
        title="Live Timing"
        subtitle="Positions, laps, sectors, pit stops, telemetry and weather — clearly labelled LIVE or REPLAY."
        action={<div className="flex items-center gap-2">
          {isLive ? <StatusBadge live /> : <Badge tone="gold"><Database size={12} /> REPLAY MODE</Badge>}
          <RefreshButton onClick={checkNow} loading={checking} label="Check Live" />
        </div>}
      />

      {/* HONEST STATUS BANNER */}
      {isLive ? (
        <div className="panel p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3" style={{ borderColor: 'rgba(232,0,45,.5)', background: 'linear-gradient(90deg, rgba(232,0,45,.16), var(--surface))' }}>
          <div className="flex items-center gap-3">
            <span className="w-3 h-3 rounded-full live-dot" style={{ background: '#ff4769' }} />
            <div>
              <div className="font-display font-black uppercase text-sm text-[#ff4769]">LIVE SESSION IN PROGRESS</div>
              <div className="muted text-xs">{liveState.session?.meeting_name || liveState.session?.session_name} · {liveState.session?.circuit_short_name} · Started {fmtDateTime(liveState.session?.date_start)}</div>
            </div>
          </div>
          <div className="muted text-[11px]">{lastPoll ? `Last poll ${lastPoll.toLocaleTimeString()} · auto-refresh 30s` : 'Polling OpenF1…'}</div>
        </div>
      ) : (
        <div className="panel p-4 sm:p-5 flex flex-wrap items-start justify-between gap-4" style={{ borderColor: 'rgba(245,196,81,.35)', background: 'linear-gradient(90deg, rgba(245,196,81,.09), var(--surface))' }}>
          <div className="flex items-start gap-3 max-w-3xl">
            <AlertCircle size={20} style={{ color: 'var(--gold)' }} className="shrink-0 mt-0.5" />
            <div>
              <div className="font-display font-black uppercase text-sm" style={{ color: 'var(--gold)' }}>NO LIVE SESSION IN PROGRESS</div>
              <p className="muted text-xs mt-1 leading-relaxed">
                OpenF1 reports no active F1 session right now (the {seasonData.season} championship concluded on 6 December 2026;
                the next session is the 2027 Bahrain Grand Prix weekend). No simulated or fabricated live data is shown.
                Below is a <strong style={{ color: 'var(--text)' }}>real historical telemetry replay</strong> from the last completed session
                {replay ? ` (OpenF1 session #${replay.sessionKey}, Abu Dhabi 2026 Race)` : ''}.
              </p>
            </div>
          </div>
          <Badge tone="gold"><Database size={12} /> VERIFIED REPLAY · NOT LIVE</Badge>
        </div>
      )}

      {streamErrors.length > 0 && (
        <div className="panel p-3 text-xs muted flex items-start gap-2">
          <Info size={14} className="accent shrink-0 mt-0.5" />
          <span>Some OpenF1 endpoints were unavailable: {streamErrors.join(' · ')}. Values from unavailable endpoints are not displayed.</span>
        </div>
      )}

      {/* SESSION METRICS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label="Session Status" value={isLive ? 'LIVE' : 'REPLAY'} accent={isLive ? '#ff4769' : 'var(--gold)'} sub={isLive ? 'OpenF1 real-time' : 'Last completed session'} />
        <Stat label="Lap Number" value={maxLap || '—'} sub={isLive ? 'Current race lap' : `Max lap in replay (${laps.length} lap records)`} />
        <Stat label="Classified Drivers" value={positions.length || '—'} sub="From OpenF1 positions" />
        <Stat label="Pit Stops" value={pitStops.length || '—'} sub="Recorded in session" />
      </div>

      {/* TABS */}
      <div className="flex flex-wrap gap-1.5 panel p-1 w-fit">
        {TABS.map((t) => {
          const Icon = t.icon;
          return <button key={t.id} onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 rounded-lg font-display font-bold text-xs uppercase tracking-wider inline-flex items-center gap-1.5 transition ${tab === t.id ? 'bg-[#e8002d] text-white' : 'muted hover:text-[var(--text)]'}`}>
            <Icon size={13} /> {t.label}
          </button>;
        })}
      </div>

      {/* POSITIONS */}
      {tab === 'positions' && (
        <div className="panel overflow-x-auto">
          <div className="p-4 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
            <div className="font-display font-bold uppercase text-sm">{isLive ? 'Live Driver Positions' : 'Final Session Positions — Replay'}</div>
            <Badge tone={isLive ? 'red' : 'gold'}>{isLive ? 'LIVE' : 'REPLAY'}</Badge>
          </div>
          {positions.length ? (
            <table className="f1-table">
              <thead><tr><th>Pos</th><th>Driver</th><th>Team</th><th>Best Lap</th><th>Sector 1</th><th>Sector 2</th><th>Sector 3</th><th>Pits</th><th>Tyre</th></tr></thead>
              <tbody>
                {positions.map((p) => {
                  const d = driverInfo(p.driver_number);
                  const bl = bestLaps[p.driver_number];
                  const pits = pitStops.filter((x) => x.driver_number === p.driver_number).length;
                  const lastStint = stints.filter((x) => x.driver_number === p.driver_number).at(-1);
                  return (
                    <tr key={p.driver_number}>
                      <td className="font-display font-black text-xl" style={{ color: p.position <= 3 ? (p.position === 1 ? 'var(--gold)' : p.position === 2 ? 'var(--silver)' : 'var(--bronze)') : 'var(--muted)' }}>{String(p.position).padStart(2, '0')}</td>
                      <td><div className="flex items-center gap-2.5"><DriverPortrait driver={d} className="w-9 h-11" glow={false} /><div><div className="font-semibold text-xs">{d.name}</div><div className="muted text-[10px]">#{p.driver_number} · {d.shortName || ''}</div></div></div></td>
                      <td className="text-xs muted flex items-center gap-1.5"><span className="w-1 h-5 rounded" style={{ background: d.teamColour }} />{d.teamName || '—'}</td>
                      <td className="font-num font-bold text-sm">{fmtLap(bl?.lap_duration)}</td>
                      <td className="font-num text-xs muted">{bl?.sector1 ? bl.sector1.toFixed(3) : '—'}</td>
                      <td className="font-num text-xs muted">{bl?.sector2 ? bl.sector2.toFixed(3) : '—'}</td>
                      <td className="font-num text-xs muted">{bl?.sector3 ? bl.sector3.toFixed(3) : '—'}</td>
                      <td className="font-num text-xs">{pits}</td>
                      <td><Badge>{lastStint?.compound || '—'}</Badge></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : <EmptyState title="No position data" message="OpenF1 has no position records for the current selection." />}
        </div>
      )}

      {/* LAPS & SECTORS */}
      {tab === 'laps' && (
        <div className="space-y-4">
          <div className="panel overflow-x-auto">
            <div className="p-4 border-b border-[var(--border)] flex items-center justify-between"><div className="font-display font-bold uppercase text-sm">Best Lap &amp; Sector Times</div><Badge tone={isLive ? 'red' : 'gold'}>{isLive ? 'LIVE' : 'REPLAY'}</Badge></div>
            <table className="f1-table">
              <thead><tr><th>Driver</th><th>Lap</th><th>Best Lap Time</th><th>S1</th><th>S2</th><th>S3</th><th>Total (S1+S2+S3)</th></tr></thead>
              <tbody>
                {Object.entries(bestLaps).sort((a, b) => (a[1].lap_duration || 999) - (b[1].lap_duration || 999)).map(([num, l]) => {
                  const d = driverInfo(num);
                  const total = (l.sector1 || 0) + (l.sector2 || 0) + (l.sector3 || 0);
                  return (
                    <tr key={num}>
                      <td className="text-xs font-semibold flex items-center gap-2"><span className="w-1 h-5 rounded" style={{ background: d.teamColour }} />{d.name} <span className="muted">#{num}</span></td>
                      <td className="font-num text-xs muted">L{l.lap_number}</td>
                      <td className="font-num font-bold text-sm">{fmtLap(l.lap_duration)}</td>
                      <td className="font-num text-xs">{l.sector1 ? l.sector1.toFixed(3) : '—'}</td>
                      <td className="font-num text-xs">{l.sector2 ? l.sector2.toFixed(3) : '—'}</td>
                      <td className="font-num text-xs">{l.sector3 ? l.sector3.toFixed(3) : '—'}</td>
                      <td className="font-num text-xs muted">{total ? total.toFixed(3) : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {laps.length > 0 && (
            <div className="panel p-4">
              <div className="font-display font-bold uppercase text-sm mb-1">Lap Duration Trace</div>
              <div className="muted text-[11px] mb-3">Last {Math.min(laps.length, 200)} OpenF1 lap records in this session</div>
              <div style={{ height: 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={laps.slice(-200).map((l, i) => ({ i: i + 1, driver: driverInfo(l.driver_number).shortName, duration: l.lap_duration }))} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
                    <CartesianGrid {...gridStyle} />
                    <XAxis dataKey="i" {...axisStyle} />
                    <YAxis {...axisStyle} domain={['dataMin - 1', 'dataMax + 1']} tickFormatter={(v) => `${Math.round(v)}s`} />
                    <RTooltip content={<ChartTooltip formatter={(v) => fmtLap(v)} />} />
                    <Line type="monotone" dataKey="duration" name="Lap Time" stroke="#e8002d" dot={false} strokeWidth={1.6} connectNulls />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      )}

      {/* PITS & TYRES */}
      {tab === 'pits' && (
        <div className="grid grid-cols-1 xl:grid-cols-[1.2fr_1fr] gap-5">
          <div className="panel overflow-x-auto">
            <div className="p-4 border-b border-[var(--border)] font-display font-bold uppercase text-sm">Pit Stops ({pitStops.length})</div>
            {pitStops.length ? (
              <table className="f1-table">
                <thead><tr><th>Driver</th><th>Lap</th><th>Station Duration</th><th>Time (UTC)</th></tr></thead>
                <tbody>
                  {pitStops.map((p, i) => {
                    const d = driverInfo(p.driver_number);
                    return (
                      <tr key={i}>
                        <td className="text-xs font-semibold flex items-center gap-2"><span className="w-1 h-5 rounded" style={{ background: d.teamColour }} />{d.name}</td>
                        <td className="font-num text-xs">L{p.lap_number}</td>
                        <td className="font-num font-bold text-sm">{p.pit_duration ? `${p.pit_duration.toFixed(3)}s` : '—'}</td>
                        <td className="font-num text-xs muted">{p.date ? fmtUtc(p.date) : '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : <EmptyState title="No pit stops recorded" message="OpenF1 has no pit stop data for this session." />}
          </div>
          <div className="panel overflow-x-auto">
            <div className="p-4 border-b border-[var(--border)] font-display font-bold uppercase text-sm">Tyre Stints ({stints.length})</div>
            {stints.length ? (
              <table className="f1-table">
                <thead><tr><th>Driver</th><th>Stint</th><th>Compound</th><th>Laps</th><th>Start Age</th></tr></thead>
                <tbody>
                  {stints.map((s, i) => {
                    const d = driverInfo(s.driver_number);
                    return (
                      <tr key={i}>
                        <td className="text-xs font-semibold">{d.shortName || `#${s.driver_number}`}</td>
                        <td className="font-num text-xs">{s.stint_number}</td>
                        <td><Badge>{s.compound || '—'}</Badge></td>
                        <td className="font-num text-xs">{s.lap_start ?? '—'}–{s.lap_end ?? '—'}</td>
                        <td className="font-num text-xs muted">{s.tyre_age_at_start ?? '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : <EmptyState title="No stint data" message="OpenF1 stint data is unavailable for this session." />}
          </div>
        </div>
      )}

      {/* TELEMETRY */}
      {tab === 'telemetry' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2 text-xs muted">
            <Badge tone={isLive ? 'red' : 'gold'}>{isLive ? 'LIVE car_data (last 60s)' : 'REPLAY car_data sample'}</Badge>
            <span>{isLive ? 'Real-time OpenF1 car_data sampled for the last 60 seconds.' : `Real OpenF1 car_data speed telemetry from session #${replay?.sessionKey} (13:40–13:41 UTC).`}</span>
          </div>
          <ChartBox title="Top Speed by Driver (km/h)" subtitle="Real OpenF1 car_data telemetry" height={340}>
            <BarChart data={speedChartData} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid {...gridStyle} />
              <XAxis dataKey="name" {...axisStyle} angle={-35} textAnchor="end" height={60} interval={0} />
              <YAxis {...axisStyle} domain={[0, 400]} />
              <RTooltip content={<ChartTooltip />} />
              <Bar dataKey="max" name="Max Speed" radius={[4, 4, 0, 0]}>
                {speedChartData.map((d, i) => <Cell key={i} fill={d.color || '#e8002d'} />)}
              </Bar>
            </BarChart>
          </ChartBox>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            {speedTrace.length > 0 && (
              <ChartBox title="Speed Trace — Real Telemetry Sample" subtitle="Car #1 speed (km/h) across sampled OpenF1 car_data frames" height={250}>
                <LineChart data={speedTrace} margin={{ top: 4, right: 12, left: -8, bottom: 0 }}>
                  <CartesianGrid {...gridStyle} />
                  <XAxis dataKey="t" {...axisStyle} interval="preserveStartEnd" />
                  <YAxis {...axisStyle} domain={[0, 380]} />
                  <RTooltip content={<ChartTooltip />} />
                  <Line type="monotone" dataKey="speed" name="Speed" stroke="#e8002d" strokeWidth={2} dot={false} />
                </LineChart>
              </ChartBox>
            )}
            <div className="panel p-4">
              <div className="font-display font-bold uppercase text-sm mb-3">Telemetry Summary (Top Gear / Avg Speed)</div>
              <div className="overflow-x-auto max-h-64">
                <table className="f1-table">
                  <thead><tr><th>Driver</th><th>Max km/h</th><th>Avg km/h</th><th>Top Gear</th><th>DRS Frames</th></tr></thead>
                  <tbody>
                    {Object.entries(telemetrySpeed).sort((a, b) => b[1].maxSpeed - a[1].maxSpeed).map(([num, v]) => {
                      const d = driverInfo(num);
                      return <tr key={num}><td className="text-xs font-semibold">{d.shortName || `#${num}`}</td><td className="font-num font-bold">{v.maxSpeed}</td><td className="font-num">{v.avgSpeed ?? '—'}</td><td className="font-num">{v.topGear || '—'}</td><td className="font-num muted">{v.drsSamples}</td></tr>;
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* WEATHER */}
      {tab === 'weather' && (
        <div className="space-y-4">
          {weather.length ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {(() => {
                  const w = weather.at(-1);
                  return [
                    ['Air Temp', `${w.air_temperature ?? '—'} °C`],
                    ['Track Temp', `${w.track_temperature ?? '—'} °C`],
                    ['Humidity', `${w.humidity ?? '—'} %`],
                    ['Wind Speed', `${w.wind_speed ?? '—'} m/s`],
                  ].map(([l, v]) => <Stat key={l} label={l} value={v} />);
                })()}
              </div>
              <div className="panel overflow-x-auto">
                <table className="f1-table">
                  <thead><tr><th>Time (UTC)</th><th>Air °C</th><th>Track °C</th><th>Humidity %</th><th>Pressure (hPa)</th><th>Rainfall</th><th>Wind m/s</th><th>Wind Dir °</th></tr></thead>
                  <tbody>
                    {weather.slice().reverse().map((w, i) => (
                      <tr key={i}>
                        <td className="font-num text-xs">{fmtUtc(w.date)}</td>
                        <td className="font-num">{w.air_temperature ?? '—'}</td>
                        <td className="font-num">{w.track_temperature ?? '—'}</td>
                        <td className="font-num">{w.humidity ?? '—'}</td>
                        <td className="font-num">{w.pressure ?? '—'}</td>
                        <td className="font-num">{w.rainfall ?? '—'}</td>
                        <td className="font-num">{w.wind_speed ?? '—'}</td>
                        <td className="font-num">{w.wind_direction ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : <EmptyState title="Weather data unavailable" message="OpenF1 has no weather records for the current session." />}
        </div>
      )}
    </div>
  );
}
