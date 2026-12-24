import React, { useEffect, useState } from 'react';
import { Rocket, Trophy, CalendarDays, Newspaper, ArrowRight, Flag, ChevronRight, Clock, Radio, Zap, Users, BarChart3, MapPin } from 'lucide-react';
import { useF1 } from '../lib/dataContext';
import { asset, HERO } from '../lib/assets';
import { fmtDate, fmtDateTime, fmtTime, countdownParts, ordinal } from '../lib/format';
import { SectionHeading, Badge, StatusBadge, DriverPortrait, TeamLogo, CountryFlag, Stat, Skeleton, Img, EmptyState } from '../components/UI';

const QUICK = [
  { label: 'Grand Prix Calendar', sub: 'Full season schedule & sessions', to: 'schedule', icon: CalendarDays },
  { label: 'Drivers', sub: 'Profiles & season statistics', to: 'drivers', icon: Users },
  { label: 'Teams', sub: 'Constructors & lineups', to: 'teams', icon: Flag },
  { label: 'World Championship', sub: 'Official standings', to: 'championship/drivers', icon: Trophy },
  { label: 'Live Timing', sub: 'Real-time & replay data', to: 'live', icon: Radio },
  { label: 'Analytics', sub: 'Charts & comparisons', to: 'analytics/speed', icon: BarChart3 },
];

export default function Home() {
  const { seasonData, meta, news, liveState, navigate, prefs } = useF1();
  const [tick, setTick] = useState(0);
  useEffect(() => { const id = setInterval(() => setTick((t) => t + 1), 1000); return () => clearInterval(id); }, []);

  if (!seasonData) return <div className="space-y-6"><Skeleton className="h-72" /><div className="grid lg:grid-cols-3 gap-4"><Skeleton className="h-56" /><Skeleton className="h-56" /><Skeleton className="h-56" /></div></div>;

  const s = seasonData.season;
  const top10 = seasonData.driverStandings.slice(0, 10);
  const top5 = seasonData.constructorStandings.slice(0, 5);
  const last = seasonData.latestRace;
  const winner = last?.results?.[0] || null;
  const winnerDriver = winner ? seasonData.driverStandings.find((d) => d.driverId === winner.driverId || d.name === winner.name) : null;
  const podium = (last?.results || []).slice(0, 3);
  const next = meta?.nextRace;
  const cd = next ? countdownParts(next.sessions?.Race || next.dateStart) : null;
  const nextRaceDate = next?.sessions?.Race || next?.dateStart;
  const heroImg = HERO.main || HERO.italy;

  return (
    <div className="space-y-7 animate-fade-up">
      {/* HERO */}
      <section className="panel relative overflow-hidden min-h-[340px] sm:min-h-[410px] flex items-end">
        <Img src={heroImg} alt="Formula 1 racing" fallback={null} className="absolute inset-0 w-full h-full object-cover opacity-55" />
        <div className="absolute inset-0 hero-gradient" />
        <div className="absolute top-0 inset-x-0 h-1 red-bar z-10" />
        <div className="relative z-10 w-full p-6 sm:p-9 lg:p-11 grid grid-cols-1 lg:grid-cols-[1.25fr_.75fr] gap-8 items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-4">
              <Badge tone="red"><Zap size={12} /> {s} SEASON</Badge>
              <Badge>{seasonData.calendar.length} GRAND PRIX</Badge>
              <Badge>{seasonData.driverStandings.length} DRIVERS</Badge>
              {liveState.isLive && <Badge tone="red"><span className="w-1.5 h-1.5 rounded-full live-dot" style={{ background: '#ff4769' }} />SESSION LIVE</Badge>}
            </div>
            <h1 className="font-display font-black italic uppercase leading-[0.88] tracking-tight text-5xl sm:text-6xl lg:text-7xl text-white" style={{ textShadow: '0 6px 30px rgba(0,0,0,.5)' }}>
              FORMULA <span className="text-[#e8002d]">1</span>
            </h1>
            <p className="text-white/80 text-sm sm:text-base mt-4 max-w-xl leading-relaxed">
              The ultimate racing command centre — official championship standings, verified race classifications,
              circuit schedules, driver &amp; constructor analytics, and real OpenF1 timing data.
            </p>
            <div className="flex flex-wrap gap-2.5 mt-6">
              <button onClick={() => navigate('championship/drivers')} className="px-5 py-2.5 rounded-lg font-display font-bold uppercase tracking-wider text-sm bg-[#e8002d] hover:bg-[#ff1e4a] text-white transition inline-flex items-center gap-2 shadow-[0_6px_24px_rgba(232,0,45,.35)]">
                Championship <ArrowRight size={16} />
              </button>
              <button onClick={() => navigate('live')} className="px-5 py-2.5 rounded-lg font-display font-bold uppercase tracking-wider text-sm border border-white/25 bg-white/10 hover:bg-white/20 text-white backdrop-blur transition inline-flex items-center gap-2">
                <Radio size={15} /> Live Timing
              </button>
            </div>
          </div>

          <div className="panel p-4 sm:p-5 backdrop-blur-md bg-black/55 border-white/15 text-white">
            <div className="eyebrow flex items-center gap-2 text-white/60 mb-2"><Clock size={13} /> COUNTDOWN TO NEXT RACE</div>
            <div className="font-display font-black text-xl uppercase leading-tight">{next?.raceName || 'Schedule unavailable'}</div>
            <div className="muted text-xs mt-0.5 text-white/60 flex items-center gap-1.5">{next && <><CountryFlag src={next.countryFlag} country={next.country} className="w-5 h-3.5" />{next.country} · {next.circuitName}</>}</div>
            {nextRaceDate && <div className="text-xs text-white/70 mt-1">{fmtDateTime(nextRaceDate)}</div>}
            {cd && (
              <div className="grid grid-cols-4 gap-2 mt-4">
                {[['DAYS', cd.days], ['HRS', cd.hours], ['MIN', cd.minutes], ['SEC', cd.seconds]].map(([l, v]) => (
                  <div key={l} className="rounded-lg bg-white/8 border border-white/12 py-2 text-center">
                    <div className="font-num font-extrabold text-2xl leading-none text-white">{String(v).padStart(2, '0')}</div>
                    <div className="eyebrow text-[9px] text-white/50 mt-1">{l}</div>
                  </div>
                ))}
              </div>
            )}
            {next && <button onClick={() => navigate('schedule')} className="mt-4 w-full py-2 rounded-lg border border-[#e8002d]/60 bg-[#e8002d]/15 hover:bg-[#e8002d]/30 text-xs font-display font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition">View Calendar <ChevronRight size={14} /></button>}
          </div>
        </div>
      </section>

      {/* SEASON SNAPSHOT STATS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Stat label="Season" value={s} sub="Official championship" accent="var(--red)" />
        <Stat label="Championship Leader" value={top10[0]?.shortName || '—'} sub={`${top10[0]?.points ?? '—'} points`} />
        <Stat label="Latest Winner" value={winnerDriver?.shortName || winner?.shortName || '—'} sub={last?.raceName?.replace(new RegExp(String(s)), '').trim()} />
        <Stat label="Races Completed" value={`${seasonData.calendar.filter((r) => r.status === 'Completed').length}/${seasonData.calendar.length}`} sub="Verified results" />
      </div>

      {/* NEXT GP + LATEST WINNER */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {next && (
          <div className="panel overflow-hidden">
            <div className="relative h-44 sm:h-52 overflow-hidden inset flex items-center justify-center p-4">
              <div className="absolute inset-0 grid-bg opacity-40" />
              {next.circuitImage
                ? <Img src={next.circuitImage} alt={`${next.circuitName} circuit`} fallback={null} className="relative max-h-full max-w-full object-contain drop-shadow-[0_0_20px_rgba(232,0,45,.25)]" />
                : <MapPin size={44} className="dim" />}
              <Badge tone="red" className="absolute top-3 left-3"><Rocket size={12} /> NEXT GRAND PRIX · 2027</Badge>
            </div>
            <div className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-display font-black text-xl uppercase leading-tight">{next.raceName}</div>
                  <div className="muted text-xs mt-1 flex items-center gap-1.5"><CountryFlag src={next.countryFlag} country={next.country} className="w-5 h-3.5" />{next.country} · {next.circuitName}</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="eyebrow text-[10px]">RACE</div>
                  <div className="font-num font-bold text-sm">{fmtDateTime(nextRaceDate)}</div>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-4">
                {Object.entries(next.sessions || {}).slice(0, 6).map(([name, date]) => (
                  <div key={name} className="inset rounded-lg border border-[var(--border)] px-2.5 py-1.5">
                    <div className="eyebrow text-[9px] truncate">{name}</div>
                    <div className="font-num text-xs font-bold">{fmtDateTime(date)}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {last && (
          <div className="panel overflow-hidden flex flex-col">
            <div className="relative h-44 sm:h-52 overflow-hidden">
              <Img src={HERO.vegas} alt="Formula 1 race" fallback={null} className="w-full h-full object-cover opacity-65" />
              <div className="absolute inset-0" style={{ background: 'linear-gradient(90deg, rgba(232,0,45,.45), rgba(8,9,11,.85))' }} />
              <div className="absolute top-3 left-3"><Badge tone="gold"><Trophy size={12} /> LATEST RACE WINNER</Badge></div>
              {winnerDriver && <DriverPortrait driver={winnerDriver} className="absolute right-3 bottom-0 w-32 h-40 sm:w-36 sm:h-44" />}
              <div className="absolute left-5 bottom-4 max-w-[62%] text-white">
                <div className="eyebrow text-white/70">{s} · Round {last.round}</div>
                <div className="font-display font-black text-xl sm:text-2xl uppercase leading-tight mt-0.5">{winnerDriver?.name || winner?.name || 'Winner unavailable'}</div>
                <div className="muted text-xs text-white/75 mt-1">{last.raceName}</div>
              </div>
            </div>
            <div className="p-5 flex-1 flex flex-col justify-between gap-3">
              {podium.length ? (
                <div className="space-y-2">
                  <div className="eyebrow mb-1">Official Podium</div>
                  {podium.map((p, i) => (
                    <div key={p.driverId} className="inset rounded-lg border border-[var(--border)] px-3 py-2 flex items-center gap-3">
                      <div className="font-display font-black text-lg w-7" style={{ color: i === 0 ? 'var(--gold)' : i === 1 ? 'var(--silver)' : 'var(--bronze)' }}>P{i + 1}</div>
                      <div className="flex-1 min-w-0 truncate text-sm font-semibold">{seasonData.driverStandings.find((d) => d.driverId === p.driverId)?.name || p.name}</div>
                      <div className="font-num font-bold text-sm">{p.points} pts</div>
                    </div>
                  ))}
                </div>
              ) : <EmptyState title="Classification unavailable" message="Full podium details are not published for this archived season." />}
              <button onClick={() => navigate('schedule/results')} className="accent text-xs font-display font-bold uppercase tracking-wider inline-flex items-center gap-1 hover:underline">Full Race Results <ArrowRight size={13} /></button>
            </div>
          </div>
        )}
      </div>

      {/* TOP 10 DRIVERS + TOP 5 CONSTRUCTORS */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.35fr_1fr] gap-5">
        <div className="panel p-5">
          <SectionHeading eyebrow="World Championship" title="Top 10 Drivers"
            action={<button onClick={() => navigate('championship/drivers')} className="accent text-xs font-display font-bold uppercase tracking-wider inline-flex items-center gap-1 hover:underline">Full Standings <ArrowRight size={13} /></button>} />
          <div className="overflow-x-auto">
            <table className="f1-table">
              <thead><tr><th>Pos</th><th>Driver</th><th>Team</th><th>Wins</th><th className="text-right">Pts</th></tr></thead>
              <tbody>
                {top10.map((d, i) => (
                  <tr key={d.driverId} className="cursor-pointer" onClick={() => navigate('drivers')}>
                    <td className="font-display font-black text-lg" style={{ color: i === 0 ? 'var(--gold)' : i === 1 ? 'var(--silver)' : i === 2 ? 'var(--bronze)' : 'var(--muted)' }}>{String(d.position).padStart(2, '0')}</td>
                    <td>
                      <div className="flex items-center gap-2.5">
                        <DriverPortrait driver={d} className="w-8 h-10" glow={false} />
                        <div className="min-w-0">
                          <div className="font-semibold text-sm truncate">{d.name}</div>
                          <div className="text-[11px] muted">{d.flag} {d.shortName || ''}</div>
                        </div>
                      </div>
                    </td>
                    <td className="text-xs muted truncate max-w-[140px]">{d.teamName}</td>
                    <td className="font-num font-bold text-sm">{d.wins ?? 0}</td>
                    <td className="font-num font-black text-lg text-right" style={{ color: i === 0 ? 'var(--red)' : undefined }}>{d.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="panel p-5">
          <SectionHeading eyebrow="Constructors" title="Top 5 Teams"
            action={<button onClick={() => navigate('championship/constructors')} className="accent text-xs font-display font-bold uppercase tracking-wider inline-flex items-center gap-1 hover:underline">All Teams <ArrowRight size={13} /></button>} />
          <div className="space-y-2.5">
            {top5.map((t, i) => (
              <button key={t.teamId} onClick={() => navigate('teams')} className="w-full panel-hover inset rounded-xl border border-[var(--border)] p-3 flex items-center gap-3 text-left">
                <div className="font-display font-black text-xl w-7" style={{ color: i === 0 ? 'var(--gold)' : i === 1 ? 'var(--silver)' : i === 2 ? 'var(--bronze)' : 'var(--muted)' }}>{String(t.position).padStart(2, '0')}</div>
                <div className="w-1 h-10 rounded-full" style={{ background: t.color }} />
                <TeamLogo src={t.logo} alt={t.teamName} className="w-14 h-8 shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="font-display font-bold uppercase text-sm truncate">{t.shortName || t.teamName}</div>
                  <div className="muted text-[11px]">{t.wins ?? 0} wins · {t.podiums ?? 0} podiums</div>
                </div>
                <div className="text-right">
                  <div className="font-num font-black text-xl">{t.points}</div>
                  <div className="eyebrow text-[9px]">PTS</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* NEWS + QUICK NAV */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_1fr] gap-5">
        <div className="panel p-5">
          <SectionHeading eyebrow="formula1.com" title="Latest F1 News"
            action={<Newspaper size={18} className="dim" />} />
          <div className="space-y-2">
            {news.slice(0, 6).map((n, i) => (
              <a key={i} href={n.link} target="_blank" rel="noreferrer" className="flex items-start gap-3 p-2.5 rounded-lg hover:bg-[var(--surface-2)] transition group">
                <span className="font-num font-bold text-sm accent w-5 shrink-0">{String(i + 1).padStart(2, '0')}</span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold leading-snug group-hover:text-[var(--red)] transition line-clamp-2">{n.title}</div>
                  <div className="muted text-[10px] mt-1 line-clamp-1">{n.pubDate ? fmtDate(n.pubDate) : (n.description || 'Official F1 News')}</div>
                </div>
                <ArrowRight size={14} className="dim group-hover:accent mt-1 shrink-0" />
              </a>
            ))}
            {!news.length && <EmptyState title="News unavailable" message="Official F1 news feed could not be loaded." />}
          </div>
        </div>

        <div className="panel p-5">
          <SectionHeading eyebrow="Explore" title="Quick Navigation" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {QUICK.map((q) => {
              const Icon = q.icon;
              return (
                <button key={q.to} onClick={() => navigate(q.to)} className="panel-hover inset rounded-xl border border-[var(--border)] p-4 text-left group">
                  <div className="w-9 h-9 rounded-lg flex items-center justify-center mb-3" style={{ background: 'var(--red-soft)', color: '#ff4769' }}><Icon size={18} /></div>
                  <div className="font-display font-bold uppercase text-sm tracking-wide group-hover:accent transition flex items-center justify-between gap-2">{q.label} <ChevronRight size={15} /></div>
                  <div className="muted text-[11px] mt-1">{q.sub}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
