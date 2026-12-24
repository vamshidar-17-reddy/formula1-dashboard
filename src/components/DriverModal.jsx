import React, { useMemo } from 'react';
import { Trophy, Flag, Medal, Gauge, MapPin, Calendar, ExternalLink } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Modal, DriverPortrait, Badge, Stat, ChangeIndicator } from './UI';
import { ChartTooltip, axisStyle, gridStyle } from './Charts';
import { asset } from '../lib/assets';
import { fmtDate, fmtLap, ordinal } from '../lib/format';

export default function DriverModal({ driver, season, calendar, onClose }) {
  const finishes = useMemo(() => (driver?.finishes || []).map((f) => ({
    round: f.round, name: `R${f.round}`, race: f.raceName, position: f.position, points: f.points,
  })), [driver]);

  if (!driver) return null;
  const team = season?.constructorStandings?.find((t) => t.teamId === driver.teamId);
  const winsByRound = (driver.finishes || []).filter((f) => f.position === 1).length;

  return (
    <Modal open={!!driver} onClose={onClose} eyebrow={`${season?.season} · Driver Profile #${driver.number ?? '—'}`} title={driver.name}>
      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6">
        <div className="flex flex-col gap-4">
          <div className="panel relative overflow-hidden p-4 flex flex-col items-center">
            <div className="absolute inset-0 opacity-30" style={{ background: `radial-gradient(circle at 50% 30%, ${driver.teamColour}, transparent 70%)` }} />
            <div className="relative font-num font-black text-7xl leading-none opacity-15" style={{ color: driver.teamColour }}>{driver.number ?? ''}</div>
            <DriverPortrait driver={driver} className="relative -mt-12 w-48 h-60" />
            <div className="relative mt-3 text-center">
              <div className="font-display font-black text-xl uppercase">{driver.shortName || driver.name}</div>
              <div className="muted text-xs">{driver.nationality || '—'} {driver.flag ? <span className="ml-1">{driver.flag}</span> : null}</div>
            </div>
          </div>
          <div className="panel p-4 space-y-2.5 text-xs">
            <div className="flex justify-between gap-2"><span className="muted">Team</span><span className="font-semibold text-right">{driver.teamName || '—'}</span></div>
            {team?.logo && <div className="flex justify-center py-1"><img src={asset(team.logo)} alt={team.teamName} className="h-7 object-contain" /></div>}
            <div className="flex justify-between gap-2"><span className="muted">Championship</span><span className="font-bold">P{driver.position} <ChangeIndicator change={driver.change} /></span></div>
            {driver.birthday && <div className="flex justify-between gap-2"><span className="muted">Born</span><span>{fmtDate(driver.birthday)}</span></div>}
            {driver.wikipedia && <a href={driver.wikipedia} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 pt-1 accent hover:underline font-semibold">Wikipedia <ExternalLink size={12} /></a>}
          </div>
        </div>

        <div className="space-y-5 min-w-0">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Stat label="Points" value={driver.points} accent="var(--red)" />
            <Stat label="Wins" value={driver.wins ?? winsByRound} />
            <Stat label="Podiums" value={driver.podiums} />
            <Stat label="Poles" value={driver.poles} />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <Stat label="Best Finish" value={driver.bestFinish ? ordinal(driver.bestFinish) : '—'} />
            <Stat label="Points Finishes" value={driver.pointFinishes} />
            <Stat label="Races" value={finishes.length} />
          </div>

          {finishes.length > 0 ? (
            <div className="panel p-4">
              <div className="font-display font-bold text-sm uppercase tracking-wide mb-1">Season Finishing Positions</div>
              <div className="muted text-[11px] mb-3">Lower is better · verified race classification</div>
              <div style={{ height: 210 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={finishes} margin={{ top: 4, right: 8, left: -24, bottom: 0 }}>
                    <CartesianGrid {...gridStyle} />
                    <XAxis dataKey="name" {...axisStyle} interval="preserveStartEnd" />
                    <YAxis {...axisStyle} reversed domain={[1, 20]} ticks={[1, 5, 10, 15, 20]} />
                    <Tooltip content={<ChartTooltip labelPrefix="Round " formatter={(v) => `P${v}`} />} cursor={{ fill: 'rgba(232,0,45,.08)' }} />
                    <Bar dataKey="position" name="Finish" fill={driver.teamColour || '#e8002d'} radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          ) : (
            <div className="panel p-5 muted text-sm">Per-round finishing positions are unavailable for this archived season.</div>
          )}

          {finishes.length > 0 && (
            <div className="panel p-4">
              <div className="font-display font-bold text-sm uppercase tracking-wide mb-3">Race-by-Race Classification</div>
              <div className="max-h-56 overflow-auto">
                <table className="f1-table">
                  <thead><tr><th>Round</th><th>Grand Prix</th><th>Pos</th><th>Pts</th></tr></thead>
                  <tbody>
                    {finishes.map((f) => (
                      <tr key={f.round}>
                        <td className="font-num font-bold">R{f.round}</td>
                        <td className="text-xs">{f.race}</td>
                        <td><Badge tone={f.position === 1 ? 'gold' : f.position <= 3 ? 'red' : 'neutral'}>P{f.position}</Badge></td>
                        <td className="font-num font-bold">{f.points}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Badge><Trophy size={12} /> {driver.wins ?? winsByRound} Wins</Badge>
            <Badge><Medal size={12} /> {driver.podiums} Podiums</Badge>
            <Badge><Flag size={12} /> {driver.poles} Poles</Badge>
            <Badge><Gauge size={12} /> P{driver.position} Championship</Badge>
            {calendar?.length ? <Badge><MapPin size={12} /> {calendar.length} GPs in season</Badge> : null}
            {driver.birthday ? <Badge><Calendar size={12} /> {fmtDate(driver.birthday)}</Badge> : null}
          </div>
        </div>
      </div>
    </Modal>
  );
}
