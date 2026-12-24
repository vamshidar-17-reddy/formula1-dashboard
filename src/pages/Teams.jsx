import React, { useState } from 'react';
import { Trophy, Medal, Users, ChevronRight, ExternalLink } from 'lucide-react';
import { useF1 } from '../lib/dataContext';
import { SectionHeading, Badge, Stat, DriverPortrait, TeamLogo, EmptyState } from '../components/UI';
import TeamModal from '../components/TeamModal';
import { asset } from '../lib/assets';

export default function Teams({ tab = 'profiles' }) {
  const { seasonData, navigate } = useF1();
  const [activeTab, setActiveTab] = useState(tab);
  const [selected, setSelected] = useState(null);
  React.useEffect(() => setActiveTab(tab), [tab]);

  if (!seasonData) return <EmptyState title="Loading teams" message="Fetching official constructor roster…" />;
  const teams = [...seasonData.constructorStandings].sort((a, b) => a.position - b.position);

  return (
    <div className="space-y-6 animate-fade-up">
      <SectionHeading eyebrow={`${seasonData.season} Constructors`} title="Teams"
        subtitle="Every team, principal, colours, driver lineup and championship performance."
        action={<Badge tone="red">{teams.length} TEAMS</Badge>} />

      <div className="flex gap-1.5 panel p-1 w-fit">
        {[['profiles', 'Team Profiles'], ['standings', 'Constructor Standings']].map(([id, label]) => (
          <button key={id} onClick={() => setActiveTab(id)} className={`px-4 py-2 rounded-lg font-display font-bold text-xs uppercase tracking-wider transition ${activeTab === id ? 'bg-[#e8002d] text-white' : 'muted hover:text-[var(--text)]'}`}>{label}</button>
        ))}
      </div>

      {activeTab === 'profiles' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {teams.map((t) => {
            const lineup = seasonData.teams.find((x) => x.teamId === t.teamId)?.drivers || seasonData.driverStandings.filter((d) => d.teamId === t.teamId);
            return (
              <button key={t.teamId} onClick={() => setSelected({ ...t, drivers: lineup })} className="panel panel-hover overflow-hidden text-left group">
                <div className="h-1.5" style={{ background: t.color }} />
                <div className="p-5">
                  <div className="grid grid-cols-[1fr_auto] gap-4 items-center">
                    <div className="min-w-0 space-y-2">
                      <div className="flex items-center gap-2">
                        <Badge tone={t.position <= 3 ? 'gold' : 'neutral'}>P{String(t.position).padStart(2, '0')}</Badge>
                        <span className="eyebrow text-[10px]">{t.country || t.teamNationality || ''}</span>
                      </div>
                      <div className="font-display font-black text-xl uppercase leading-tight group-hover:accent transition truncate">{t.teamName}</div>
                      <div className="muted text-xs">Principal: <span className="text-[var(--text)] font-semibold">{t.principal || '—'}</span></div>
                    </div>
                    <TeamLogo src={t.logo} alt={t.teamName} className="w-28 h-14 object-contain" />
                  </div>

                  <div className="relative my-3 h-28 inset rounded-xl border border-[var(--border)] grid-bg flex items-center justify-center overflow-hidden">
                    <div className="absolute inset-0 opacity-25" style={{ background: `radial-gradient(ellipse at 50% 60%, ${t.color}, transparent 70%)` }} />
                    {t.car ? <img src={asset(t.car)} alt={`${t.teamName} car`} className="relative max-h-24 object-contain drop-shadow-[0_8px_14px_rgba(0,0,0,.45)]" /> : <span className="muted text-xs">Car render unavailable</span>}
                  </div>

                  <div className="grid grid-cols-4 gap-1.5 inset rounded-lg border border-[var(--border)] py-2 text-center mb-3">
                    {[['PTS', t.points], ['WINS', t.wins ?? 0], ['PODIUMS', t.podiums ?? 0], ['TITLES', t.constructorsChampionships ?? 0]].map(([l, v]) => (
                      <div key={l}><div className="font-num font-extrabold text-lg leading-none" style={{ color: l === 'PTS' ? t.color : undefined }}>{v}</div><div className="eyebrow text-[8px] mt-1">{l}</div></div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <Users size={14} className="dim shrink-0" />
                      {lineup.length ? lineup.map((d) => <DriverPortrait key={d.driverId} driver={{ ...d, teamColour: t.color }} className="w-9 h-11" glow={false} />) : <span className="muted text-xs">Lineup unavailable</span>}
                      <span className="muted text-[11px] truncate ml-1">{lineup.map((d) => d.shortName || d.name.split(' ').at(-1)).join(' / ')}</span>
                    </div>
                    <span className="inline-flex items-center gap-1 accent font-display font-bold text-[11px] uppercase tracking-wider shrink-0">Details <ChevronRight size={13} /></span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Stat label="Constructors" value={teams.length} />
            <Stat label="Champion" value={teams[0]?.shortName || '—'} sub={`${teams[0]?.points ?? '—'} pts`} accent={teams[0]?.color} />
            <Stat label="Total Points" value={teams.reduce((a, t) => a + t.points, 0)} />
            <Stat label="Total Wins" value={teams.reduce((a, t) => a + (t.wins ?? 0), 0)} />
          </div>
          <div className="panel overflow-x-auto">
            <div className="p-4 border-b border-[var(--border)] font-display font-bold uppercase text-sm">Official Constructors' Championship</div>
            <table className="f1-table">
              <thead><tr><th>Pos</th><th>Team</th><th>Principal</th><th>Wins</th><th>Podiums</th><th className="text-right">Points</th></tr></thead>
              <tbody>
                {teams.map((t) => (
                  <tr key={t.teamId} className="cursor-pointer" onClick={() => setSelected({ ...t, drivers: seasonData.teams.find((x) => x.teamId === t.teamId)?.drivers || [] })}>
                    <td className="font-display font-black text-lg" style={{ color: t.position === 1 ? 'var(--gold)' : 'var(--muted)' }}>{String(t.position).padStart(2, '0')}</td>
                    <td><div className="flex items-center gap-3"><div className="w-1 h-8 rounded" style={{ background: t.color }} /><TeamLogo src={t.logo} alt={t.teamName} className="w-12 h-7" /><span className="font-semibold text-xs">{t.teamName}</span></div></td>
                    <td className="muted text-xs">{t.principal || '—'}</td>
                    <td className="font-num"><Trophy size={12} className="inline accent mr-1" />{t.wins ?? 0}</td>
                    <td className="font-num"><Medal size={12} className="inline muted mr-1" />{t.podiums ?? 0}</td>
                    <td className="font-num font-black text-lg text-right">{t.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button onClick={() => navigate('championship/constructors')} className="accent text-xs font-display font-bold uppercase tracking-wider inline-flex items-center gap-1 hover:underline">Open World Championship <ChevronRight size={13} /></button>
        </div>
      )}

      <TeamModal team={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
