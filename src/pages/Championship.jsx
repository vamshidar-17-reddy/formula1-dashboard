import React, { useState } from 'react';
import { Trophy, ArrowUpRight, Crown, RefreshCw, Medal, Flag, Shield } from 'lucide-react';
import { useF1 } from '../lib/dataContext';
import { SectionHeading, Badge, DriverPortrait, TeamLogo, ChangeIndicator, EmptyState, Stat, RefreshButton } from '../components/UI';
import { fmtDate } from '../lib/format';

function PodiumCard({ d }) {
  const medals = { 1: 'var(--gold)', 2: 'var(--silver)', 3: 'var(--bronze)' };
  return (
    <div className="panel relative overflow-hidden p-4 sm:p-5 flex flex-col items-center text-center"
      style={{ borderColor: `${medals[d.position]}55`, background: `linear-gradient(165deg, ${d.teamColour}22, var(--surface) 60%)` }}>
      <div className="absolute top-0 inset-x-0 h-1" style={{ background: medals[d.position] }} />
      {d.position === 1 && <Crown size={18} style={{ color: 'var(--gold)' }} className="absolute top-3 right-3" />}
      <div className="font-display font-black text-5xl leading-none" style={{ color: medals[d.position] }}>{String(d.position).padStart(2, '0')}</div>
      <div className="eyebrow mt-1">CHAMPIONSHIP {d.position === 1 ? 'LEADER' : `P${d.position}`}</div>
      <DriverPortrait driver={d} className="w-32 h-40 mt-3" />
      <div className="font-display font-black uppercase text-lg leading-tight mt-3">{d.name}</div>
      <div className="muted text-[11px] mt-0.5">{d.flag} {d.nationality}</div>
      <div className="text-xs muted mt-1">{d.teamName}</div>
      <div className="font-num font-black text-3xl mt-3" style={{ color: d.teamColour }}>{d.points}<span className="text-xs muted font-display ml-1">PTS</span></div>
      <div className="flex items-center gap-3 mt-2 text-xs muted">
        <span>{d.wins ?? 0} wins</span><span>·</span><span>{d.podiums ?? 0} podiums</span>
      </div>
    </div>
  );
}

export default function Championship({ tab = 'drivers' }) {
  const { seasonData, syncState, refresh, loadingSeason } = useF1();
  const [activeTab, setActiveTab] = useState(tab);
  React.useEffect(() => setActiveTab(tab), [tab]);

  if (!seasonData) return <EmptyState title="Loading championship" message="Fetching official standings…" />;
  const drivers = [...seasonData.driverStandings].sort((a, b) => b.points - a.points || a.position - b.position);
  const teams = [...seasonData.constructorStandings].sort((a, b) => b.points - a.points || a.position - b.position);
  const top10 = drivers.slice(0, 10);

  return (
    <div className="space-y-6 animate-fade-up">
      <SectionHeading
        eyebrow={`Official ${seasonData.season} Standings`}
        title="World Championship"
        subtitle="Points, wins, podiums and position changes from verified championship classifications."
        action={<div className="flex items-center gap-2">
          <Badge tone={syncState.status === 'api-synced' ? 'green' : 'neutral'}>{syncState.status === 'api-synced' ? 'API SYNCED' : 'VERIFIED SNAPSHOT'}</Badge>
          <RefreshButton onClick={() => refresh(true)} loading={loadingSeason || syncState.status === 'syncing'} label="Sync" />
        </div>}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5 panel p-1">
          <button onClick={() => setActiveTab('drivers')} className={`px-4 py-2 rounded-lg font-display font-bold text-xs uppercase tracking-wider transition ${activeTab === 'drivers' ? 'bg-[#e8002d] text-white' : 'muted hover:text-[var(--text)]'}`}>Drivers' Championship</button>
          <button onClick={() => setActiveTab('constructors')} className={`px-4 py-2 rounded-lg font-display font-bold text-xs uppercase tracking-wider transition ${activeTab === 'constructors' ? 'bg-[#e8002d] text-white' : 'muted hover:text-[var(--text)]'}`}>Constructors' Championship</button>
        </div>
        <div className="muted text-[11px]">
          {syncState.lastSync ? `Last checked: ${fmtDate(syncState.lastSync)}` : ''} · {syncState.message}
        </div>
      </div>

      {activeTab === 'drivers' ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {top10.slice(0, 3).map((d) => <PodiumCard key={d.driverId} d={d} />)}
          </div>

          <div className="panel overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="eyebrow flex items-center gap-2"><Trophy size={13} className="accent" /> TOP 10 DRIVER LEADERBOARD</div>
                <div className="font-display font-bold text-lg uppercase mt-0.5">{seasonData.season} Drivers' Standings</div>
              </div>
              <Badge tone="red">SORTED HIGH → LOW</Badge>
            </div>
            <div className="overflow-x-auto">
              <table className="f1-table">
                <thead><tr>
                  <th>Pos</th><th>Change</th><th>Driver</th><th>Nationality</th><th>Team</th>
                  <th className="text-right">Points</th><th className="text-right">Wins</th><th className="text-right">Podiums</th>
                </tr></thead>
                <tbody>
                  {top10.map((d, i) => (
                    <tr key={d.driverId} style={i < 3 ? { background: `linear-gradient(90deg, ${d.teamColour}14, transparent 45%)` } : undefined}>
                      <td className="font-display font-black text-2xl" style={{ color: i === 0 ? 'var(--gold)' : i === 1 ? 'var(--silver)' : i === 2 ? 'var(--bronze)' : 'var(--muted)' }}>
                        {String(d.position).padStart(2, '0')}
                      </td>
                      <td><ChangeIndicator change={d.change} /></td>
                      <td>
                        <div className="flex items-center gap-3">
                          <DriverPortrait driver={d} className="w-11 h-14" />
                          <div className="min-w-0">
                            <div className="font-display font-bold uppercase text-sm truncate">{d.name}</div>
                            <div className="muted text-[11px]">#{d.number ?? '—'} · {d.shortName || ''}</div>
                          </div>
                        </div>
                      </td>
                      <td className="text-xs whitespace-nowrap">{d.flag} <span className="muted">{d.nationality || '—'}</span></td>
                      <td><div className="flex items-center gap-2 text-xs"><span className="w-1 h-6 rounded-full" style={{ background: d.teamColour }} />{d.teamName}</div></td>
                      <td className="font-num font-black text-2xl text-right" style={{ color: i === 0 ? 'var(--red)' : undefined }}>{d.points}</td>
                      <td className="font-num font-bold text-sm text-right">{d.wins ?? 0}</td>
                      <td className="font-num font-bold text-sm text-right">{d.podiums ?? 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Stat label="Leader" value={top10[0]?.shortName} sub={`${top10[0]?.points} points`} accent="var(--red)" />
            <Stat label="Points Gap P1–P2" value={(top10[0]?.points ?? 0) - (top10[1]?.points ?? 0)} sub="Championship margin" />
            <Stat label="Total Wins" value={drivers.reduce((a, d) => a + (d.wins ?? 0), 0)} />
            <Stat label="Drivers Scoring" value={drivers.filter((d) => d.points > 0).length} sub={`of ${drivers.length}`} />
          </div>
        </>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {teams.slice(0, 3).map((t, i) => (
              <div key={t.teamId} className="panel relative overflow-hidden p-5" style={{ borderColor: `${t.color}55`, background: `linear-gradient(165deg, ${t.color}20, var(--surface) 60%)` }}>
                <div className="absolute top-0 inset-x-0 h-1" style={{ background: t.color }} />
                <div className="flex items-center justify-between">
                  <span className="font-display font-black text-4xl" style={{ color: i === 0 ? 'var(--gold)' : i === 1 ? 'var(--silver)' : 'var(--bronze)' }}>0{i + 1}</span>
                  {i === 0 && <Crown size={20} style={{ color: 'var(--gold)' }} />}
                </div>
                <TeamLogo src={t.logo} alt={t.teamName} className="h-10 w-auto my-3" />
                <div className="font-display font-black uppercase text-lg">{t.teamName}</div>
                <div className="muted text-xs">Principal: {t.principal || '—'}</div>
                <div className="font-num font-black text-3xl mt-3" style={{ color: t.color }}>{t.points}<span className="text-xs muted font-display ml-1">PTS</span></div>
                <div className="flex gap-3 text-xs muted mt-1"><span>{t.wins ?? 0} wins</span><span>·</span><span>{t.podiums ?? 0} podiums</span></div>
              </div>
            ))}
          </div>

          <div className="panel overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="eyebrow flex items-center gap-2"><Shield size={13} className="accent" /> CONSTRUCTORS' LEADERBOARD</div>
                <div className="font-display font-bold text-lg uppercase mt-0.5">{seasonData.season} Constructor Standings</div>
              </div>
              <Badge tone="red">{teams.length} TEAMS</Badge>
            </div>
            <div className="overflow-x-auto">
              <table className="f1-table">
                <thead><tr><th>Pos</th><th>Team</th><th>Principal</th><th className="text-right">Wins</th><th className="text-right">Podiums</th><th className="text-right">Points</th></tr></thead>
                <tbody>
                  {teams.map((t, i) => (
                    <tr key={t.teamId} style={i < 3 ? { background: `linear-gradient(90deg, ${t.color}14, transparent 45%)` } : undefined}>
                      <td className="font-display font-black text-2xl" style={{ color: i === 0 ? 'var(--gold)' : i === 1 ? 'var(--silver)' : i === 2 ? 'var(--bronze)' : 'var(--muted)' }}>{String(t.position).padStart(2, '0')}</td>
                      <td><div className="flex items-center gap-3"><div className="w-1.5 h-9 rounded-full" style={{ background: t.color }} /><TeamLogo src={t.logo} alt={t.teamName} className="w-14 h-8" /><span className="font-display font-bold uppercase text-sm">{t.teamName}</span></div></td>
                      <td className="muted text-xs">{t.principal || '—'}</td>
                      <td className="font-num font-bold text-right">{t.wins ?? 0}</td>
                      <td className="font-num font-bold text-right">{t.podiums ?? 0}</td>
                      <td className="font-num font-black text-2xl text-right">{t.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
