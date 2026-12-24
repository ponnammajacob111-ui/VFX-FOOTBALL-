import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Coins, CreditCard, Gem, Gift, MapPin, Play, Snowflake, Sparkles, Trophy, X } from 'lucide-react';
import {
  CHRISTMAS_EVENT_INFO,
  CHRISTMAS_EVENT_MILESTONES,
  CHRISTMAS_EVENT_STAGES,
  getEventCountdownLabel,
  LEGENDS_EVENT_INFO,
  LEGENDS_EVENT_MILESTONES,
  LEGENDS_EVENT_STAGES,
  type EventMilestoneDef,
  type EventStageDef,
} from '../game/events';
import { getStadiumById } from '../game/stadiums';
import type { FC27State } from '../game/fc27Store';

interface LegendsEventModalProps {
  fc27: FC27State;
  initialTab?: 'christmas' | 'legends';
  onPlayStage: (stage: EventStageDef) => void;
  onClaimMilestone: (milestone: EventMilestoneDef) => void;
  onClose: () => void;
}

export function LegendsEventModal({
  fc27,
  initialTab = 'christmas',
  onPlayStage,
  onClaimMilestone,
  onClose,
}: LegendsEventModalProps) {
  const [tab, setTab] = useState<'christmas' | 'legends'>(initialTab);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const isXmas = tab === 'christmas';
  const info = isXmas ? CHRISTMAS_EVENT_INFO : LEGENDS_EVENT_INFO;
  const stages = isXmas ? CHRISTMAS_EVENT_STAGES : LEGENDS_EVENT_STAGES;
  const milestones = isXmas ? CHRISTMAS_EVENT_MILESTONES : LEGENDS_EVENT_MILESTONES;

  const allWins = fc27.eventWins ?? [];
  const claimed = fc27.eventClaimed ?? [];
  const tabWins = stages.filter((s) => allWins.includes(s.id)).length;
  const xmasWins = CHRISTMAS_EVENT_STAGES.filter((s) => allWins.includes(s.id)).length;
  const legendsWins = LEGENDS_EVENT_STAGES.filter((s) => allWins.includes(s.id)).length;
  const countdown = getEventCountdownLabel(info.endsAtIso);

  const bonusLabel = (cardId?: string) => {
    if (!cardId) return null;
    if (cardId === 'ut-icon-zidane') return '+ ICON Zidane';
    if (cardId === 'ut-icon-ronaldinho') return '+ ICON Ronaldinho';
    return '+ ICON Pelé';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/84 p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={info.title}
        className={`flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-md border shadow-2xl ${
          isXmas
            ? 'border-rose-400/60 bg-[#0d1016]'
            : 'border-amber-400/55 bg-[#0a1114]'
        }`}
      >
        {/* Header */}
        <div
          className={`flex shrink-0 items-center justify-between border-b px-5 py-3.5 sm:px-6 ${
            isXmas
              ? 'border-rose-400/30 bg-gradient-to-r from-[#2c0d14] via-[#0e261f] to-[#0e1b2c]'
              : 'border-amber-400/25 bg-gradient-to-r from-[#1f1606] via-[#0e1915] to-[#0a1216]'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border ${
                isXmas
                  ? 'border-sky-300/65 bg-gradient-to-br from-rose-600/40 to-emerald-600/40'
                  : 'border-amber-400/60 bg-amber-500/15'
              }`}
            >
              {isXmas ? <Snowflake className="h-5 w-5 text-sky-200" /> : <Trophy className="h-5 w-5 text-amber-300" />}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display text-2xl font-extrabold text-white leading-none">
                  {info.title}
                </h2>
                <span
                  className={`flex items-center gap-1 rounded-sm border px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                    isXmas
                      ? 'border-sky-300/45 bg-sky-500/15 text-sky-100'
                      : 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                  }`}
                >
                  <Clock className="h-3 w-3" />
                  {countdown}
                </span>
              </div>
              <p className="text-[11px] text-slate-200 mt-0.5 truncate">
                {info.tagline}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 rounded-sm border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/12 hover:text-white shrink-0"
          >
            <X className="h-4 w-4" />
            <span>Close</span>
          </button>
        </div>

        {/* Event Switcher Tabs */}
        <div className="flex shrink-0 items-center gap-2 border-b border-white/10 bg-[#090d12] px-5 py-2 sm:px-6">
          <button
            type="button"
            onClick={() => setTab('christmas')}
            className={`flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-bold transition-all ${
              isXmas
                ? 'bg-gradient-to-r from-rose-500 via-red-500 to-emerald-600 text-white shadow'
                : 'border border-white/12 bg-white/5 text-slate-300 hover:text-white'
            }`}
          >
            <Gift className="h-3.5 w-3.5" />
            <span>Christmas Era 2026</span>
            <span className="rounded-sm bg-black/30 px-1 font-mono text-[9px]">{xmasWins}/5</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('legends')}
            className={`flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-bold transition-all ${
              !isXmas
                ? 'bg-amber-400 text-[#181002] shadow'
                : 'border border-white/12 bg-white/5 text-slate-300 hover:text-white'
            }`}
          >
            <Trophy className="h-3.5 w-3.5" />
            <span>Legends Cup 2027</span>
            <span className="rounded-sm bg-black/25 px-1 font-mono text-[9px]">{legendsWins}/5</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6 space-y-5">
          {/* Milestone Rewards Strip */}
          <div
            className={`rounded-sm border p-3.5 space-y-2.5 ${
              isXmas ? 'border-sky-300/25 bg-[#0f1722]' : 'border-white/12 bg-[#0d161b]'
            }`}
          >
            <div className="flex items-center justify-between text-xs">
              <span className={`flex items-center gap-1.5 font-semibold ${isXmas ? 'text-sky-200' : 'text-amber-200'}`}>
                <Sparkles className={`h-4 w-4 ${isXmas ? 'text-rose-300' : 'text-amber-300'}`} />
                {isXmas ? 'Holiday Gift Track' : 'Event Milestone Track'}
              </span>
              <span className="font-mono text-[11px] text-emerald-300 font-bold">
                {tabWins} / {stages.length} Stages Won
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {milestones.map((m) => {
                const isClaimed = claimed.includes(m.id);
                const ready = !isClaimed && tabWins >= m.winsRequired;
                return (
                  <div
                    key={m.id}
                    className={`rounded-sm border p-2.5 space-y-1.5 ${
                      isClaimed
                        ? 'border-emerald-500/35 bg-emerald-500/10'
                        : ready
                          ? isXmas
                            ? 'border-rose-400 bg-rose-500/15'
                            : 'border-amber-400 bg-amber-500/15'
                          : 'border-white/10 bg-[#091014]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-white">{m.label}</span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {m.winsRequired} {m.winsRequired === 1 ? 'Win' : 'Wins'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
                      <span className="text-amber-300">+{m.coins.toLocaleString()}</span>
                      <span className="text-cyan-300">+{m.credits} Cr</span>
                      <span className="text-fuchsia-300">+{m.gems} Gems</span>
                      {m.cardId && <span className="text-emerald-300 font-bold">{bonusLabel(m.cardId)}</span>}
                    </div>
                    <button
                      type="button"
                      disabled={!ready}
                      onClick={() => onClaimMilestone(m)}
                      className={`w-full rounded-sm py-1 text-[10px] font-bold transition-colors ${
                        isClaimed
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : ready
                            ? isXmas
                              ? 'bg-gradient-to-r from-rose-500 to-amber-400 text-[#160709] hover:brightness-110'
                              : 'bg-amber-400 text-[#181002] hover:bg-amber-300'
                            : 'bg-white/5 text-slate-500'
                      }`}
                    >
                      {isClaimed ? 'Claimed' : ready ? 'Claim Gift' : `Win ${m.winsRequired} Stage${m.winsRequired > 1 ? 's' : ''}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 5 Event Stages */}
          <div className="space-y-2.5">
            {stages.map((stage) => {
              const won = allWins.includes(stage.id);
              const stadium = getStadiumById(stage.stadiumId);
              return (
                <div
                  key={stage.id}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-sm border p-3.5 transition-colors ${
                    won
                      ? 'border-emerald-500/35 bg-[#0b1814]'
                      : isXmas
                        ? 'border-sky-300/20 bg-[#111824] hover:border-rose-400/55'
                        : 'border-white/12 bg-[#0e151c] hover:border-amber-400/45'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`rounded-sm border px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                          isXmas
                            ? 'border-rose-400/50 bg-rose-500/20 text-rose-200'
                            : 'border-amber-400/40 bg-amber-400/20 text-amber-300'
                        }`}
                      >
                        STAGE {stage.stageNumber}
                      </span>
                      <span className="font-display text-lg font-bold text-white leading-none">
                        {stage.title}
                      </span>
                      {won && (
                        <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-300">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Cleared
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-300">{stage.subtitle}</p>
                    <div className="flex flex-wrap items-center gap-2.5 text-[10px] font-mono text-slate-400">
                      <span className="flex items-center gap-1 text-slate-200">
                        <MapPin className="h-3 w-3 text-emerald-400" />
                        {stadium.name}
                      </span>
                      <span>·</span>
                      <span className={`uppercase ${stage.weather === 'snow' ? 'text-sky-200 font-bold' : ''}`}>
                        {stage.weather}
                      </span>
                      <span>·</span>
                      <span className="uppercase">{stage.difficulty}</span>
                      <span>·</span>
                      <span>{Math.round(stage.durationSeconds / 60)} MIN</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 pt-0.5 font-mono text-[11px] font-bold">
                      <span className="flex items-center gap-1 text-amber-300">
                        <Coins className="h-3 w-3" />+{stage.rewardCoins.toLocaleString()}
                      </span>
                      <span className="flex items-center gap-1 text-cyan-300">
                        <CreditCard className="h-3 w-3" />+{stage.rewardCredits} Cr
                      </span>
                      <span className="flex items-center gap-1 text-fuchsia-300">
                        <Gem className="h-3 w-3" />+{stage.rewardGems}
                      </span>
                      {stage.bonusCardId && (
                        <span className="text-emerald-300">{bonusLabel(stage.bonusCardId)}</span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onPlayStage(stage)}
                    className={`flex shrink-0 items-center justify-center gap-1.5 rounded-sm px-4 py-2 text-xs font-extrabold transition-all ${
                      won
                        ? 'border border-emerald-400/45 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                        : isXmas
                          ? 'bg-gradient-to-r from-rose-500 to-emerald-500 text-white hover:brightness-110'
                          : 'bg-emerald-500 text-[#04120c] hover:bg-emerald-400'
                    }`}
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>{won ? 'Replay' : 'Play Stage'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="shrink-0 border-t border-white/10 bg-[#091014] px-5 py-3 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-sm border border-white/15 bg-[#152026] py-2 text-xs font-bold text-slate-100 hover:bg-[#1e2d36] transition-colors"
          >
            Close Event
          </button>
        </div>
      </div>
    </div>
  );
}
