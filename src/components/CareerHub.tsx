import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Play,
  FastForward,
  Trophy,
  TrendingUp,
  UserPlus,
  RefreshCw,
} from 'lucide-react';
import {
  getNextFixture,
  getTopScorers,
  getUserClub,
  promoteYouth,
  sellPlayer,
  signPlayer,
  startNextSeason,
  swapStarter,
  trainPlayer,
  updateTactics,
} from '../career/careerStore';
import { FORMATION_SLOTS, getClubRating, sortStandings } from '../game/data';
import {
  GENERATED_ASSETS,
  type CareerState,
  type Fixture,
  type FormationId,
  type PlayStyleId,
  type Position,
} from '../game/types';
import { ClubCrest } from './ClubCrest';

type CareerTab = 'overview' | 'squad' | 'league' | 'transfers' | 'trophies';

interface CareerHubProps {
  career: CareerState;
  onUpdateCareer: (next: CareerState) => void;
  onPlayFixture: (fixture: Fixture) => void;
  onSimulateFixture: (fixture: Fixture) => void;
  onExitToTitle: () => void;
  onResetCareer: () => void;
}

const FORMATIONS: FormationId[] = ['2-2-2', '2-3-1', '3-2-1', '1-3-2'];
const PLAY_STYLES: Array<{ id: PlayStyleId; label: string; desc: string }> = [
  { id: 'balanced', label: 'Balanced', desc: 'Fluid shape in both phases' },
  { id: 'press', label: 'High Press', desc: 'Aggressive ball recovery' },
  { id: 'possession', label: 'Possession', desc: 'Short patient build-up' },
  { id: 'counter', label: 'Counter', desc: 'Direct vertical transitions' },
];

export function CareerHub({
  career,
  onUpdateCareer,
  onPlayFixture,
  onSimulateFixture,
  onExitToTitle,
  onResetCareer,
}: CareerHubProps) {
  const [tab, setTab] = useState<CareerTab>('overview');
  const [selectedStarterId, setSelectedStarterId] = useState<string | null>(null);
  const [marketPosFilter, setMarketPosFilter] = useState<'ALL' | Position>('ALL');
  const [marketSearch, setMarketSearch] = useState('');
  const [transferFeedback, setTransferFeedback] = useState<string | null>(null);
  const [fixtureRoundView, setFixtureRoundView] = useState(career.currentRound);
  const [confirmReset, setConfirmReset] = useState(false);

  const userClub = getUserClub(career);
  const nextFixture = getNextFixture(career);
  const sortedTable = useMemo(() => sortStandings(career.standings, career.clubs), [career.standings, career.clubs]);
  const userRank = sortedTable.findIndex((r) => r.clubId === userClub.id) + 1;
  const userRow = sortedTable[userRank - 1];
  const topScorers = useMemo(() => getTopScorers(career), [career]);

  const homeClub = nextFixture ? career.clubs.find((c) => c.id === nextFixture.homeId)! : null;
  const awayClub = nextFixture ? career.clubs.find((c) => c.id === nextFixture.awayId)! : null;

  const starters = userClub.startingIds
    .map((id) => userClub.roster.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));
  const bench = userClub.roster.filter((p) => !userClub.startingIds.includes(p.id));

  const transferTargets = useMemo(() => {
    const items: Array<{ clubId: string; clubName: string; clubCode: string; player: (typeof userClub.roster)[0] }> = [];
    for (const c of career.clubs) {
      if (c.id === userClub.id) continue;
      for (const p of c.roster) {
        if (marketPosFilter !== 'ALL' && p.position !== marketPosFilter) continue;
        if (marketSearch && !p.name.toLowerCase().includes(marketSearch.toLowerCase())) continue;
        items.push({ clubId: c.id, clubName: c.shortName, clubCode: c.code, player: p });
      }
    }
    return items.sort((a, b) => b.player.overall - a.player.overall).slice(0, 24);
  }, [career.clubs, userClub.id, marketPosFilter, marketSearch]);

  const showToast = (msg: string) => {
    setTransferFeedback(msg);
    window.setTimeout(() => setTransferFeedback((cur) => (cur === msg ? null : cur)), 3200);
  };

  return (
    <div className="min-h-screen w-full bg-[#080b0e] text-[#f2f5f7] flex flex-col">
      {/* Top Bar Contract (exact 3 zones: Brand, Nav Tabs, Primary Action) */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-6 border-b border-white/10 bg-[#0b0f14] px-6 py-3.5">
        <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
          <button
            onClick={onExitToTitle}
            className="text-slate-400 hover:text-white transition-colors"
            title="Back to Main Menu"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <span className="font-display text-2xl font-extrabold tracking-tight text-white">
            VFX FOOTBALL
          </span>
        </div>

        <nav className="flex items-center gap-1 overflow-x-auto">
          {(
            [
              { id: 'overview', label: 'Overview' },
              { id: 'squad', label: 'Squad' },
              { id: 'league', label: 'League' },
              { id: 'transfers', label: 'Transfers' },
              { id: 'trophies', label: 'Trophies' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-1.5 text-sm font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 ${
                tab === item.id
                  ? 'bg-emerald-500 text-[#04120c] font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          {nextFixture ? (
            <button
              onClick={() => onPlayFixture(nextFixture)}
              className="flex items-center gap-1.5 rounded-sm bg-emerald-500 px-4 py-2 text-xs font-semibold text-[#04120c] hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Play Match</span>
            </button>
          ) : (
            <button
              onClick={() => onUpdateCareer(startNextSeason(career))}
              className="flex items-center gap-1.5 rounded-sm bg-amber-400 px-4 py-2 text-xs font-semibold text-[#181203] hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Season {career.season + 1}</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Content Area */}
      <main className="mx-auto w-full max-w-[1280px] flex-1 px-6 py-7">
        {/* Club Identity Sub-header (clean unboxed metadata) */}
        <div className="mb-7 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div className="flex items-center gap-4">
            <ClubCrest club={userClub} size={52} />
            <div>
              <h1 className="font-display text-3xl font-bold tracking-tight text-white leading-none">
                {userClub.name}
              </h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span>Manager {career.managerName}</span>
                <span aria-hidden="true">·</span>
                <span>Season {career.season}</span>
                <span aria-hidden="true">·</span>
                <span>Round {career.currentRound} / {career.totalRounds}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">OVR {getClubRating(userClub)}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-7 text-right">
            <div>
              <div className="text-[11px] text-slate-400">Position</div>
              <div className="font-display text-2xl font-bold text-white tabular-nums">
                #{userRank}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Points</div>
              <div className="font-display text-2xl font-bold text-emerald-400 tabular-nums">
                {userRow?.pts ?? 0}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Budget</div>
              <div className="font-display text-2xl font-bold text-white tabular-nums">
                €{userClub.budget.toFixed(1)}M
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Training Pts</div>
              <div className="font-display text-2xl font-bold text-amber-400 tabular-nums">
                {career.trainingPoints}
              </div>
            </div>
          </div>
        </div>

        {/* Toast Feedback */}
        {transferFeedback && (
          <div className="mb-5 rounded-sm border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-200">
            {transferFeedback}
          </div>
        )}

        {/* TAB 1: OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-8">
            {/* Hero Next Fixture Split */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-8 relative overflow-hidden rounded-sm border border-white/10 bg-[#10161d] min-h-[290px] flex flex-col justify-end">
                <img
                  src={GENERATED_ASSETS.stadiumHero}
                  alt="Floodlit stadium pitch"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 h-full w-full object-cover opacity-55"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#080b0e] via-[#080b0e]/75 to-transparent" />

                <div className="relative z-10 p-7">
                  {nextFixture && homeClub && awayClub ? (
                    <>
                      <div className="text-xs text-emerald-400 font-medium">
                        Next Fixture · Round {nextFixture.round} · {homeClub.stadium} · {nextFixture.weather === 'rain' ? 'Rainy Dusk' : nextFixture.weather === 'golden' ? 'Golden Hour' : 'Night Floodlights'}
                      </div>
                      <div className="mt-4 flex flex-wrap items-center gap-6">
                        <div className="flex items-center gap-3">
                          <ClubCrest club={homeClub} size={48} />
                          <div>
                            <div className="font-display text-3xl font-extrabold text-white leading-none">
                              {homeClub.shortName}
                            </div>
                            <div className="text-xs text-slate-400 mt-1 tabular-nums">
                              OVR {getClubRating(homeClub)}
                            </div>
                          </div>
                        </div>

                        <span className="font-display text-2xl font-bold text-slate-400">VS</span>

                        <div className="flex items-center gap-3">
                          <ClubCrest club={awayClub} size={48} />
                          <div>
                            <div className="font-display text-3xl font-extrabold text-white leading-none">
                              {awayClub.shortName}
                            </div>
                            <div className="text-xs text-slate-400 mt-1 tabular-nums">
                              OVR {getClubRating(awayClub)}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="mt-6 flex flex-wrap items-center gap-3">
                        <button
                          onClick={() => onPlayFixture(nextFixture)}
                          className="flex items-center gap-2 rounded-sm bg-emerald-500 px-6 py-2.5 text-sm font-semibold text-[#04120c] hover:bg-emerald-400 transition-colors"
                        >
                          <Play className="h-4 w-4 fill-current" />
                          <span>Kick Off 3D Match</span>
                        </button>
                        <button
                          onClick={() => onSimulateFixture(nextFixture)}
                          className="flex items-center gap-2 rounded-sm border border-white/15 bg-[#121922] px-5 py-2.5 text-sm font-medium text-slate-200 hover:bg-[#1b2633] transition-colors"
                        >
                          <FastForward className="h-4 w-4" />
                          <span>Quick Simulate</span>
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="text-xs text-amber-400 font-medium">
                        Season {career.season} Complete
                      </div>
                      <h2 className="mt-2 font-display text-4xl font-extrabold text-white">
                        Final League Position: #{userRank}
                      </h2>
                      <p className="mt-1 text-sm text-slate-300">
                        Finished with {userRow?.pts ?? 0} points · {userRow?.gf ?? 0} goals scored.
                      </p>
                      <button
                        onClick={() => onUpdateCareer(startNextSeason(career))}
                        className="mt-5 rounded-sm bg-amber-400 px-6 py-2.5 text-sm font-semibold text-[#181203] hover:bg-amber-300 transition-colors"
                      >
                        Advance to Season {career.season + 1}
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Manager Office / Confidence Card */}
              <div className="lg:col-span-4 relative overflow-hidden rounded-sm border border-white/10 bg-[#10161d] flex flex-col justify-between">
                <img
                  src={GENERATED_ASSETS.managerOffice}
                  alt="Manager tactical office"
                  referrerPolicy="no-referrer"
                  className="h-32 w-full object-cover opacity-80"
                />
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <div className="text-xs text-slate-400">Board Objective</div>
                    <div className="mt-0.5 text-base font-semibold text-white">{userClub.objective}</div>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-slate-400">Board Confidence</span>
                        <span className="font-mono text-white tabular-nums">{career.boardConfidence}%</span>
                      </div>
                      <div className="h-1.5 w-full bg-white/10">
                        <div className="h-full bg-emerald-400" style={{ width: `${career.boardConfidence}%` }} />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-slate-400">Fan Morale</span>
                        <span className="font-mono text-white tabular-nums">{career.fanMorale}%</span>
                      </div>
                      <div className="h-1.5 w-full bg-white/10">
                        <div className="h-full bg-sky-400" style={{ width: `${career.fanMorale}%` }} />
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between border-t border-white/10 pt-3 text-xs text-slate-400">
                    <span>Recent Form</span>
                    <div className="flex items-center gap-1.5 font-mono font-semibold">
                      {(userRow?.form.length ? userRow.form : ['-']).map((f, i) => (
                        <span
                          key={i}
                          className={
                            f === 'W' ? 'text-emerald-400' : f === 'L' ? 'text-rose-400' : 'text-slate-300'
                          }
                        >
                          {f}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Lower Split: Club News + Compact Standings Snapshot */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 rounded-sm border border-white/10 bg-[#0d1218] p-6">
                <h2 className="font-display text-2xl font-bold text-white mb-4">Club Dispatch</h2>
                <div className="divide-y divide-white/8">
                  {career.news.slice(0, 5).map((n) => (
                    <article key={n.id} className="py-3.5 first:pt-0 last:pb-0">
                      <div className="flex items-center gap-2 text-[11px] text-slate-400">
                        <span className="text-emerald-400 font-medium">{n.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>Round {n.round}</span>
                      </div>
                      <h3 className="mt-1 text-sm font-semibold text-white">{n.headline}</h3>
                      <p className="mt-0.5 text-xs text-slate-400 leading-relaxed">{n.body}</p>
                    </article>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 rounded-sm border border-white/10 bg-[#0d1218] p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-display text-2xl font-bold text-white">Top 6 Table</h2>
                  <button
                    onClick={() => setTab('league')}
                    className="text-xs font-medium text-emerald-400 hover:underline"
                  >
                    Full Table
                  </button>
                </div>
                <table className="w-full text-xs tabular-nums">
                  <thead>
                    <tr className="border-b border-white/10 text-left text-slate-400">
                      <th className="py-2 font-medium">#</th>
                      <th className="py-2 font-medium">Club</th>
                      <th className="py-2 font-medium text-right">MP</th>
                      <th className="py-2 font-medium text-right">GD</th>
                      <th className="py-2 font-medium text-right">PTS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {sortedTable.slice(0, 6).map((row, idx) => {
                      const c = career.clubs.find((cl) => cl.id === row.clubId)!;
                      const isMe = c.id === userClub.id;
                      return (
                        <tr key={row.clubId} className={isMe ? 'bg-emerald-500/10' : ''}>
                          <td className="py-2.5 text-slate-400 font-mono">{idx + 1}</td>
                          <td className="py-2.5 font-medium text-white">
                            <div className="flex items-center gap-2">
                              <ClubCrest club={c} size={20} />
                              <span>{c.shortName}</span>
                            </div>
                          </td>
                          <td className="py-2.5 text-right text-slate-300 font-mono">{row.played}</td>
                          <td className="py-2.5 text-right text-slate-300 font-mono">
                            {row.gf - row.ga >= 0 ? `+${row.gf - row.ga}` : row.gf - row.ga}
                          </td>
                          <td className="py-2.5 text-right font-mono font-bold text-white">{row.pts}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: SQUAD & TACTICS */}
        {tab === 'squad' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Interactive Formation Pitch Diagram */}
              <div className="lg:col-span-5 rounded-sm border border-white/10 bg-[#0d1218] p-5">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-display text-2xl font-bold text-white">Starting VII</h2>
                  <span className="text-xs text-slate-400">
                    {selectedStarterId ? 'Select bench player to swap' : 'Click starter to swap'}
                  </span>
                </div>

                {/* Tactical Pitch Board */}
                <div className="relative aspect-[3/3.6] w-full overflow-hidden rounded-sm border border-white/15 bg-[#194a24]">
                  <div className="absolute inset-x-0 top-1/2 h-px bg-white/30" />
                  <div className="absolute left-1/2 top-1/2 h-20 w-20 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/30" />
                  <div className="absolute left-1/2 top-0 h-14 w-36 -translate-x-1/2 border-b border-x border-white/30" />
                  <div className="absolute left-1/2 bottom-0 h-14 w-36 -translate-x-1/2 border-t border-x border-white/30" />

                  {FORMATION_SLOTS[userClub.formation].map((slot, idx) => {
                    const p = starters[idx];
                    if (!p) return null;
                    const isSel = selectedStarterId === p.id;
                    const leftPct = 50 + slot.x * 78;
                    const topPct = 6 + slot.z * 84;
                    return (
                      <button
                        key={p.id}
                        onClick={() => setSelectedStarterId(isSel ? null : p.id)}
                        style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                        className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center transition-transform hover:scale-105 ${
                          isSel ? 'scale-110' : ''
                        }`}
                      >
                        <span
                          className={`flex h-9 w-9 items-center justify-center rounded-full border-2 font-display text-sm font-bold shadow-md ${
                            isSel
                              ? 'border-amber-400 bg-amber-400 text-[#120d02]'
                              : p.position === 'GK'
                                ? 'border-white bg-amber-500 text-black'
                                : 'border-white/90 text-white'
                          }`}
                          style={
                            !isSel && p.position !== 'GK'
                              ? { backgroundColor: userClub.primaryColor }
                              : undefined
                          }
                        >
                          {p.number}
                        </span>
                        <span className="mt-1 rounded-[2px] bg-[#080b0e]/90 px-1.5 py-0.5 text-[10px] font-semibold text-white whitespace-nowrap">
                          {p.shortName} · {p.overall}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Formation & Play Style Controls */}
                <div className="mt-5 space-y-4">
                  <div>
                    <div className="text-xs text-slate-400 mb-2">Formation</div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {FORMATIONS.map((fm) => (
                        <button
                          key={fm}
                          onClick={() => onUpdateCareer(updateTactics(career, fm, userClub.style))}
                          className={`py-1.5 rounded-sm text-xs font-mono font-semibold border transition-colors ${
                            userClub.formation === fm
                              ? 'bg-emerald-500 border-emerald-400 text-[#04120c]'
                              : 'bg-[#141b24] border-white/10 text-slate-300 hover:text-white'
                          }`}
                        >
                          {fm}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400 mb-2">Play Style</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {PLAY_STYLES.map((st) => (
                        <button
                          key={st.id}
                          onClick={() => onUpdateCareer(updateTactics(career, userClub.formation, st.id))}
                          className={`p-2 rounded-sm text-left border transition-colors ${
                            userClub.style === st.id
                              ? 'bg-emerald-500/15 border-emerald-500 text-white'
                              : 'bg-[#141b24] border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <div className="text-xs font-semibold">{st.label}</div>
                          <div className="text-[11px] text-slate-400">{st.desc}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Roster + Training Panel */}
              <div className="lg:col-span-7 space-y-6">
                {/* Weekly Training Recovery Action */}
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-sm border border-white/10 bg-[#0d1218] p-5">
                  <div>
                    <div className="text-xs text-amber-400 font-medium">Training Ground</div>
                    <div className="font-display text-2xl font-bold text-white">
                      {career.trainingPoints} Sessions Available
                    </div>
                    <p className="text-xs text-slate-400">
                      Boost player attributes below or run a squad recovery session (+15% fitness).
                    </p>
                  </div>
                  <button
                    disabled={career.trainingPoints <= 0}
                    onClick={() => {
                      onUpdateCareer(trainPlayer(career, starters[0]?.id ?? userClub.roster[0].id, 'recovery'));
                      showToast('Full squad recovery drill complete (+15% fitness).');
                    }}
                    className="rounded-sm bg-amber-400 disabled:opacity-40 px-4 py-2 text-xs font-semibold text-[#181203] hover:bg-amber-300 transition-colors whitespace-nowrap"
                  >
                    Squad Recovery
                  </button>
                </div>

                {/* Full Squad Table */}
                <div className="rounded-sm border border-white/10 bg-[#0d1218] p-5 overflow-x-auto">
                  <h2 className="font-display text-2xl font-bold text-white mb-4">Full Squad ({userClub.roster.length})</h2>
                  <table className="w-full text-xs tabular-nums min-w-[600px]">
                    <thead>
                      <tr className="border-b border-white/10 text-left text-slate-400">
                        <th className="py-2 font-medium">Player</th>
                        <th className="py-2 font-medium">POS</th>
                        <th className="py-2 font-medium text-right">OVR</th>
                        <th className="py-2 font-medium text-right">AGE</th>
                        <th className="py-2 font-medium text-right">FIT</th>
                        <th className="py-2 font-medium text-right">GLS</th>
                        <th className="py-2 font-medium text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {[...starters, ...bench].map((p) => {
                        const isStarter = userClub.startingIds.includes(p.id);
                        return (
                          <tr
                            key={p.id}
                            className={`${isStarter ? 'bg-white/[0.02]' : ''} ${
                              selectedStarterId && !isStarter ? 'hover:bg-emerald-500/15 cursor-pointer' : ''
                            }`}
                          >
                            <td className="py-2.5">
                              <div className="font-medium text-white">
                                #{p.number} {p.name}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {isStarter ? 'Starter' : 'Bench'} · {p.nationality} · POT {p.potential}
                              </div>
                            </td>
                            <td className="py-2.5 font-mono text-slate-300">{p.position}</td>
                            <td className="py-2.5 text-right font-mono font-bold text-emerald-400">{p.overall}</td>
                            <td className="py-2.5 text-right font-mono text-slate-300">{p.age}</td>
                            <td className="py-2.5 text-right font-mono text-slate-300">{p.fitness}%</td>
                            <td className="py-2.5 text-right font-mono text-white">{p.goals}</td>
                            <td className="py-2.5 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                {selectedStarterId && !isStarter ? (
                                  <button
                                    onClick={() => {
                                      onUpdateCareer(swapStarter(career, selectedStarterId, p.id));
                                      setSelectedStarterId(null);
                                    }}
                                    className="px-2.5 py-1 rounded-sm bg-emerald-500 text-[11px] font-semibold text-[#04120c]"
                                  >
                                    Swap In
                                  </button>
                                ) : (
                                  <button
                                    disabled={career.trainingPoints <= 0}
                                    onClick={() => {
                                      const focus = p.position === 'FWD' ? 'shooting' : p.position === 'MID' ? 'passing' : 'defending';
                                      onUpdateCareer(trainPlayer(career, p.id, focus));
                                      showToast(`${p.shortName} improved ${focus} (+2).`);
                                    }}
                                    className="flex items-center gap-1 px-2 py-1 rounded-sm border border-white/15 text-[11px] text-slate-200 hover:border-emerald-400 disabled:opacity-35"
                                    title="Train (+2 primary attribute)"
                                  >
                                    <TrendingUp className="h-3 w-3" />
                                    <span>Train</span>
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: LEAGUE STANDINGS, FIXTURES & GOLDEN BOOT */}
        {tab === 'league' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 rounded-sm border border-white/10 bg-[#0d1218] p-6 overflow-x-auto">
              <h2 className="font-display text-2xl font-bold text-white mb-4">Premier Crown League Standings</h2>
              <table className="w-full text-xs tabular-nums min-w-[540px]">
                <thead>
                  <tr className="border-b border-white/10 text-left text-slate-400">
                    <th className="py-2 font-medium">#</th>
                    <th className="py-2 font-medium">Club</th>
                    <th className="py-2 font-medium text-right">MP</th>
                    <th className="py-2 font-medium text-right">W</th>
                    <th className="py-2 font-medium text-right">D</th>
                    <th className="py-2 font-medium text-right">L</th>
                    <th className="py-2 font-medium text-right">GF</th>
                    <th className="py-2 font-medium text-right">GA</th>
                    <th className="py-2 font-medium text-right">GD</th>
                    <th className="py-2 font-medium text-right">PTS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {sortedTable.map((row, idx) => {
                    const c = career.clubs.find((cl) => cl.id === row.clubId)!;
                    const isMe = c.id === userClub.id;
                    return (
                      <tr key={row.clubId} className={isMe ? 'bg-emerald-500/12' : ''}>
                        <td className="py-2.5 font-mono text-slate-400">{idx + 1}</td>
                        <td className="py-2.5 font-medium text-white">
                          <div className="flex items-center gap-2.5">
                            <ClubCrest club={c} size={22} />
                            <span>{c.name}</span>
                          </div>
                        </td>
                        <td className="py-2.5 text-right font-mono text-slate-300">{row.played}</td>
                        <td className="py-2.5 text-right font-mono text-slate-300">{row.won}</td>
                        <td className="py-2.5 text-right font-mono text-slate-300">{row.drawn}</td>
                        <td className="py-2.5 text-right font-mono text-slate-300">{row.lost}</td>
                        <td className="py-2.5 text-right font-mono text-slate-300">{row.gf}</td>
                        <td className="py-2.5 text-right font-mono text-slate-300">{row.ga}</td>
                        <td className="py-2.5 text-right font-mono text-slate-300">
                          {row.gf - row.ga >= 0 ? `+${row.gf - row.ga}` : row.gf - row.ga}
                        </td>
                        <td className="py-2.5 text-right font-mono font-bold text-white">{row.pts}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="lg:col-span-4 space-y-6">
              {/* Fixtures by Round */}
              <div className="rounded-sm border border-white/10 bg-[#0d1218] p-5">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-display text-xl font-bold text-white">Round {fixtureRoundView}</h2>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setFixtureRoundView((r) => Math.max(1, r - 1))}
                      className="px-2 py-1 text-xs rounded-sm border border-white/15 hover:bg-white/10"
                    >
                      Prev
                    </button>
                    <button
                      onClick={() => setFixtureRoundView((r) => Math.min(career.totalRounds, r + 1))}
                      className="px-2 py-1 text-xs rounded-sm border border-white/15 hover:bg-white/10"
                    >
                      Next
                    </button>
                  </div>
                </div>
                <div className="divide-y divide-white/5 text-xs">
                  {career.fixtures
                    .filter((f) => f.round === fixtureRoundView)
                    .map((f) => {
                      const h = career.clubs.find((c) => c.id === f.homeId)!;
                      const a = career.clubs.find((c) => c.id === f.awayId)!;
                      const isMine = h.id === userClub.id || a.id === userClub.id;
                      return (
                        <div key={f.id} className={`flex items-center justify-between py-2.5 ${isMine ? 'text-emerald-300 font-semibold' : 'text-slate-300'}`}>
                          <span className="truncate w-[38%]">{h.shortName}</span>
                          <span className="font-mono text-white">
                            {f.played ? `${f.homeGoals} – ${f.awayGoals}` : 'vs'}
                          </span>
                          <span className="truncate w-[38%] text-right">{a.shortName}</span>
                        </div>
                      );
                    })}
                </div>
              </div>

              {/* Golden Boot Leaderboard */}
              <div className="rounded-sm border border-white/10 bg-[#0d1218] p-5">
                <h2 className="font-display text-xl font-bold text-white mb-3">Golden Boot</h2>
                {topScorers.length === 0 ? (
                  <p className="text-xs text-slate-400">Goals will appear here once fixtures begin.</p>
                ) : (
                  <div className="divide-y divide-white/5 text-xs tabular-nums">
                    {topScorers.slice(0, 6).map((item, idx) => (
                      <div key={item.player.id} className="flex items-center justify-between py-2">
                        <div>
                          <span className="font-mono text-slate-500 mr-2">{idx + 1}.</span>
                          <span className="font-medium text-white">{item.player.name}</span>
                          <span className="ml-2 text-slate-400">{item.club.code}</span>
                        </div>
                        <span className="font-mono font-bold text-emerald-400">{item.player.goals}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: TRANSFERS & YOUTH ACADEMY */}
        {tab === 'transfers' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Transfer Market */}
              <div className="lg:col-span-8 rounded-sm border border-white/10 bg-[#0d1218] p-6">
                <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-white">Transfer Market</h2>
                    <div className="text-xs text-slate-400">
                      Available Budget: <span className="font-mono text-emerald-400 font-semibold">€{userClub.budget.toFixed(1)}M</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={marketSearch}
                      onChange={(e) => setMarketSearch(e.target.value)}
                      placeholder="Search player..."
                      className="rounded-sm border border-white/15 bg-[#121922] px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                    />
                    <div className="flex items-center bg-[#121922] p-0.5 rounded-sm border border-white/10">
                      {(['ALL', 'GK', 'DEF', 'MID', 'FWD'] as const).map((pos) => (
                        <button
                          key={pos}
                          onClick={() => setMarketPosFilter(pos)}
                          className={`px-2.5 py-1 text-[11px] font-medium rounded-[2px] ${
                            marketPosFilter === pos ? 'bg-emerald-500 text-[#04120c]' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {pos}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs tabular-nums min-w-[540px]">
                    <thead>
                      <tr className="border-b border-white/10 text-left text-slate-400">
                        <th className="py-2 font-medium">Player</th>
                        <th className="py-2 font-medium">Club</th>
                        <th className="py-2 font-medium">POS</th>
                        <th className="py-2 font-medium text-right">OVR</th>
                        <th className="py-2 font-medium text-right">FEE</th>
                        <th className="py-2 font-medium text-right">Negotiate</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {transferTargets.map(({ clubId, clubName, player }) => (
                        <tr key={player.id}>
                          <td className="py-2.5">
                            <div className="font-medium text-white">{player.name}</div>
                            <div className="text-[11px] text-slate-400">Age {player.age} · POT {player.potential}</div>
                          </td>
                          <td className="py-2.5 text-slate-300">{clubName}</td>
                          <td className="py-2.5 font-mono text-slate-300">{player.position}</td>
                          <td className="py-2.5 text-right font-mono font-bold text-white">{player.overall}</td>
                          <td className="py-2.5 text-right font-mono text-emerald-400">€{player.value.toFixed(1)}M</td>
                          <td className="py-2.5 text-right">
                            <button
                              disabled={userClub.budget < player.value}
                              onClick={() => {
                                const res = signPlayer(career, clubId, player.id);
                                if (res.ok) {
                                  onUpdateCareer(res.state);
                                  showToast(`Signed ${player.name} for €${player.value.toFixed(1)}M.`);
                                } else if (res.reason) {
                                  showToast(res.reason);
                                }
                              }}
                              className="px-3 py-1 rounded-sm bg-emerald-500 hover:bg-emerald-400 disabled:opacity-35 text-[11px] font-semibold text-[#04120c]"
                            >
                              Sign
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Right Column: Sell Players + Youth Academy */}
              <div className="lg:col-span-4 space-y-6">
                <div className="rounded-sm border border-white/10 bg-[#0d1218] p-5">
                  <h2 className="font-display text-xl font-bold text-white mb-3">Youth Academy</h2>
                  <div className="divide-y divide-white/5 text-xs">
                    {career.youthPool.length === 0 ? (
                      <p className="text-slate-400 py-2">New prospects arrive next season.</p>
                    ) : (
                      career.youthPool.map((yp) => (
                        <div key={yp.id} className="flex items-center justify-between py-2.5">
                          <div>
                            <div className="font-medium text-white">{yp.name}</div>
                            <div className="text-[11px] text-slate-400">
                              {yp.position} · Age {yp.age} · OVR {yp.overall} / POT {yp.potential}
                            </div>
                          </div>
                          <button
                            onClick={() => {
                              onUpdateCareer(promoteYouth(career, yp.id));
                              showToast(`Promoted ${yp.name} to the first team.`);
                            }}
                            className="flex items-center gap-1 px-2.5 py-1 rounded-sm border border-emerald-500/50 text-emerald-300 hover:bg-emerald-500/15 text-[11px] font-medium"
                          >
                            <UserPlus className="h-3 w-3" />
                            <span>Promote</span>
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="rounded-sm border border-white/10 bg-[#0d1218] p-5">
                  <h2 className="font-display text-xl font-bold text-white mb-3">Sell Squad Players</h2>
                  <div className="max-h-72 overflow-y-auto divide-y divide-white/5 text-xs tabular-nums">
                    {bench.map((p) => (
                      <div key={p.id} className="flex items-center justify-between py-2.5">
                        <div>
                          <div className="font-medium text-white">{p.name}</div>
                          <div className="text-[11px] text-slate-400">
                            {p.position} · OVR {p.overall} · Value €{(p.value * 0.92).toFixed(1)}M
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            const res = sellPlayer(career, p.id);
                            if (res.ok) {
                              onUpdateCareer(res.state);
                              showToast(`Sold ${p.name} for €${(p.value * 0.92).toFixed(1)}M.`);
                            } else if (res.reason) {
                              showToast(res.reason);
                            }
                          }}
                          className="px-2.5 py-1 rounded-sm border border-white/15 hover:border-rose-400 hover:text-rose-300 text-[11px] font-medium text-slate-300"
                        >
                          Sell
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: TROPHIES & HISTORY */}
        {tab === 'trophies' && (
          <div className="space-y-6">
            <div className="relative overflow-hidden rounded-sm border border-white/10 bg-[#0d1218] min-h-[260px] flex items-end">
              <img
                src={GENERATED_ASSETS.trophyGold}
                alt="Championship trophy"
                referrerPolicy="no-referrer"
                className="absolute inset-0 h-full w-full object-cover opacity-55"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#080b0e] via-[#080b0e]/60 to-transparent" />
              <div className="relative z-10 p-8 flex flex-wrap items-end justify-between w-full gap-4">
                <div>
                  <div className="text-xs text-amber-400 font-medium">Club Honors</div>
                  <h2 className="font-display text-4xl font-extrabold text-white mt-1">
                    Trophy Cabinet
                  </h2>
                  <p className="text-sm text-slate-300 mt-1">
                    {career.trophies.length} major honors earned across {career.season} season(s).
                  </p>
                </div>
                {!confirmReset ? (
                  <button
                    onClick={() => setConfirmReset(true)}
                    className="rounded-sm border border-white/20 bg-[#141a22] px-4 py-2 text-xs font-medium text-slate-300 hover:border-rose-400 hover:text-rose-200 transition-colors"
                  >
                    Reset Career Save
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setConfirmReset(false);
                        onResetCareer();
                      }}
                      className="rounded-sm bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500 transition-colors"
                    >
                      Confirm Reset
                    </button>
                    <button
                      onClick={() => setConfirmReset(false)}
                      className="rounded-sm border border-white/20 bg-[#141a22] px-3 py-2 text-xs font-medium text-slate-300 hover:text-white transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>

            {career.trophies.length === 0 ? (
              <div className="rounded-sm border border-white/10 bg-[#0d1218] p-10 text-center">
                <Trophy className="mx-auto h-10 w-10 text-slate-600 mb-3" />
                <div className="font-display text-2xl font-bold text-white">Cabinet Empty</div>
                <p className="mt-1 text-sm text-slate-400">
                  Finish in the Top 3 of the Premier Crown League to claim silverware and season bonuses.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {career.trophies.map((t, i) => (
                  <div key={i} className="rounded-sm border border-amber-400/30 bg-[#10161d] p-5">
                    <div className="text-xs font-mono text-amber-400">Season {t.season}</div>
                    <div className="mt-1 font-display text-2xl font-bold text-white">{t.title}</div>
                    <div className="mt-2 text-xs text-slate-400 tabular-nums">
                      {t.clubName} · #{t.position} · {t.points} PTS · {t.goalsScored} GF
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
