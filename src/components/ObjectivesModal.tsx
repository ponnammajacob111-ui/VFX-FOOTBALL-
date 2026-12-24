import { useState } from 'react';
import {
  Award,
  Calendar,
  CheckCircle2,
  Coins,
  CreditCard,
  Flame,
  Gem,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import {
  claimAllReadyQuests,
  claimQuestById,
  getClaimableQuestCount,
  type FC27State,
  type QuestCategory,
} from '../game/fc27Store';

interface ObjectivesModalProps {
  state: FC27State;
  onUpdate: (next: FC27State) => void;
  onClose: () => void;
}

const CAT_META: Record<QuestCategory, { label: string; reset: string; icon: typeof Flame; badge: string }> = {
  daily: { label: 'Daily', reset: 'Resets daily at 00:00 UTC', icon: Flame, badge: 'bg-amber-500/20 text-amber-300 border-amber-400/40' },
  weekly: { label: 'Weekly', reset: 'Resets Monday 00:00 UTC', icon: Calendar, badge: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/40' },
  monthly: { label: 'Monthly', reset: 'Resets 1st of month UTC', icon: Trophy, badge: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-400/40' },
  achievement: { label: 'Career', reset: 'Lifetime milestones', icon: Award, badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40' },
};

export function ObjectivesModal({ state, onUpdate, onClose }: ObjectivesModalProps) {
  const [cat, setCat] = useState<QuestCategory>('daily');
  const [toast, setToast] = useState<string | null>(null);

  const claimableTotal = getClaimableQuestCount(state);
  const filtered = state.quests.filter((q) => q.category === cat);

  const handleClaim = (questId: string) => {
    const next = claimQuestById(state, questId);
    if (next) {
      onUpdate(next);
      setToast('Reward claimed!');
      window.setTimeout(() => setToast(null), 1600);
    }
  };

  const handleClaimAll = () => {
    const res = claimAllReadyQuests(state);
    if (res.count > 0) {
      onUpdate(res.next);
      setToast(`Claimed ${res.count} rewards (+${res.coins.toLocaleString()} coins, +${res.credits} Cr, +${res.gems} gems)!`);
      window.setTimeout(() => setToast(null), 2600);
    }
  };

  const meta = CAT_META[cat];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 sm:p-5">
      <div className="flex max-h-[88dvh] w-full max-w-3xl flex-col overflow-hidden rounded-md border border-amber-400/45 bg-[#0b1214] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0f181b] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Trophy className="h-5 w-5 text-amber-300" />
            <div>
              <h2 className="font-display text-2xl font-extrabold text-white leading-none">
                Objectives &amp; Rewards
              </h2>
              <div className="text-[10px] font-mono text-slate-400 mt-0.5">{meta.reset}</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {claimableTotal > 0 && (
              <button
                onClick={handleClaimAll}
                className="flex items-center gap-1.5 rounded-sm bg-amber-400 px-3.5 py-1.5 text-xs font-bold text-[#181002] hover:bg-amber-300"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Claim All ({claimableTotal})</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="rounded-sm p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              aria-label="Close objectives modal"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-white/10 bg-[#0d1518] px-4 py-2.5">
          {(['daily', 'weekly', 'monthly', 'achievement'] as QuestCategory[]).map((id) => {
            const m = CAT_META[id];
            const Icon = m.icon;
            const readyCount = state.quests.filter((q) => q.category === id && !q.claimed && q.progress >= q.target).length;
            return (
              <button
                key={id}
                onClick={() => setCat(id)}
                className={`relative flex items-center gap-1.5 rounded-sm border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  cat === id
                    ? 'border-emerald-400 bg-emerald-500/18 text-white'
                    : 'border-white/10 bg-[#121c22] text-slate-300 hover:border-white/25'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{m.label}</span>
                {readyCount > 0 && (
                  <span className="ml-1 rounded-sm bg-amber-400 px-1.5 py-0 font-mono text-[10px] font-extrabold text-[#181002]">
                    {readyCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {toast && (
          <div className="mx-4 mt-3 rounded-sm border border-emerald-400/50 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200">
            {toast}
          </div>
        )}

        {/* Quests Grid */}
        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((q) => {
            const ready = q.progress >= q.target && !q.claimed;
            const pct = Math.round((Math.min(q.progress, q.target) / q.target) * 100);
            return (
              <div
                key={q.id}
                className={`rounded-sm border p-3.5 flex items-center justify-between gap-3 ${
                  ready
                    ? 'border-amber-400/80 bg-[#1d1609]'
                    : q.claimed
                      ? 'border-emerald-500/25 bg-[#0c1614] opacity-75'
                      : 'border-white/12 bg-[#10181d]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className={`rounded-[2px] border px-1.5 py-[1px] font-mono text-[9px] uppercase font-bold ${meta.badge}`}>
                      {meta.label}
                    </span>
                    <span className="text-xs font-semibold text-white truncate">{q.title}</span>
                  </div>

                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className={`h-full transition-all ${q.claimed ? 'bg-emerald-500' : ready ? 'bg-amber-400' : 'bg-cyan-400'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-2.5 text-[10px] font-mono text-slate-300">
                    <span className="font-bold text-white">{q.progress}/{q.target}</span>
                    <span className="flex items-center gap-0.5 text-amber-300">
                      <Coins className="h-3 w-3" />+{q.rewardCoins.toLocaleString()}
                    </span>
                    <span className="flex items-center gap-0.5 text-cyan-300">
                      <CreditCard className="h-3 w-3" />+{q.rewardCredits ?? 40}
                    </span>
                    <span className="flex items-center gap-0.5 text-fuchsia-300">
                      <Gem className="h-3 w-3" />+{q.rewardGems}
                    </span>
                  </div>
                </div>

                <button
                  disabled={!ready}
                  onClick={() => handleClaim(q.id)}
                  className={`shrink-0 rounded-sm px-3 py-2 text-xs font-bold transition-colors ${
                    q.claimed
                      ? 'border border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                      : ready
                        ? 'bg-amber-400 text-[#181002] hover:bg-amber-300'
                        : 'bg-[#1a242b] text-slate-500'
                  }`}
                >
                  {q.claimed ? (
                    <span className="flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" />Done</span>
                  ) : ready ? (
                    'Claim'
                  ) : (
                    `${pct}%`
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
