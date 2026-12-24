import { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Coins,
  CreditCard,
  Flame,
  Gem,
  Newspaper,
  Play,
  Shield,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import {
  buildRivalsLeaderboard,
  claimAllReadyQuests,
  claimQuestById,
  EXTRA_TIME_SCORES,
  getClaimableQuestCount,
  getDivisionInfo,
  LEAGUES_DIRECTORY,
  progressQuest,
  saveFC27State,
  type FC27State,
  type QuestCategory,
} from '../game/fc27Store';

interface LiveModesHubProps {
  state: FC27State;
  onUpdate: (next: FC27State) => void;
  onLaunchRivals: (flavor: 'h2h' | 'vs-attack' | 'manager') => void;
  onOpenOnlinePvP: () => void;
  onBack: () => void;
}

export function LiveModesHub({ state, onUpdate, onLaunchRivals, onOpenOnlinePvP, onBack }: LiveModesHubProps) {
  const [tab, setTab] = useState<'rivals' | 'leagues' | 'quests' | 'extra'>('rivals');
  const [leagueFilter, setLeagueFilter] = useState('');
  const [questFilter, setQuestFilter] = useState<'all' | QuestCategory>('all');

  const div = getDivisionInfo(state.rivalsRating);
  const leaderboard = buildRivalsLeaderboard(state);
  const claimableCount = getClaimableQuestCount(state);

  const handleJoinLeague = (leagueId: string) => {
    const next: FC27State = {
      ...state,
      joinedLeagueId: leagueId,
      quests: progressQuest(state.quests, 'a-league', 1),
      updatedAtMs: Date.now(),
    };
    saveFC27State(next);
    onUpdate(next);
  };

  const handleClaimQuest = (questId: string) => {
    const next = claimQuestById(state, questId);
    if (next) onUpdate(next);
  };

  const handleClaimAll = () => {
    const res = claimAllReadyQuests(state);
    if (res.count > 0) onUpdate(res.next);
  };

  const filteredLeagues = LEAGUES_DIRECTORY.filter((l) => {
    const q = leagueFilter.trim().toLowerCase();
    if (!q) return true;
    return (
      l.name.toLowerCase().includes(q) ||
      l.region.toLowerCase().includes(q) ||
      l.language.toLowerCase().includes(q) ||
      l.favoriteClub.toLowerCase().includes(q)
    );
  });

  return (
    <div className="fixed inset-0 z-30 overflow-y-auto bg-[#080b0e] px-6 py-8">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <button
            onClick={onBack}
            className="flex items-center gap-2 text-sm text-slate-400 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Menu</span>
          </button>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-sm border border-amber-400/35 bg-[#19150b] px-3 py-1.5 text-xs font-mono font-bold text-amber-300">
              <Coins className="h-3.5 w-3.5" />
              <span>{state.coins.toLocaleString()}</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-sm border border-cyan-400/35 bg-[#081b24] px-3 py-1.5 text-xs font-mono font-bold text-cyan-300">
              <CreditCard className="h-3.5 w-3.5" />
              <span>{state.credits.toLocaleString()}</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-sm border border-sky-400/35 bg-[#0c1824] px-3 py-1.5 text-xs font-mono font-bold text-sky-300">
              <Gem className="h-3.5 w-3.5" />
              <span>{state.gems}</span>
            </div>
          </div>
        </div>

        <div className="text-xs font-mono text-emerald-400 tracking-wider">VFX FOOTBALL 2027 · LIVE HUB</div>
        <h1 className="mt-1 font-display text-5xl font-extrabold text-white">Rivals, Leagues &amp; Extra Time</h1>

        {/* Tabs */}
        <div className="mt-6 flex flex-wrap gap-2">
          {([
            { id: 'rivals', label: 'Division Rivals & Leaderboards', icon: Swords },
            { id: 'leagues', label: 'Leagues (100 Members)', icon: Users },
            { id: 'quests', label: 'Daily Training & Quests', icon: Flame },
            { id: 'extra', label: 'Extra Time Scores', icon: Newspaper },
          ] as const).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-2 rounded-sm border px-4 py-2 text-xs font-semibold transition-colors ${
                  tab === t.id
                    ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                    : 'border-white/10 bg-[#0d1218] text-slate-300 hover:border-white/25'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* 1. DIVISION RIVALS */}
        {tab === 'rivals' && (
          <div className="mt-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-sm border border-emerald-500/40 bg-[#0c1a14] p-5 flex flex-col justify-between">
                <div>
                  <span className="text-[10px] font-mono text-emerald-400">FULL MATCH · RANKED</span>
                  <h3 className="mt-1 font-display text-3xl font-extrabold text-white">1v1 Head-to-Head</h3>
                  <p className="mt-1.5 text-xs text-slate-300">
                    Full tactical match with live Game Plans (1–4) and Skill Moves (V). Climb weekly Leaderboards.
                  </p>
                </div>
                <div className="mt-4 flex gap-2">
                  <button
                    onClick={() => onLaunchRivals('h2h')}
                    className="flex-1 flex items-center justify-center gap-1.5 rounded-sm bg-emerald-500 py-2 text-xs font-bold text-[#04120c] hover:bg-emerald-400"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>Ranked Match</span>
                  </button>
                  <button
                    onClick={onOpenOnlinePvP}
                    className="rounded-sm border border-emerald-400/40 bg-[#12261d] px-3 py-2 text-xs font-semibold text-emerald-200"
                  >
                    Online
                  </button>
                </div>
              </div>

              <div className="rounded-sm border border-amber-400/40 bg-[#1a150b] p-5 flex flex-col justify-between">
                <div>
                  <span className="text-[10px] font-mono text-amber-400">FAST 60s · HIGH TEMPO</span>
                  <h3 className="mt-1 font-display text-3xl font-extrabold text-white">VS Attack</h3>
                  <p className="mt-1.5 text-xs text-slate-300">
                    Rapid-fire 60-second scoring duel where every second counts for maximum Coins &amp; Rivals Rating.
                  </p>
                </div>
                <button
                  onClick={() => onLaunchRivals('vs-attack')}
                  className="mt-4 w-full flex items-center justify-center gap-1.5 rounded-sm bg-amber-400 py-2 text-xs font-bold text-[#181002] hover:bg-amber-300"
                >
                  <Flame className="h-3.5 w-3.5" />
                  <span>Play VS Attack</span>
                </button>
              </div>

              <div className="rounded-sm border border-sky-400/40 bg-[#0d1926] p-5 flex flex-col justify-between">
                <div>
                  <span className="text-[10px] font-mono text-sky-400">TACTICAL AUTO-SIM</span>
                  <h3 className="mt-1 font-display text-3xl font-extrabold text-white">Manager Mode</h3>
                  <p className="mt-1.5 text-xs text-slate-300">
                    Direct your club from the touchline with live AI vs AI tactics, 2x speed, and instant Game Plan swaps.
                  </p>
                </div>
                <button
                  onClick={() => onLaunchRivals('manager')}
                  className="mt-4 w-full flex items-center justify-center gap-1.5 rounded-sm bg-sky-400 py-2 text-xs font-bold text-[#041016] hover:bg-sky-300"
                >
                  <Shield className="h-3.5 w-3.5" />
                  <span>Enter Manager Mode</span>
                </button>
              </div>
            </div>

            {/* Division Status + Weekly Leaderboard */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="rounded-sm border border-white/12 bg-[#0d1218] p-5 space-y-3">
                <div className="text-xs font-mono text-slate-400">YOUR DIVISION</div>
                <div className="font-display text-4xl font-extrabold" style={{ color: div.color }}>
                  {div.name}
                </div>
                <div className="font-mono text-sm text-white">Rating: {state.rivalsRating} pts</div>
                <div className="text-xs text-slate-400">
                  Record: {state.rivalsWins}W · {state.rivalsDraws}D · {state.rivalsLosses}L
                </div>
                <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-400"
                    style={{ width: `${Math.min(100, (state.rivalsRating / div.nextAt) * 100)}%` }}
                  />
                </div>
                <div className="text-[11px] text-slate-400">Next tier at {div.nextAt} rating</div>
              </div>

              <div className="lg:col-span-2 rounded-sm border border-white/12 bg-[#0d1218] p-5">
                <div className="flex items-center justify-between mb-3">
                  <span className="font-display text-2xl font-bold text-white">Weekly Leaderboard</span>
                  <Trophy className="h-4 w-4 text-amber-400" />
                </div>
                <div className="space-y-1.5">
                  {leaderboard.map((row) => (
                    <div
                      key={row.name}
                      className={`flex items-center justify-between rounded-sm px-3 py-2 text-xs ${
                        row.isYou
                          ? 'border border-emerald-500/45 bg-emerald-500/12 text-white font-semibold'
                          : 'bg-[#121821] text-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-mono w-5 text-slate-400">#{row.rank}</span>
                        <span className="text-white">{row.name}</span>
                        <span className="text-[10px] text-slate-400">{row.club}</span>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="text-[10px] font-mono text-sky-300">{row.division}</span>
                        <span className="font-mono font-bold text-amber-300">{row.rating}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 2. LEAGUES (100 Members) */}
        {tab === 'leagues' && (
          <div className="mt-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <input
                type="text"
                value={leagueFilter}
                onChange={(e) => setLeagueFilter(e.target.value)}
                placeholder="Filter by language, region, or club..."
                className="w-full max-w-sm rounded-sm border border-white/15 bg-[#121821] px-3.5 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
              />
              <div className="text-xs font-mono text-emerald-400">
                Your Season Contribution: {state.leagueContribution} pts
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredLeagues.map((lg) => {
                const joined = state.joinedLeagueId === lg.id;
                return (
                  <div
                    key={lg.id}
                    className={`rounded-sm border p-5 flex flex-col justify-between ${
                      joined ? 'border-emerald-400 bg-[#0c1a14]' : 'border-white/12 bg-[#0d1218]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="rounded-[2px] bg-[#1a2430] px-2 py-0.5 font-mono text-[10px] font-bold text-sky-300">
                          [{lg.tag}]
                        </span>
                        <span className="font-mono text-[11px] text-slate-300">
                          {lg.members}/{lg.maxMembers} Members
                        </span>
                      </div>
                      <h3 className="mt-2 font-display text-2xl font-bold text-white">{lg.name}</h3>
                      <div className="mt-1.5 space-y-0.5 text-xs text-slate-400">
                        <div>Region: {lg.region} · {lg.language}</div>
                        <div>Club Tag: {lg.favoriteClub}</div>
                        <div className="text-amber-300 font-mono">
                          Season Points: {(lg.seasonPoints + (joined ? state.leagueContribution : 0)).toLocaleString()}
                        </div>
                      </div>
                    </div>
                    <button
                      disabled={joined}
                      onClick={() => handleJoinLeague(lg.id)}
                      className={`mt-4 w-full rounded-sm py-2 text-xs font-semibold ${
                        joined
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-emerald-500 text-[#04120c] hover:bg-emerald-400'
                      }`}
                    >
                      {joined ? 'Active League' : 'Join League'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 3. DAILY, WEEKLY, MONTHLY & ACHIEVEMENTS */}
        {tab === 'quests' && (
          <div className="mt-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'daily', 'weekly', 'monthly', 'achievement'] as const).map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setQuestFilter(cat)}
                    className={`rounded-sm border px-3 py-1 text-xs font-semibold capitalize transition-colors ${
                      questFilter === cat
                        ? 'border-emerald-400 bg-emerald-500/18 text-white'
                        : 'border-white/10 bg-[#0d1218] text-slate-300 hover:border-white/25'
                    }`}
                  >
                    {cat === 'all' ? `All (${state.quests.length})` : cat}
                  </button>
                ))}
              </div>

              {claimableCount > 0 && (
                <button
                  onClick={handleClaimAll}
                  className="rounded-sm bg-amber-400 px-3.5 py-1.5 text-xs font-bold text-[#181002] hover:bg-amber-300"
                >
                  Claim All ({claimableCount})
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {state.quests
                .filter((q) => questFilter === 'all' || q.category === questFilter)
                .map((q) => {
                  const ready = q.progress >= q.target && !q.claimed;
                  const pct = Math.round((Math.min(q.progress, q.target) / q.target) * 100);
                  return (
                    <div
                      key={q.id}
                      className={`rounded-sm border p-4 flex items-center justify-between gap-4 ${
                        ready ? 'border-amber-400 bg-[#1a150b]' : 'border-white/12 bg-[#0d1218]'
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="rounded-[2px] bg-[#18212b] px-1.5 py-0.5 font-mono text-[9px] uppercase text-sky-300">
                            {q.category}
                          </span>
                          <span className="text-xs font-semibold text-white truncate">{q.title}</span>
                        </div>
                        <div className="mt-2 h-1.5 w-full bg-white/10 overflow-hidden">
                          <div className="h-full bg-emerald-400" style={{ width: `${pct}%` }} />
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] font-mono text-slate-400">
                          <span>{q.progress}/{q.target}</span>
                          <span className="text-amber-300">+{q.rewardCoins.toLocaleString()} Coins</span>
                          <span className="text-cyan-300">+{q.rewardCredits ?? 40} Cr</span>
                          <span className="text-sky-300">+{q.rewardGems} Gems</span>
                        </div>
                      </div>
                      <button
                        disabled={!ready}
                        onClick={() => handleClaimQuest(q.id)}
                        className={`shrink-0 rounded-sm px-3.5 py-2 text-xs font-bold ${
                          q.claimed
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            : ready
                              ? 'bg-amber-400 text-[#181002] hover:bg-amber-300'
                              : 'bg-[#161e27] text-slate-500'
                        }`}
                      >
                        {q.claimed ? (
                          <span className="flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" />Done</span>
                        ) : ready ? (
                          'Claim'
                        ) : (
                          'Active'
                        )}
                      </button>
                    </div>
                  );
                })}
            </div>
          </div>
        )}

        {/* 4. EXTRA TIME MATCH SCORES */}
        {tab === 'extra' && (
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {EXTRA_TIME_SCORES.map((m) => (
              <div key={m.id} className="rounded-sm border border-white/12 bg-[#0d1218] p-4 space-y-2">
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span className="text-emerald-400">{m.comp}</span>
                  <span className={m.status === 'FT' ? 'text-slate-400' : 'text-amber-400 font-bold'}>
                    {m.status}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm font-semibold text-white">
                  <span>{m.home}</span>
                  <span className="font-mono">{m.scoreH}</span>
                </div>
                <div className="flex items-center justify-between text-sm font-semibold text-white">
                  <span>{m.away}</span>
                  <span className="font-mono">{m.scoreA}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
