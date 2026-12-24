import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  Coins,
  CreditCard,
  Gem,
  Layers,
  Package,
  Play,
  Shield,
  Sparkles,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import {
  assignLineupSlot,
  getCardDisplayOvr,
  getCardRank,
  getOwnedUTCards,
  getSquadValueCoins,
  getTeamRatingFromCards,
  progressQuest,
  rankUpUTCard,
  rollPackCards,
  saveFC27State,
  setUTFormation,
  upgradeUTCard,
  UT_FORMATIONS,
  type FC27State,
  type UTFormationId,
} from '../game/fc27Store';
import {
  buildUltimateTeamClub,
  getBoostedPlayer,
  INITIAL_UT_CARDS,
  type UTCard,
  type WorldClub,
} from '../game/worldData';
import { PlayerCard } from './PlayerCard';

interface UltimateTeamHubProps {
  state: FC27State;
  onUpdate: (next: FC27State) => void;
  onPlayWithUT: (club: WorldClub) => void;
  onBack: () => void;
}

export function UltimateTeamHub({ state, onUpdate, onPlayWithUT, onBack }: UltimateTeamHubProps) {
  const [tab, setTab] = useState<'pitch' | 'roster' | 'packs' | 'market'>('pitch');
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [revealed, setRevealed] = useState<UTCard[] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const ownedCards = useMemo(() => getOwnedUTCards(state), [state]);
  const teamOvr = useMemo(
    () => getTeamRatingFromCards(ownedCards, state.lineupCardIds, state.cardRanks),
    [ownedCards, state.lineupCardIds, state.cardRanks],
  );
  const squadValue = useMemo(() => getSquadValueCoins(state, ownedCards), [state, ownedCards]);
  const utClub = useMemo(
    () => buildUltimateTeamClub(ownedCards, state.lineupCardIds, state.teamName),
    [ownedCards, state.lineupCardIds, state.teamName],
  );

  const formationDef = UT_FORMATIONS[state.formation] ?? UT_FORMATIONS['4-3-3-attack'];

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 2400);
  };

  const handleFormationChange = (nextForm: UTFormationId) => {
    const next = setUTFormation(state, nextForm);
    onUpdate(next);
    flashNotice(`Formation set to ${UT_FORMATIONS[nextForm].label}`);
  };

  const handleLevelUp = (card: UTCard) => {
    const next = upgradeUTCard(state, card.id);
    if (!next) {
      flashNotice(`Not enough Coins to train ${card.player.shortName}`);
      return;
    }
    onUpdate(next);
    flashNotice(`Trained ${card.player.shortName} to Lv.${card.level + 1}!`);
  };

  const handleRankUp = (card: UTCard) => {
    const res = rankUpUTCard(state, card.id);
    if (!res) {
      const curRank = getCardRank(state, card.id);
      const costCredits = 45 + curRank * 4;
      const costCoins = 500 + curRank * 40;
      flashNotice(
        curRank >= 30
          ? `${card.player.shortName} is already MAX Rank!`
          : `Need ${costCredits} Credits & ${costCoins.toLocaleString()} Coins`,
      );
      return;
    }
    onUpdate(res.next);
    flashNotice(`Ranked up ${card.player.shortName}! OVR boosted (+1)`);
  };

  const handleAssignSlot = (slotIdx: number, cardId: string) => {
    const next = assignLineupSlot(state, slotIdx, cardId);
    onUpdate(next);
    const chosen = ownedCards.find((c) => c.id === cardId);
    flashNotice(`Moved ${chosen?.player.shortName ?? 'Player'} to ${formationDef.slots[slotIdx].label}`);
  };

  const handleOpenPack = (
    type: 'starter' | 'gold' | 'credits' | 'icon',
    coinCost: number,
    creditCost: number,
    gemCost = 0,
  ) => {
    if (state.coins < coinCost || state.credits < creditCost || state.gems < gemCost) {
      flashNotice('Not enough Coins, Credits, or Gems — win matches or claim Quests!');
      return;
    }
    const pulled = rollPackCards(state, type);
    const ownedSet = new Set(state.ownedCardIds);
    for (const c of pulled) ownedSet.add(c.id);
    const next: FC27State = {
      ...state,
      coins: state.coins - coinCost,
      credits: state.credits - creditCost,
      gems: state.gems - gemCost,
      ownedCardIds: [...ownedSet],
      packsOpened: state.packsOpened + 1,
      quests: progressQuest(state.quests, 'q-pack', 1),
    };
    saveFC27State(next);
    onUpdate(next);
    setRevealed(pulled);
  };

  const handleBuyMarketCard = (card: UTCard, payWith: 'coins' | 'credits') => {
    if (state.ownedCardIds.includes(card.id)) return;
    const coinPrice = card.packCost ?? 2500;
    const creditPrice = Math.max(40, Math.round(coinPrice / 18));

    if (payWith === 'coins') {
      if (state.coins < coinPrice) {
        flashNotice(`Need ${coinPrice.toLocaleString()} Coins for ${card.player.shortName}`);
        return;
      }
      const next: FC27State = {
        ...state,
        coins: state.coins - coinPrice,
        ownedCardIds: [...state.ownedCardIds, card.id],
      };
      saveFC27State(next);
      onUpdate(next);
      flashNotice(`Signed ${card.player.name} with Coins!`);
    } else {
      if (state.credits < creditPrice) {
        flashNotice(`Need ${creditPrice} Credits for ${card.player.shortName}`);
        return;
      }
      const next: FC27State = {
        ...state,
        credits: state.credits - creditPrice,
        ownedCardIds: [...state.ownedCardIds, card.id],
      };
      saveFC27State(next);
      onUpdate(next);
      flashNotice(`Signed ${card.player.name} with Credits!`);
    }
  };

  const activeSlotCard =
    selectedSlot !== null
      ? ownedCards.find((c) => c.id === state.lineupCardIds[selectedSlot]) ?? null
      : null;

  return (
    <div
      className="fixed inset-0 z-30 overflow-y-auto bg-[#070d0b] px-3 sm:px-5 py-3 sm:py-5"
      style={{
        paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
      }}
    >
      <div className="mx-auto max-w-6xl">
        {/* FC-Style Top Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-emerald-500/20">
          {/* Left: Back + Crest + MY TEAM + Formation */}
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="flex h-8 w-8 items-center justify-center rounded-sm border border-white/15 bg-[#0f1714] text-slate-300 hover:text-white hover:border-emerald-400/50 transition-colors"
              title="Back to Menu"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-sm border border-amber-300/60 bg-gradient-to-br from-emerald-600 to-[#0c1c17] shadow">
                <Shield className="h-5 w-5 text-amber-300" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-display text-xl sm:text-2xl font-extrabold tracking-wide text-white leading-none">
                    {state.teamName}
                  </span>
                  <select
                    value={state.formation}
                    onChange={(e) => handleFormationChange(e.target.value as UTFormationId)}
                    className="rounded-[3px] border border-white/20 bg-[#101c18] px-2 py-0.5 text-[11px] font-mono text-emerald-200 focus:outline-none focus:border-amber-300"
                  >
                    {(Object.keys(UT_FORMATIONS) as UTFormationId[]).map((fid) => (
                      <option key={fid} value={fid}>
                        {UT_FORMATIONS[fid].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="text-[10px] font-mono text-emerald-300/80">
                  Value: {squadValue.toLocaleString()} Coins · {ownedCards.length} Cards
                </div>
              </div>
            </div>
          </div>

          {/* Right: Tokens (Coins, Credits, Gems) + OVR Shield + Play */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-sm border border-amber-400/45 bg-[#1b1609] px-2.5 py-1 text-xs font-mono font-bold text-amber-300">
              <Coins className="h-3.5 w-3.5" />
              <span>{state.coins.toLocaleString()}</span>
            </div>
            <div className="flex items-center gap-1 rounded-sm border border-cyan-400/45 bg-[#081b24] px-2.5 py-1 text-xs font-mono font-bold text-cyan-300">
              <CreditCard className="h-3.5 w-3.5" />
              <span>{state.credits.toLocaleString()}</span>
            </div>
            <div className="hidden sm:flex items-center gap-1 rounded-sm border border-fuchsia-400/40 bg-[#1c0f24] px-2.5 py-1 text-xs font-mono font-bold text-fuchsia-300">
              <Gem className="h-3.5 w-3.5" />
              <span>{state.gems}</span>
            </div>

            {/* FC-style Gold OVR Shield */}
            <div
              className="flex flex-col items-center justify-center px-3 py-1 bg-gradient-to-b from-[#23324f] to-[#0f172a] border-2 border-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.35)]"
              style={{ clipPath: 'polygon(12% 0%, 88% 0%, 100% 18%, 100% 78%, 50% 100%, 0% 78%, 0% 18%)' }}
            >
              <span className="text-[7px] font-mono font-bold tracking-widest text-amber-200 leading-none">
                OVR
              </span>
              <span className="font-display text-2xl font-extrabold text-white leading-none">
                {teamOvr}
              </span>
            </div>

            <button
              onClick={() => onPlayWithUT(utClub)}
              className="flex items-center gap-1.5 rounded-sm bg-emerald-500 px-3.5 py-2 text-xs font-bold text-[#04120c] hover:bg-emerald-400 transition-colors"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Play</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {([
              { id: 'pitch', label: 'My Squad Pitch', icon: Shield },
              { id: 'roster', label: 'All Cards & Train', icon: Layers },
              { id: 'packs', label: 'Pack Store', icon: Package },
              { id: 'market', label: 'Stars & ICONs Market', icon: Star },
            ] as const).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => {
                    setTab(t.id);
                    setSelectedSlot(null);
                  }}
                  className={`flex items-center gap-1.5 rounded-sm border px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                    tab === t.id
                      ? 'border-amber-300 bg-amber-400/18 text-amber-200'
                      : 'border-white/12 bg-[#0d1614] text-slate-300 hover:border-white/25'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
          {notice && (
            <div className="rounded-sm border border-emerald-400/45 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-200">
              {notice}
            </div>
          )}
        </div>

        {/* TAB 1: FC MOBILE-STYLE FULL PITCH SQUAD BUILDER */}
        {tab === 'pitch' && (
          <div className="mt-3 grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
            {/* Stadium Pitch Canvas */}
            <div className={`${selectedSlot !== null ? 'lg:col-span-8' : 'lg:col-span-12'} relative`}>
              <div
                className="relative w-full overflow-hidden rounded-md border border-emerald-400/35 shadow-[0_14px_38px_rgba(0,0,0,0.65)]"
                style={{
                  minHeight: 'clamp(340px, 68vh, 560px)',
                  background:
                    'radial-gradient(circle at 50% 42%, rgba(74,222,128,0.22) 0%, rgba(16,80,45,0.28) 46%, rgba(5,16,12,0.92) 100%), repeating-linear-gradient(180deg, #1d6437 0px, #1d6437 36px, #185730 36px, #185730 72px)',
                }}
              >
                {/* Stadium Side Stands Illusion */}
                <div className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-[#070f0c]/90 to-transparent" />
                <div className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#070f0c]/90 to-transparent" />

                {/* Painted Pitch Lines */}
                <svg
                  className="pointer-events-none absolute inset-0 h-full w-full opacity-35"
                  viewBox="0 0 1000 620"
                  preserveAspectRatio="none"
                >
                  <rect x="65" y="18" width="870" height="584" fill="none" stroke="#e2f7e8" strokeWidth="3" />
                  <line x1="65" y1="310" x2="935" y2="310" stroke="#e2f7e8" strokeWidth="2.5" />
                  <circle cx="500" cy="310" r="78" fill="none" stroke="#e2f7e8" strokeWidth="2.5" />
                  <circle cx="500" cy="310" r="5" fill="#e2f7e8" />
                  {/* Top penalty box */}
                  <rect x="295" y="18" width="410" height="106" fill="none" stroke="#e2f7e8" strokeWidth="2.5" />
                  {/* Bottom penalty box (GK) */}
                  <rect x="295" y="496" width="410" height="106" fill="none" stroke="#e2f7e8" strokeWidth="2.5" />
                  <rect x="395" y="556" width="210" height="46" fill="none" stroke="#e2f7e8" strokeWidth="2" />
                </svg>

                {/* Hint Label */}
                <div className="pointer-events-none absolute left-3 top-2.5 rounded-sm bg-black/55 px-2 py-0.5 text-[10px] font-mono text-emerald-100">
                  Tap any card to swap or upgrade
                </div>

                {/* 11 Interactive Formation Cards */}
                {formationDef.slots.map((slot) => {
                  const cardId = state.lineupCardIds[slot.index];
                  const card = ownedCards.find((c) => c.id === cardId);
                  if (!card) return null;
                  const ovr = getCardDisplayOvr(state, card);
                  const rank = getCardRank(state, card.id);
                  return (
                    <div
                      key={`${state.formation}-${slot.index}`}
                      className="absolute -translate-x-1/2 -translate-y-1/2"
                      style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                    >
                      <PlayerCard
                        card={card}
                        ovr={ovr}
                        positionLabel={slot.label}
                        rank={rank}
                        size="sm"
                        selected={selectedSlot === slot.index}
                        showSlotChip
                        onClick={() =>
                          setSelectedSlot((cur) => (cur === slot.index ? null : slot.index))
                        }
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right Slot Inspector / Swap / Rank-Up Drawer */}
            {selectedSlot !== null && activeSlotCard && (
              <div className="lg:col-span-4 rounded-md border border-amber-400/40 bg-[#0b1311] p-3.5 space-y-3 max-h-[560px] overflow-y-auto">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <div className="text-xs font-mono font-bold text-amber-300">
                    SLOT: {formationDef.slots[selectedSlot].label}
                  </div>
                  <button
                    onClick={() => setSelectedSlot(null)}
                    className="rounded-sm p-1 text-slate-400 hover:text-white hover:bg-white/10"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* Selected Player Preview + Upgrades */}
                <div className="flex items-start gap-3">
                  <PlayerCard
                    card={activeSlotCard}
                    ovr={getCardDisplayOvr(state, activeSlotCard)}
                    positionLabel={formationDef.slots[selectedSlot].label}
                    rank={getCardRank(state, activeSlotCard.id)}
                    size="md"
                  />
                  <div className="flex-1 min-w-0 space-y-2">
                    <div>
                      <div className="font-display text-xl font-extrabold text-white leading-tight truncate">
                        {activeSlotCard.player.name}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {activeSlotCard.clubLabel} · {activeSlotCard.nation}
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-1 text-[10px] font-mono text-emerald-100">
                      <span>PAC {getBoostedPlayer(activeSlotCard).attrs.pace}</span>
                      <span>SHO {getBoostedPlayer(activeSlotCard).attrs.shooting}</span>
                      <span>PAS {getBoostedPlayer(activeSlotCard).attrs.passing}</span>
                      <span>DRI {getBoostedPlayer(activeSlotCard).attrs.dribbling}</span>
                      <span>DEF {getBoostedPlayer(activeSlotCard).attrs.defending}</span>
                      <span>PHY {getBoostedPlayer(activeSlotCard).attrs.physical}</span>
                    </div>

                    <div className="flex flex-col gap-1.5 pt-1">
                      <button
                        disabled={
                          activeSlotCard.level >= 30 ||
                          state.coins < 450 + activeSlotCard.level * 220
                        }
                        onClick={() => handleLevelUp(activeSlotCard)}
                        className="flex items-center justify-center gap-1.5 rounded-sm bg-amber-400 py-1.5 text-[11px] font-bold text-[#181002] hover:bg-amber-300 disabled:opacity-35"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                        <span>
                          Train Lv.{activeSlotCard.level + 1} ·{' '}
                          {(450 + activeSlotCard.level * 220).toLocaleString()} Coins
                        </span>
                      </button>

                      <button
                        disabled={getCardRank(state, activeSlotCard.id) >= 30}
                        onClick={() => handleRankUp(activeSlotCard)}
                        className="flex items-center justify-center gap-1.5 rounded-sm border border-cyan-400/60 bg-cyan-500/15 py-1.5 text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-35"
                      >
                        <Trophy className="h-3.5 w-3.5" />
                        <span>
                          Rank Up +5 · {45 + getCardRank(state, activeSlotCard.id) * 4} Cr
                        </span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Bench & Swap Options */}
                <div className="pt-2 border-t border-white/10">
                  <div className="text-[11px] font-mono text-slate-400 mb-2">
                    SWAP WITH OWNED CARD
                  </div>
                  <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                    {[...ownedCards]
                      .filter((c) => c.id !== activeSlotCard.id)
                      .sort((a, b) => getCardDisplayOvr(state, b) - getCardDisplayOvr(state, a))
                      .map((candidate) => {
                        const inLineup = state.lineupCardIds.includes(candidate.id);
                        return (
                          <button
                            key={candidate.id}
                            onClick={() => handleAssignSlot(selectedSlot, candidate.id)}
                            className="flex w-full items-center justify-between rounded-sm border border-white/10 bg-[#121e1a] px-2.5 py-2 text-left hover:border-emerald-400/60 transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-xs font-bold text-amber-300">
                                  {getCardDisplayOvr(state, candidate)}
                                </span>
                                <span className="text-xs font-semibold text-white truncate">
                                  {candidate.player.name}
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {candidate.player.position} · Rank {getCardRank(state, candidate.id)} ·{' '}
                                {candidate.clubLabel}
                              </div>
                            </div>
                            <span
                              className={`shrink-0 rounded-[2px] px-2 py-0.5 text-[10px] font-semibold ${
                                inLineup
                                  ? 'bg-amber-400/20 text-amber-200'
                                  : 'bg-emerald-500/20 text-emerald-200'
                              }`}
                            >
                              {inLineup ? 'Swap XI' : 'Sub In'}
                            </span>
                          </button>
                        );
                      })}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: ALL CARDS & UPGRADE GRID */}
        {tab === 'roster' && (
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {[...ownedCards]
              .sort((a, b) => getCardDisplayOvr(state, b) - getCardDisplayOvr(state, a))
              .map((card) => {
                const inXI = state.lineupCardIds.includes(card.id);
                const ovr = getCardDisplayOvr(state, card);
                const rank = getCardRank(state, card.id);
                const lvlCost = 450 + card.level * 220;
                const creditCost = 45 + rank * 4;
                return (
                  <div
                    key={card.id}
                    className="flex flex-col items-center gap-2.5 rounded-md border border-white/10 bg-[#0d1614] p-3"
                  >
                    <PlayerCard
                      card={card}
                      ovr={ovr}
                      positionLabel={card.player.position}
                      rank={rank}
                      size="md"
                    />
                    <div className="w-full space-y-1.5">
                      <div className="text-center text-[10px] font-mono text-slate-300">
                        {inXI ? 'IN STARTING XI' : 'BENCH'} · LV {card.level}
                      </div>
                      <button
                        disabled={card.level >= 30 || state.coins < lvlCost}
                        onClick={() => handleLevelUp(card)}
                        className="w-full flex items-center justify-center gap-1 rounded-sm bg-amber-400/90 py-1 text-[10px] font-bold text-[#181002] hover:bg-amber-300 disabled:opacity-35"
                      >
                        <Coins className="h-3 w-3" />
                        <span>Train · {lvlCost}</span>
                      </button>
                      <button
                        disabled={rank >= 30}
                        onClick={() => handleRankUp(card)}
                        className="w-full flex items-center justify-center gap-1 rounded-sm border border-cyan-400/50 bg-cyan-500/12 py-1 text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-35"
                      >
                        <CreditCard className="h-3 w-3" />
                        <span>Rank +5 · {creditCost} Cr</span>
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        )}

        {/* TAB 3: PACK STORE (COINS, CREDITS & GEMS) */}
        {tab === 'packs' && (
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-md border border-cyan-400/40 bg-[#0c1a22] p-5 flex flex-col justify-between">
              <div>
                <span className="rounded-[2px] bg-cyan-400 px-2 py-0.5 text-[10px] font-bold text-[#041214]">
                  ISL &amp; CLUBS
                </span>
                <h3 className="mt-3 font-display text-2xl font-extrabold text-white">Starter Pro Pack</h3>
                <p className="mt-1.5 text-xs text-slate-300">
                  2 guaranteed players featuring Mumbai City FC stars, ISL legends, and top league talent.
                </p>
              </div>
              <button
                onClick={() => handleOpenPack('starter', 1200, 0, 0)}
                className="mt-5 flex items-center justify-center gap-1.5 rounded-sm bg-cyan-400 py-2 text-xs font-bold text-[#041214] hover:bg-cyan-300"
              >
                <Coins className="h-4 w-4" />
                <span>1,200 Coins</span>
              </button>
            </div>

            <div className="rounded-md border border-emerald-400/45 bg-[#0b1f18] p-5 flex flex-col justify-between">
              <div>
                <span className="rounded-[2px] bg-emerald-400 px-2 py-0.5 text-[10px] font-bold text-[#03150e]">
                  SUPERSTARS
                </span>
                <h3 className="mt-3 font-display text-2xl font-extrabold text-white">2027 Elite Pack</h3>
                <p className="mt-1.5 text-xs text-slate-300">
                  2 elite Gold / TOTW cards with high odds for Mbappé, Bellingham, Pedri, Salah &amp; Haaland.
                </p>
              </div>
              <button
                onClick={() => handleOpenPack('gold', 2600, 0, 0)}
                className="mt-5 flex items-center justify-center gap-1.5 rounded-sm bg-emerald-400 py-2 text-xs font-bold text-[#03150e] hover:bg-emerald-300"
              >
                <Coins className="h-4 w-4" />
                <span>2,600 Coins</span>
              </button>
            </div>

            <div className="rounded-md border border-sky-400/55 bg-[#0a1b2b] p-5 flex flex-col justify-between">
              <div>
                <span className="rounded-[2px] bg-sky-400 px-2 py-0.5 text-[10px] font-bold text-[#041016]">
                  CREDITS EXCLUSIVE
                </span>
                <h3 className="mt-3 font-display text-2xl font-extrabold text-sky-200">
                  Champions 3-Card Pack
                </h3>
                <p className="mt-1.5 text-xs text-slate-300">
                  3 high-rated Gold, Star, or ICON players pulled straight into your squad using Game Credits.
                </p>
              </div>
              <button
                onClick={() => handleOpenPack('credits', 0, 140, 0)}
                className="mt-5 flex items-center justify-center gap-1.5 rounded-sm bg-sky-400 py-2 text-xs font-bold text-[#041016] hover:bg-sky-300"
              >
                <CreditCard className="h-4 w-4" />
                <span>140 Credits</span>
              </button>
            </div>

            <div className="rounded-md border border-amber-300/60 bg-[#211b0d] p-5 flex flex-col justify-between">
              <div>
                <span className="rounded-[2px] bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-[#181002]">
                  GUARANTEED ICON
                </span>
                <h3 className="mt-3 font-display text-2xl font-extrabold text-amber-300">
                  Legends ICON Pack
                </h3>
                <p className="mt-1.5 text-xs text-amber-100/80">
                  1 guaranteed ICON (Beckham, Ronaldinho, Zidane, Zlatan, Maldini, Carlos, Casillas) + 1 Star.
                </p>
              </div>
              <div className="mt-5 flex flex-col gap-1.5">
                <button
                  onClick={() => handleOpenPack('icon', 0, 220, 0)}
                  className="flex items-center justify-center gap-1.5 rounded-sm bg-amber-400 py-2 text-xs font-bold text-[#181002] hover:bg-amber-300"
                >
                  <CreditCard className="h-4 w-4" />
                  <span>220 Credits</span>
                </button>
                <button
                  onClick={() => handleOpenPack('icon', 0, 0, 120)}
                  className="flex items-center justify-center gap-1.5 rounded-sm border border-fuchsia-300/50 bg-fuchsia-500/15 py-1.5 text-[11px] font-semibold text-fuchsia-200 hover:bg-fuchsia-500/25"
                >
                  <Gem className="h-3.5 w-3.5" />
                  <span>120 Gems</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: MARKET (COINS OR CREDITS) */}
        {tab === 'market' && (
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {INITIAL_UT_CARDS.map((card) => {
              const owned = state.ownedCardIds.includes(card.id);
              const coinPrice = card.packCost ?? 2500;
              const creditPrice = Math.max(40, Math.round(coinPrice / 18));
              return (
                <div
                  key={card.id}
                  className="flex flex-col items-center gap-2.5 rounded-md border border-white/10 bg-[#0d1614] p-3"
                >
                  <PlayerCard
                    card={card}
                    ovr={card.player.overall + 1}
                    positionLabel={card.player.position}
                    rank={5}
                    size="md"
                  />
                  {owned ? (
                    <div className="w-full rounded-sm border border-emerald-500/35 bg-emerald-500/15 py-1.5 text-center text-[11px] font-semibold text-emerald-300">
                      Owned
                    </div>
                  ) : (
                    <div className="w-full space-y-1.5">
                      <button
                        disabled={state.coins < coinPrice}
                        onClick={() => handleBuyMarketCard(card, 'coins')}
                        className="w-full flex items-center justify-center gap-1 rounded-sm bg-amber-400 py-1 text-[10px] font-bold text-[#181002] hover:bg-amber-300 disabled:opacity-35"
                      >
                        <Coins className="h-3 w-3" />
                        <span>{coinPrice.toLocaleString()}</span>
                      </button>
                      <button
                        disabled={state.credits < creditPrice}
                        onClick={() => handleBuyMarketCard(card, 'credits')}
                        className="w-full flex items-center justify-center gap-1 rounded-sm border border-cyan-400/50 bg-cyan-500/15 py-1 text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-35"
                      >
                        <CreditCard className="h-3 w-3" />
                        <span>{creditPrice} Cr</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Pack Reveal Modal */}
        {revealed && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4">
            <div className="w-full max-w-2xl rounded-md border border-amber-400/60 bg-[#0b1311] p-6 text-center shadow-2xl">
              <div className="flex items-center justify-center gap-2 text-xs font-mono text-amber-400 tracking-wider">
                <Sparkles className="h-4 w-4" />
                <span>PACK OPENED</span>
                <Sparkles className="h-4 w-4" />
              </div>
              <h2 className="mt-1 font-display text-3xl sm:text-4xl font-extrabold text-white">
                New Signings!
              </h2>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-5">
                {revealed.map((card) => (
                  <PlayerCard
                    key={card.id}
                    card={card}
                    ovr={getCardDisplayOvr(state, card)}
                    positionLabel={card.player.position}
                    rank={getCardRank(state, card.id)}
                    size="lg"
                  />
                ))}
              </div>
              <button
                onClick={() => setRevealed(null)}
                className="mt-6 rounded-sm bg-emerald-500 px-8 py-2.5 text-sm font-bold text-[#04120c] hover:bg-emerald-400"
              >
                Add to Squad
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
