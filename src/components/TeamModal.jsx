import React from 'react';
import { Trophy, Medal, Users, ExternalLink } from 'lucide-react';
import { Modal, Badge, Stat, DriverPortrait, TeamLogo } from './UI';
import { asset } from '../lib/assets';

export default function TeamModal({ team, onClose }) {
  if (!team) return null;
  return (
    <Modal open={!!team} onClose={onClose} eyebrow={`${team.position ? `P${team.position} · ` : ''}Constructor Profile`} title={team.teamName}>
      <div className="space-y-6">
        <div className="panel relative overflow-hidden p-5 sm:p-6">
          <div className="absolute inset-0 opacity-20" style={{ background: `radial-gradient(ellipse at 80% 40%, ${team.color}, transparent 65%)` }} />
          <div className="relative grid grid-cols-1 md:grid-cols-[1fr_1.1fr] gap-6 items-center">
            <div className="space-y-4">
              <TeamLogo src={team.logo} alt={team.teamName} className="h-14 w-auto max-w-[220px]" />
              <div className="grid grid-cols-2 gap-2">
                <Badge tone="red" style={{ borderColor: `${team.color}66`, color: team.color }}>P{team.position ?? '—'} Championship</Badge>
                <Badge>{team.teamNationality || team.country || '—'}</Badge>
              </div>
              <div className="text-sm muted">Team Principal: <span className="text-[var(--text)] font-semibold">{team.principal || 'Not listed'}</span></div>
              <div className="flex flex-wrap gap-2">
                <Badge><Trophy size={12} /> {team.wins ?? 0} Wins</Badge>
                <Badge><Medal size={12} /> {team.podiums ?? 0} Podiums</Badge>
                {team.constructorsChampionships > 0 && <Badge tone="gold">{team.constructorsChampionships} Titles</Badge>}
              </div>
              {team.wikipedia && <a href={team.wikipedia} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 accent text-xs font-semibold hover:underline">Wikipedia <ExternalLink size={12} /></a>}
            </div>
            <div className="relative flex justify-center">
              {team.car ? <img src={asset(team.car)} alt={`${team.teamName} car`} className="max-h-44 w-auto object-contain drop-shadow-[0_14px_24px_rgba(0,0,0,.5)]" />
                : <div className="muted text-sm">Car render unavailable</div>}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Stat label="Championship Points" value={team.points} accent={team.color} />
          <Stat label="Position" value={team.position ? `P${team.position}` : '—'} />
          <Stat label="Wins" value={team.wins ?? 0} />
          <Stat label="Podiums" value={team.podiums ?? 0} />
        </div>

        <div>
          <div className="eyebrow mb-3 flex items-center gap-2"><Users size={14} /> Driver Lineup</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(team.drivers || []).map((d) => (
              <div key={d.driverId} className="panel p-3 flex items-center gap-3">
                <DriverPortrait driver={{ ...d, teamColour: team.color }} className="w-16 h-20" />
                <div className="min-w-0 flex-1">
                  <div className="font-display font-bold uppercase truncate">{d.name}</div>
                  <div className="muted text-xs">{d.flag} #{d.number ?? '—'} · P{d.position ?? '—'}</div>
                  <div className="font-num font-bold text-lg mt-0.5" style={{ color: team.color }}>{d.points} pts</div>
                </div>
              </div>
            ))}
            {!(team.drivers || []).length && <div className="panel p-4 muted text-sm col-span-full">Driver lineup unavailable.</div>}
          </div>
        </div>
      </div>
    </Modal>
  );
}
