import { useEffect, useState } from 'react';
import { Coins, CreditCard, Crown, Gem, Gift, KeyRound, Sparkles, X } from 'lucide-react';
import {
  canRedeemPromoToday,
  getCardDisplayOvr,
  getCardRank,
  redeemPromoCode,
  type FC27State,
  type PromoRedeemResult,
} from '../game/fc27Store';
import { PlayerCard } from './PlayerCard';
import { apiUrl } from '../utils/apiBase';

interface PromoCodeModalProps {
  state: FC27State;
  adminNeedsSetup?: boolean;
  onUpdate: (next: FC27State) => void;
  onAdminActivated?: (token: string) => void;
  onAdminSetupNeeded?: () => void;
  onClose: () => void;
}

export function PromoCodeModal({
  state,
  adminNeedsSetup = false,
  onUpdate,
  onAdminActivated,
  onAdminSetupNeeded,
  onClose,
}: PromoCodeModalProps) {
  const [input, setInput] = useState('');
  const [result, setResult] = useState<(PromoRedeemResult & { isAdmin?: boolean }) | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const redeem = async (rawCode: string) => {
    const trimmed = rawCode.trim().toUpperCase();
    if (!trimmed || checking) return;
    setChecking(true);
    setResult(null);

    try {
      // First check if this is a regular promo code when daily limit allows
      if (canRedeemPromoToday(state)) {
        const localRes = redeemPromoCode(state, trimmed);
        if (localRes.ok && localRes.next) {
          setResult(localRes);
          onUpdate(localRes.next);
          setInput('');
          return;
        }
      }

      // Otherwise verify strictly server-side as an admin promo code (bypasses daily 1/day limit)
      const res = await fetch(apiUrl('/api/promo/admin-redeem'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: trimmed }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        token?: string;
        needsSetup?: boolean;
        message?: string;
      };

      if (res.ok && data.ok && data.token) {
        setResult({
          ok: true,
          isAdmin: true,
          message: data.message || 'ADMIN COMMAND MODE ACTIVATED!',
        });
        setInput('');
        onAdminActivated?.(data.token);
        return;
      }

      if (data.needsSetup) {
        setResult({
          ok: false,
          message: canRedeemPromoToday(state)
            ? 'Invalid promo code.'
            : 'Daily regular promo limit reached (1/day). Try again tomorrow.',
        });
        return;
      }

      if (!canRedeemPromoToday(state)) {
        setResult({
          ok: false,
          message:
            res.status === 429
              ? data.message || 'Too many attempts. Please wait a few minutes.'
              : 'Daily regular promo limit reached (1/day) or invalid admin code.',
        });
        return;
      }

      setResult({
        ok: false,
        message:
          res.status === 429
            ? data.message || 'Too many attempts. Please wait a few minutes.'
            : 'Invalid promo code.',
      });
    } catch {
      setResult({
        ok: false,
        message: canRedeemPromoToday(state)
          ? 'Could not verify code right now. Please try again.'
          : 'Daily limit reached and server verification unavailable.',
      });
    } finally {
      setChecking(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void redeem(input);
  };

  const dailyOpen = canRedeemPromoToday(state);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Redeem Promo Codes"
        className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-md border border-amber-400/50 bg-[#0b1311] shadow-2xl"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-[#0b1311] px-5 py-3.5 sm:px-6">
          <div className="flex items-center gap-2">
            <Gift className="h-5 w-5 text-amber-300" />
            <h2 className="font-display text-2xl font-extrabold text-white leading-none">
              Redeem Promo Code
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 rounded-sm border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-white/30 hover:bg-white/12 hover:text-white transition-colors"
            aria-label="Close promo code dialog"
          >
            <X className="h-4 w-4" />
            <span>Close</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-300">
              Daily Limit: <span className="font-semibold text-white">1 regular code per day</span>
            </span>
            <span
              className={`rounded-sm border px-2 py-0.5 font-mono text-[10px] font-bold ${
                dailyOpen
                  ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-300'
                  : 'border-amber-400/45 bg-amber-500/15 text-amber-300'
              }`}
            >
              {dailyOpen ? '1/1 Available Today' : 'Regular Used · Access Codes Open'}
            </span>
          </div>

          <p className="text-xs text-slate-300">
            Enter a promo code to unlock Coins, Credits, Gems, and Superstar or ICON cards. Catch random <span className="font-semibold text-amber-300">Surprise Code Drops</span> once every week!
          </p>

          <form onSubmit={handleSubmit} className="mt-3.5 flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value.toUpperCase())}
              placeholder="ENTER CODE"
              maxLength={32}
              autoComplete="off"
              className="flex-1 rounded-sm border border-white/20 bg-[#101c18] px-3.5 py-2.5 font-mono text-sm font-bold tracking-widest text-white uppercase focus:border-amber-300 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || checking}
              className="rounded-sm bg-amber-400 px-5 py-2.5 text-xs font-bold text-[#181002] hover:bg-amber-300 disabled:opacity-45 transition-colors"
            >
              {checking ? 'Checking...' : 'Redeem'}
            </button>
          </form>

          {result && (
            <div
              className={`mt-4 rounded-sm border px-4 py-3 text-xs ${
                result.isAdmin
                  ? 'border-amber-400/70 bg-gradient-to-r from-rose-500/20 to-amber-500/20 text-amber-100'
                  : result.ok
                    ? 'border-emerald-400/50 bg-emerald-500/12 text-emerald-200'
                    : 'border-rose-400/45 bg-rose-500/12 text-rose-200'
              }`}
            >
              <div className="flex items-center gap-1.5 font-semibold">
                {result.isAdmin ? (
                  <Crown className="h-4 w-4 text-amber-300 shrink-0" />
                ) : (
                  result.ok && <Sparkles className="h-4 w-4 text-amber-300 shrink-0" />
                )}
                <span>{result.message}</span>
              </div>

              {result.ok && !result.isAdmin && (
                <>
                  <div className="mt-3 flex flex-wrap items-center gap-3 font-mono text-xs">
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
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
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
                </>
              )}
            </div>
          )}

          {adminNeedsSetup && onAdminSetupNeeded && (
            <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-[11px] text-slate-400">
              <span>Server owner? Claim your private admin code once.</span>
              <button
                type="button"
                onClick={onAdminSetupNeeded}
                className="flex items-center gap-1 rounded-sm border border-amber-400/40 bg-amber-500/10 px-2.5 py-1 text-[10px] font-bold text-amber-300 hover:bg-amber-500/20"
              >
                <KeyRound className="h-3 w-3" />
                <span>Admin Setup</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
