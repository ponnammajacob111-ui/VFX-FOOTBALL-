import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Coins,
  CreditCard,
  Gem,
  Gift,
  Package,
  Search,
  ShoppingBag,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import {
  buyUTCardWithCurrency,
  getCardDisplayOvr,
  getCardRank,
  getCardShopPrices,
  progressQuest,
  rollPackCards,
  saveFC27State,
  type FC27State,
} from '../game/fc27Store';
import { INITIAL_UT_CARDS, type UTCard } from '../game/worldData';
import { PlayerCard } from './PlayerCard';

interface PlayerShopProps {
  state: FC27State;
  onUpdate: (next: FC27State) => void;
  onOpenSquad: () => void;
  onOpenPromo: () => void;
  onBack: () => void;
}

type ShopFilter = 'all' | 'icon' | 'totw' | 'gold' | 'isl' | 'FWD' | 'MID' | 'DEF' | 'GK';
type ShopSort = 'ovr-desc' | 'price-asc' | 'price-desc' | 'unowned';

const SHOP_PACKS: Array<{
  id: 'starter' | 'gold' | 'credits' | 'icon';
  name: string;
  desc: string;
  coinCost: number;
  creditCost: number;
  gemCost: number;
  accent: string;
}> = [
  {
    id: 'starter',
    name: 'Pro Starter Pack',
    desc: '3 cards · Gold & ISL Stars',
    coinCost: 1200,
    creditCost: 0,
    gemCost: 0,
    accent: 'border-emerald-400/45 bg-[#0a1d17]',
  },
  {
    id: 'gold',
    name: 'Elite Gold Pack',
    desc: '3 cards · High TOTW odds',
    coinCost: 3000,
    creditCost: 0,
    gemCost: 0,
    accent: 'border-amber-400/50 bg-[#1c1607]',
  },
  {
    id: 'credits',
    name: 'Credits Select Pack',
    desc: '3 cards · Guaranteed Star+',
    coinCost: 0,
    creditCost: 180,
    gemCost: 0,
    accent: 'border-cyan-400/50 bg-[#081b24]',
  },
  {
    id: 'icon',
    name: 'ICON Legend Pack',
    desc: '3 cards · Guaranteed ICON',
    coinCost: 0,
    creditCost: 0,
    gemCost: 120,
    accent: 'border-fuchsia-400/55 bg-[#1b0e24]',
  },
];

export function PlayerShop({ state, onUpdate, onOpenSquad, onOpenPromo, onBack }: PlayerShopProps) {
  const [filter, setFilter] = useState<ShopFilter>('all');
  const [nationFilter, setNationFilter] = useState<string>('all');
  const [sort, setSort] = useState<ShopSort>('unowned');
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [revealed, setRevealed] = useState<UTCard[] | null>(null);

  const flash = (text: string, ok = true) => {
    setNotice({ ok, text });
    window.setTimeout(() => setNotice(null), 2600);
  };

  const ownedSet = useMemo(() => new Set(state.ownedCardIds), [state.ownedCardIds]);

  const nationOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of INITIAL_UT_CARDS) {
      counts.set(c.nation, (counts.get(c.nation) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, []);

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = INITIAL_UT_CARDS.filter((c) => {
      if (nationFilter !== 'all' && c.nation !== nationFilter) return false;
      if (filter === 'icon' && c.tier !== 'icon') return false;
      if (filter === 'totw' && c.tier !== 'totw') return false;
      if (filter === 'gold' && c.tier !== 'gold') return false;
      if (filter === 'isl' && c.tier !== 'isl-legend') return false;
      if ((filter === 'FWD' || filter === 'MID' || filter === 'DEF' || filter === 'GK') && c.player.position !== filter) {
        return false;
      }
      if (q) {
        const hay = `${c.player.name} ${c.clubLabel} ${c.nation} ${c.player.position}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sort === 'unowned') {
        const ao = ownedSet.has(a.id) ? 1 : 0;
        const bo = ownedSet.has(b.id) ? 1 : 0;
        if (ao !== bo) return ao - bo;
        return b.player.overall - a.player.overall;
      }
      if (sort === 'price-asc') return getCardShopPrices(a).coins - getCardShopPrices(b).coins;
      if (sort === 'price-desc') return getCardShopPrices(b).coins - getCardShopPrices(a).coins;
      return b.player.overall - a.player.overall;
    });
  }, [filter, nationFilter, sort, search, ownedSet]);

  const handleBuyCard = (card: UTCard, payWith: 'coins' | 'credits') => {
    const res = buyUTCardWithCurrency(state, card, payWith);
    if (!res.ok || !res.next) {
      flash(res.message, false);
      return;
    }
    onUpdate(res.next);
    flash(res.message, true);
  };

  const handleOpenPack = (pack: (typeof SHOP_PACKS)[number]) => {
    if (state.coins < pack.coinCost || state.credits < pack.creditCost || state.gems < pack.gemCost) {
      flash('Not enough Coins, Credits, or Gems — win matches or redeem a promo code!', false);
      return;
    }
    const pulled = rollPackCards(state, pack.id);
    const nextOwned = new Set(state.ownedCardIds);
    for (const c of pulled) nextOwned.add(c.id);
    const next: FC27State = {
      ...state,
      coins: state.coins - pack.coinCost,
      credits: state.credits - pack.creditCost,
      gems: state.gems - pack.gemCost,
      ownedCardIds: [...nextOwned],
      packsOpened: state.packsOpened + 1,
      quests: progressQuest(state.quests, 'q-pack', 1),
    };
    saveFC27State(next);
    onUpdate(next);
    setRevealed(pulled);
    flash(`Opened ${pack.name}!`, true);
  };

  return (
    <div
      className="fixed inset-0 z-30 overflow-y-auto bg-[#070b0f] px-3 sm:px-6 py-4"
      style={{
        paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
      }}
    >
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="flex h-8 w-8 items-center justify-center rounded-sm border border-white/15 bg-[#10161d] text-slate-300 hover:text-white hover:border-amber-400/50 transition-colors"
              title="Back to Lobby"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <h1 className="flex items-center gap-2 font-display text-2xl sm:text-3xl font-extrabold text-white leading-none">
                <ShoppingBag className="h-5 w-5 text-amber-300" />
                <span>Player Shop</span>
              </h1>
              <p className="text-[11px] text-slate-400">
                Sign Superstars, ICONs &amp; ISL Legends with Coins or Credits · {ownedSet.size}/{INITIAL_UT_CARDS.length} owned
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-sm border border-amber-400/45 bg-[#1b1609] px-2.5 py-1 text-xs font-mono font-bold text-amber-300">
              <Coins className="h-3.5 w-3.5" />
              <span>{state.coins.toLocaleString()}</span>
            </div>
            <div className="flex items-center gap-1 rounded-sm border border-cyan-400/45 bg-[#081b24] px-2.5 py-1 text-xs font-mono font-bold text-cyan-300">
              <CreditCard className="h-3.5 w-3.5" />
              <span>{state.credits.toLocaleString()}</span>
            </div>
            <div className="flex items-center gap-1 rounded-sm border border-fuchsia-400/40 bg-[#1c0f24] px-2.5 py-1 text-xs font-mono font-bold text-fuchsia-300">
              <Gem className="h-3.5 w-3.5" />
              <span>{state.gems}</span>
            </div>
            <button
              onClick={onOpenPromo}
              className="flex items-center gap-1 rounded-sm border border-amber-400/50 bg-[#1b1407] px-2.5 py-1.5 text-xs font-semibold text-amber-300 hover:bg-[#2c210b]"
            >
              <Gift className="h-3.5 w-3.5" />
              <span>Promo</span>
            </button>
            <button
              onClick={onOpenSquad}
              className="flex items-center gap-1 rounded-sm border border-emerald-400/45 bg-[#0b1f18] px-2.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-[#123328]"
            >
              <Star className="h-3.5 w-3.5" />
              <span>My Squad</span>
            </button>
          </div>
        </header>

        {/* Notice Toast */}
        {notice && (
          <div
            className={`rounded-sm border px-4 py-2 text-xs font-semibold ${
              notice.ok
                ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                : 'border-rose-400/50 bg-rose-500/15 text-rose-200'
            }`}
          >
            {notice.text}
          </div>
        )}

        {/* Featured Packs Strip */}
        <section>
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2.5">
            <Package className="h-3.5 w-3.5 text-amber-300" />
            <span>Featured Card Packs</span>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            {SHOP_PACKS.map((p) => (
              <div
                key={p.id}
                className={`flex flex-col justify-between rounded-sm border p-3 ${p.accent}`}
              >
                <div>
                  <div className="font-display text-lg font-extrabold text-white leading-tight">{p.name}</div>
                  <div className="mt-0.5 text-[11px] text-slate-300">{p.desc}</div>
                </div>
                <button
                  onClick={() => handleOpenPack(p)}
                  className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-sm bg-white/12 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/22 transition-colors"
                >
                  {p.coinCost > 0 && (
                    <>
                      <Coins className="h-3.5 w-3.5 text-amber-300" />
                      <span>{p.coinCost.toLocaleString()}</span>
                    </>
                  )}
                  {p.creditCost > 0 && (
                    <>
                      <CreditCard className="h-3.5 w-3.5 text-cyan-300" />
                      <span>{p.creditCost} Cr</span>
                    </>
                  )}
                  {p.gemCost > 0 && (
                    <>
                      <Gem className="h-3.5 w-3.5 text-fuchsia-300" />
                      <span>{p.gemCost} Gems</span>
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Filter & Search Bar */}
        <section className="flex flex-wrap items-center justify-between gap-2.5 rounded-sm border border-white/10 bg-[#0d141c] p-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'icon', label: 'ICONs' },
                { id: 'totw', label: 'Stars' },
                { id: 'gold', label: 'Gold' },
                { id: 'isl', label: 'ISL' },
                { id: 'FWD', label: 'FWD' },
                { id: 'MID', label: 'MID' },
                { id: 'DEF', label: 'DEF' },
                { id: 'GK', label: 'GK' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={`rounded-sm px-2.5 py-1 text-xs font-semibold transition-colors ${
                  filter === f.id
                    ? 'bg-amber-400 text-[#181002]'
                    : 'border border-white/12 bg-white/5 text-slate-300 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={nationFilter}
              onChange={(e) => setNationFilter(e.target.value)}
              aria-label="Filter by country"
              className="rounded-sm border border-white/15 bg-[#080d12] px-2.5 py-1.5 text-xs text-white focus:border-amber-300 focus:outline-none"
            >
              <option value="all">All Countries ({INITIAL_UT_CARDS.length})</option>
              {nationOptions.map(([nation, count]) => (
                <option key={nation} value={nation}>
                  {nation} ({count})
                </option>
              ))}
            </select>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search player or club..."
                className="w-44 sm:w-52 rounded-sm border border-white/15 bg-[#080d12] pl-8 pr-3 py-1.5 text-xs text-white focus:border-amber-300 focus:outline-none"
              />
            </div>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as ShopSort)}
              className="rounded-sm border border-white/15 bg-[#080d12] px-2.5 py-1.5 text-xs text-white focus:border-amber-300 focus:outline-none"
            >
              <option value="unowned">Available First</option>
              <option value="ovr-desc">OVR High–Low</option>
              <option value="price-asc">Price Low–High</option>
              <option value="price-desc">Price High–Low</option>
            </select>
          </div>
        </section>

        {/* Player Cards Grid */}
        <section className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 pb-6">
          {filteredCards.map((card) => {
            const owned = ownedSet.has(card.id);
            const prices = getCardShopPrices(card);
            return (
              <div
                key={card.id}
                className="flex flex-col items-center justify-between rounded-sm border border-white/10 bg-[#0d141b] p-3 hover:border-amber-400/40 transition-colors"
              >
                <PlayerCard
                  card={card}
                  ovr={getCardDisplayOvr(state, card)}
                  positionLabel={card.player.position}
                  rank={getCardRank(state, card.id)}
                  size="md"
                />

                <div className="mt-2.5 w-full text-center">
                  <div className="truncate text-xs font-bold text-white">{card.player.shortName}</div>
                  <div className="truncate text-[10px] text-slate-400">
                    {card.clubLabel} · {card.nation}
                  </div>
                </div>

                {owned ? (
                  <div className="mt-2.5 flex w-full items-center justify-center gap-1 rounded-sm border border-emerald-400/40 bg-emerald-500/12 py-1.5 text-[11px] font-bold text-emerald-300">
                    <Check className="h-3.5 w-3.5" />
                    <span>OWNED</span>
                  </div>
                ) : (
                  <div className="mt-2.5 flex w-full flex-col gap-1.5">
                    <button
                      onClick={() => handleBuyCard(card, 'coins')}
                      className="flex w-full items-center justify-center gap-1 rounded-sm bg-amber-400 py-1.5 text-[11px] font-bold text-[#181002] hover:bg-amber-300 transition-colors"
                    >
                      <Coins className="h-3 w-3" />
                      <span>{prices.coins.toLocaleString()}</span>
                    </button>
                    <button
                      onClick={() => handleBuyCard(card, 'credits')}
                      className="flex w-full items-center justify-center gap-1 rounded-sm border border-cyan-400/50 bg-[#09212c] py-1 text-[10px] font-bold text-cyan-200 hover:bg-[#103647] transition-colors"
                    >
                      <CreditCard className="h-3 w-3" />
                      <span>{prices.credits.toLocaleString()} Cr</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
          {filteredCards.length === 0 && (
            <div className="col-span-full rounded-sm border border-white/10 bg-[#0d141b] p-8 text-center text-xs text-slate-400">
              No players match your filter. Try clearing the search box.
            </div>
          )}
        </section>
      </div>

      {/* Pack Reveal Modal */}
      {revealed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4">
          <div className="w-full max-w-xl rounded-md border border-amber-400/55 bg-[#0b1311] p-5 text-center shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2 font-display text-2xl font-extrabold text-amber-300">
                <Sparkles className="h-5 w-5" />
                <span>Pack Unlocked!</span>
              </div>
              <button
                onClick={() => setRevealed(null)}
                className="rounded-sm p-1 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-4">
              {revealed.map((c) => (
                <PlayerCard
                  key={c.id}
                  card={c}
                  ovr={getCardDisplayOvr(state, c)}
                  positionLabel={c.player.position}
                  rank={getCardRank(state, c.id)}
                  size="md"
                />
              ))}
            </div>
            <button
              onClick={() => setRevealed(null)}
              className="mt-6 rounded-sm bg-emerald-500 px-6 py-2 text-xs font-bold text-[#04120c] hover:bg-emerald-400"
            >
              Awesome!
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
