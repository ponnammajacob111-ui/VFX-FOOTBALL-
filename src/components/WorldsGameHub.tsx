import { useState } from 'react';
import { ArrowLeft, Play, RotateCcw, Search, Trophy } from 'lucide-react';
import {
  advanceTournamentRound,
  createWorldTournament,
  getNationalTeamById,
  getNextPlayerTournamentMatch,
  saveFC27State,
  type FC27State,
  type TournamentMatch,
} from '../game/fc27Store';
import { NATIONAL_TEAMS, type WorldClub } from '../game/worldData';
import { ClubCrest } from './ClubCrest';

interface WorldsGameHubProps {
  state: FC27State;
  onUpdate: (next: FC27State) => void;
  onPlayMatch: (home: WorldClub, away: WorldClub, matchId: string, isUserHome: boolean) => void;
  onBack: () => void;
}

const ROUNDS: Array<{ id: TournamentMatch['round']; label: string }> = [
  { id: 'R16', label: 'Round of 16' },
  { id: 'QF', label: 'Quarter-Finals' },
  { id: 'SF', label: 'Semi-Finals' },
  { id: 'FINAL', label: 'Final' },
];

export function WorldsGameHub({ state, onUpdate, onPlayMatch, onBack }: WorldsGameHubProps) {
  const [query, setQuery] = useState('');
  const [pickedId, setPickedId] = useState('nat-ind');

  const tournament = state.tournament;
  const nextMatch = getNextPlayerTournamentMatch(tournament);

  const filteredNations = NATIONAL_TEAMS.filter((n) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return n.name.toLowerCase().includes(q) || n.code.toLowerCase().includes(q);
  });

  const handleStartTournament = () => {
    const t = createWorldTournament(pickedId);
    const next: FC27State = { ...state, tournament: t };
    saveFC27State(next);
    onUpdate(next);
  };

  const handleResetTournament = () => {
    const next: FC27State = { ...state, tournament: null };
    saveFC27State(next);
    onUpdate(next);
  };

  const handleSimNext = () => {
    if (!tournament || !nextMatch) return;
    const sA = Math.floor(Math.random() * 4);
    const sB = Math.floor(Math.random() * 3);
    const updatedT = advanceTournamentRound(tournament, { matchId: nextMatch.id, scoreA: sA, scoreB: sB });
    const next: FC27State = { ...state, tournament: updatedT };
    saveFC27State(next);
    onUpdate(next);
  };

  return (
    <div className="fixed inset-0 z-30 overflow-y-auto bg-[#080b0e] px-6 py-8">
      <div className="mx-auto max-w-6xl">
        <div className="flex items-center justify-between mb-6">
          <button
            onClick={onBack}
            className="flex items-center gap-2 text-sm text-slate-400 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Menu</span>
          </button>

          {tournament && (
            <button
              onClick={handleResetTournament}
              className="flex items-center gap-1.5 rounded-sm border border-white/15 bg-[#121821] px-3 py-1.5 text-xs text-slate-300 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>New Tournament</span>
            </button>
          )}
        </div>

        <div className="text-xs font-mono text-sky-400 tracking-wider">THE WORLD&apos;S GAME · 44 NATIONAL TEAMS</div>
        <h1 className="mt-1 font-display text-5xl font-extrabold text-white">World Tournament</h1>
        <p className="mt-1 text-sm text-slate-400">
          Lead Portugal, Spain, Brazil, England, India, or any of 44 nations through the 16-team knockout bracket to lift the trophy.
        </p>

        {/* STEP 1: SELECT NATION */}
        {!tournament && (
          <div className="mt-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search 44 national teams..."
                  className="w-full rounded-sm border border-white/15 bg-[#121821] pl-9 pr-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                />
              </div>

              <button
                onClick={handleStartTournament}
                className="flex items-center gap-2 rounded-sm bg-emerald-500 px-7 py-2.5 text-sm font-semibold text-[#04120c] hover:bg-emerald-400"
              >
                <Trophy className="h-4 w-4" />
                <span>Start Tournament as {getNationalTeamById(pickedId)?.shortName}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
              {filteredNations.map((n) => (
                <button
                  key={n.id}
                  onClick={() => setPickedId(n.id)}
                  className={`flex flex-col items-center gap-2 rounded-sm border p-3 text-center transition-colors ${
                    pickedId === n.id
                      ? 'border-sky-400 bg-sky-500/14 text-white'
                      : 'border-white/10 bg-[#0d1218] text-slate-300 hover:border-white/25'
                  }`}
                >
                  <ClubCrest club={n} size={36} />
                  <div className="text-xs font-semibold truncate w-full">{n.name}</div>
                  <div className="text-[10px] font-mono text-slate-400">{n.prestige}★ · {n.code}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* STEP 2: ACTIVE BRACKET */}
        {tournament && (
          <div className="mt-6 space-y-6">
            {/* Champion / Eliminated Banner */}
            {tournament.championId && (
              <div className="rounded-sm border border-amber-400 bg-[#1f190b] p-6 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <Trophy className="h-10 w-10 text-amber-400" />
                  <div>
                    <div className="text-xs font-mono text-amber-300">
                      {tournament.championId === tournament.playerTeamId ? 'YOU ARE WORLD CHAMPIONS!' : 'TOURNAMENT COMPLETE'}
                    </div>
                    <div className="font-display text-4xl font-extrabold text-white">
                      {getNationalTeamById(tournament.championId)?.name}
                    </div>
                  </div>
                </div>
                <button
                  onClick={handleResetTournament}
                  className="rounded-sm bg-amber-400 px-6 py-2.5 text-sm font-bold text-[#181002] hover:bg-amber-300"
                >
                  Play Again
                </button>
              </div>
            )}

            {tournament.eliminated && !tournament.championId && (
              <div className="rounded-sm border border-rose-500/45 bg-[#1f1014] p-5 flex items-center justify-between">
                <div>
                  <div className="text-xs font-mono text-rose-300">KNOCKED OUT</div>
                  <div className="font-display text-3xl font-bold text-white">
                    {getNationalTeamById(tournament.playerTeamId)?.name} exited the tournament
                  </div>
                </div>
                <button
                  onClick={handleResetTournament}
                  className="rounded-sm bg-emerald-500 px-5 py-2 text-xs font-bold text-[#04120c]"
                >
                  Retry with New Draw
                </button>
              </div>
            )}

            {/* Next Match CTA */}
            {nextMatch && (
              <div className="rounded-sm border border-emerald-500/45 bg-[#0c1a14] p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <ClubCrest club={getNationalTeamById(nextMatch.teamAId)!} size={46} />
                  <div>
                    <div className="text-[11px] font-mono text-emerald-400">NEXT MATCH · {nextMatch.round}</div>
                    <div className="font-display text-3xl font-extrabold text-white">
                      {getNationalTeamById(nextMatch.teamAId)?.name} vs {getNationalTeamById(nextMatch.teamBId)?.name}
                    </div>
                  </div>
                  <ClubCrest club={getNationalTeamById(nextMatch.teamBId)!} size={46} />
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    onClick={() => {
                      const a = getNationalTeamById(nextMatch.teamAId)!;
                      const b = getNationalTeamById(nextMatch.teamBId)!;
                      onPlayMatch(a, b, nextMatch.id, nextMatch.teamAId === tournament.playerTeamId);
                    }}
                    className="flex items-center gap-2 rounded-sm bg-emerald-500 px-6 py-2.5 text-sm font-bold text-[#04120c] hover:bg-emerald-400"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>Play 3D Match</span>
                  </button>
                  <button
                    onClick={handleSimNext}
                    className="rounded-sm border border-white/15 bg-[#15202b] px-4 py-2.5 text-xs font-semibold text-slate-200 hover:bg-[#1f2f3f]"
                  >
                    Simulate
                  </button>
                </div>
              </div>
            )}

            {/* Knockout Bracket Columns */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {ROUNDS.map((r) => {
                const list = tournament.matches.filter((m) => m.round === r.id);
                return (
                  <div key={r.id} className="space-y-2.5">
                    <div className="text-xs font-mono font-semibold text-slate-400 tracking-wider uppercase">
                      {r.label}
                    </div>
                    {list.length === 0 ? (
                      <div className="rounded-sm border border-dashed border-white/10 bg-[#0d1218] p-4 text-center text-[11px] text-slate-500">
                        TBD
                      </div>
                    ) : (
                      list.map((m) => {
                        const a = getNationalTeamById(m.teamAId);
                        const b = getNationalTeamById(m.teamBId);
                        const isMine = m.teamAId === tournament.playerTeamId || m.teamBId === tournament.playerTeamId;
                        return (
                          <div
                            key={m.id}
                            className={`rounded-sm border p-3 space-y-1.5 text-xs ${
                              isMine ? 'border-sky-400/50 bg-[#0d1824]' : 'border-white/10 bg-[#0d1218]'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className={m.winnerId === m.teamAId ? 'font-bold text-emerald-400' : 'text-slate-200'}>
                                {a?.shortName}
                              </span>
                              <span className="font-mono text-white">{m.scoreA ?? '–'}</span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className={m.winnerId === m.teamBId ? 'font-bold text-emerald-400' : 'text-slate-200'}>
                                {b?.shortName}
                              </span>
                              <span className="font-mono text-white">{m.scoreB ?? '–'}</span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
