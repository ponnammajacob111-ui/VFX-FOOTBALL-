import { useEffect, useState } from 'react';
import { Check, Coins, Copy, CreditCard, Gem, Gift, Sparkles, X } from 'lucide-react';
import {
  canRedeemPromoToday,
  getCardDisplayOvr,
  getCardRank,
  redeemPromoCode,
  type FC27State,
  type PromoRedeemResult,
} from '../game/fc27Store';
import { PlayerCard } from './PlayerCard';

interface SurpriseCodePopupProps {
  drop: { code: string; label: string };
  state: FC27State;
  onUpdate: (next: FC27State) => void;
  onClose: () => void;
}

export function SurpriseCodePopup({ drop, state, onUpdate, onClose }: SurpriseCodePopupProps) {
  const [copied, setCopied] = useState(false);
  const [result, setResult] = useState<PromoRedeemResult | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(drop.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleClaim = () => {
    const res = redeemPromoCode(state, drop.code);
    setResult(res);
    if (res.ok && res.next) {
      onUpdate(res.next);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Surprise Promo Code Drop"
        className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-md border border-amber-400/70 bg-gradient-to-b from-[#171206] via-[#0c1411] to-[#080f0d] shadow-2xl"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-amber-400/25 px-5 py-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-amber-300" />
            <span className="font-display text-2xl font-extrabold tracking-wide text-amber-300 leading-none">
              SURPRISE CODE DROP!
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-sm border border-white/15 bg-white/5 p-1.5 text-slate-300 hover:bg-white/12 hover:text-white"
            aria-label="Close surprise code popup"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {!result?.ok ? (
            <>
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-amber-400/50 bg-amber-500/15">
                  <Gift className="h-6 w-6 text-amber-300" />
                </div>
                <div>
                  <div className="text-sm font-bold text-white">You unlocked a mystery drop!</div>
                  <div className="mt-0.5 text-xs text-slate-300">
                    Reward: <span className="font-semibold text-amber-200">{drop.label}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-sm border border-amber-400/45 bg-[#09110e] px-3.5 py-2.5">
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                    Surprise Code
                  </div>
                  <div className="font-mono text-2xl font-extrabold tracking-[0.18em] text-amber-300">
                    {drop.code}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="flex items-center gap-1 rounded-sm border border-white/20 bg-white/8 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-white/15"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              {!canRedeemPromoToday(state) && (
                <div className="rounded-sm border border-amber-400/40 bg-amber-500/12 px-3 py-2 text-xs text-amber-200">
                  You already redeemed a promo code today (limit: 1/day). Copy this code and claim it tomorrow!
                </div>
              )}

              {result && !result.ok && (
                <div className="rounded-sm border border-rose-400/45 bg-rose-500/12 px-3 py-2 text-xs text-rose-200">
                  {result.message}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={!canRedeemPromoToday(state)}
                  onClick={handleClaim}
                  className="rounded-sm bg-amber-400 py-2.5 text-xs font-extrabold text-[#181002] hover:bg-amber-300 disabled:opacity-45 transition-colors"
                >
                  {canRedeemPromoToday(state) ? 'Claim Now' : 'Claim Tomorrow'}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-sm border border-white/15 bg-[#152026] py-2.5 text-xs font-semibold text-slate-200 hover:bg-[#1e2d36] transition-colors"
                >
                  Save for Later
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-3 text-center">
              <div className="text-sm font-bold text-emerald-300">{result.message}</div>
              <div className="flex flex-wrap items-center justify-center gap-3 font-mono text-xs">
                <span className="flex items-center gap-1 text-amber-300 font-bold">
                  <Coins className="h-3.5 w-3.5" />+{(result.coinsAdded ?? 0).toLocaleString()}
                </span>
                <span className="flex items-center gap-1 text-cyan-300 font-bold">
                  <CreditCard className="h-3.5 w-3.5" />+{(result.creditsAdded ?? 0).toLocaleString()} Cr
                </span>
                <span className="flex items-center gap-1 text-fuchsia-300 font-bold">
                  <Gem className="h-3.5 w-3.5" />+{result.gemsAdded ?? 0}
                </span>
              </div>

              {result.unlockedCards && result.unlockedCards.length > 0 && (
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  {result.unlockedCards.map((card) => (
                    <PlayerCard
                      key={card.id}
                      card={card}
                      ovr={result.next ? getCardDisplayOvr(result.next, card) : card.player.overall}
                      positionLabel={card.player.position}
                      rank={result.next ? getCardRank(result.next, card.id) : 20}
                      size="sm"
                    />
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={onClose}
                className="mt-2 w-full rounded-sm bg-emerald-500 py-2.5 text-xs font-extrabold text-[#04120c] hover:bg-emerald-400 transition-colors"
              >
                Awesome! Close
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
