import { useMemo } from 'react';
import {
  Bot,
  Cloud,
  CloudRain,
  Coins,
  CreditCard,
  Crown,
  Dumbbell,
  Flame,
  Gauge,
  Gem,
  Gift,
  Globe,
  LogOut,
  MapPin,
  Maximize2,
  MessageSquare,
  Minimize2,
  Moon,
  Play,
  Radio,
  Shirt,
  ShoppingBag,
  SkipForward,
  Snowflake,
  Sparkles,
  Star,
  Sun,
  Sunset,
  Swords,
  Trophy,
  Unlock,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  getCardDisplayOvr,
  getCardRank,
  getClaimableQuestCount,
  getOwnedUTCards,
  getTeamRatingFromCards,
  UT_FORMATIONS,
  type FC27State,
} from '../game/fc27Store';
import { getStadiumById } from '../game/stadiums';
import type { WeatherMode } from '../game/types';
import { PlayerCard } from './PlayerCard';
import { PWAInstallButton } from './PWAInstallButton';

interface GameLobbyProps {
  fc27: FC27State;
  hasCareer: boolean;
  muted: boolean;
  isFullscreen: boolean;
  weather: WeatherMode;
  isAdmin?: boolean;
  liveRoomCount?: number;
  currentStadiumId?: string;
  autoStadium?: boolean;
  onToggleAutoStadium?: () => void;
  onNextStadium?: () => void;
  onChangeWeather: (w: WeatherMode) => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onOpenPromo: () => void;
  onOpenObjectives: () => void;
  onOpenChat: () => void;
  onOpenAccount: () => void;
  onOpenPrivacy: () => void;
  onOpenEvent: () => void;
  onOpenKitMaker?: () => void;
  onOpenGameAi?: () => void;
  onOpenAdminConsole?: () => void;
  onExitAdmin?: () => void;
  isSignedIn?: boolean;
  onOpenOptimiser: () => void;
  onQuickMatch: () => void;
  onOpenShop: () => void;
  onOpenSquad: () => void;
  onOpenWorlds: () => void;
  onOpenLiveHub: () => void;
  onOpenMultiplayer: () => void;
  onOpenCareer: () => void;
  onOpenBotMode: () => void;
  onOpenTraining: () => void;
}

const WEATHER_BTNS: Array<{ id: WeatherMode; label: string; icon: typeof Sun }> = [
  { id: 'day', label: 'Day', icon: Sun },
  { id: 'golden', label: 'Sunset', icon: Sunset },
  { id: 'night', label: 'Night', icon: Moon },
  { id: 'rain', label: 'Storm', icon: CloudRain },
  { id: 'snow', label: 'Snow', icon: Snowflake },
];

export function GameLobby({
  fc27,
  hasCareer,
  muted,
  isFullscreen,
  weather,
  isAdmin = false,
  liveRoomCount = 0,
  currentStadiumId = 'bernabeu',
  autoStadium = false,
  onToggleAutoStadium,
  onNextStadium,
  onChangeWeather,
  onToggleMute,
  onToggleFullscreen,
  onOpenPromo,
  onOpenObjectives,
  onOpenChat,
  onOpenAccount,
  onOpenPrivacy,
  onOpenEvent,
  onOpenKitMaker,
  onOpenGameAi,
  onOpenAdminConsole,
  onExitAdmin,
  isSignedIn = false,
  onOpenOptimiser,
  onQuickMatch,
  onOpenShop,
  onOpenSquad,
  onOpenWorlds,
  onOpenLiveHub,
  onOpenMultiplayer,
  onOpenCareer,
  onOpenBotMode,
  onOpenTraining,
}: GameLobbyProps) {
  const claimableCount = useMemo(() => getClaimableQuestCount(fc27), [fc27]);
  const ownedCards = useMemo(() => getOwnedUTCards(fc27), [fc27]);
  const teamOvr = useMemo(
    () => getTeamRatingFromCards(ownedCards, fc27.lineupCardIds, fc27.cardRanks),
    [ownedCards, fc27.lineupCardIds, fc27.cardRanks],
  );
  const topThree = useMemo(() => {
    const active = fc27.lineupCardIds
      .map((id) => ownedCards.find((c) => c.id === id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));
    const pool = active.length >= 3 ? active : ownedCards;
    return [...pool]
      .sort((a, b) => getCardDisplayOvr(fc27, b) - getCardDisplayOvr(fc27, a))
      .slice(0, 3);
  }, [fc27, ownedCards]);

  const formationLabel = (UT_FORMATIONS[fc27.formation] ?? UT_FORMATIONS['4-3-3-attack']).label;
  const activeStadium = getStadiumById(currentStadiumId);

  const xmasWins = (fc27.eventWins ?? []).filter((id) => id.startsWith('xmas-')).length;

  return (
    <div
      className="title-screen relative z-10 flex h-full w-full flex-col justify-between overflow-hidden"
      style={{
        paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
        paddingTop: 'max(0.5rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.45rem, env(safe-area-inset-bottom))',
      }}
    >
      {/* Focused left-edge & bottom scrims preserving full brightness on the 3D stadium */}
      <div
        className={`pointer-events-none fixed inset-y-0 left-0 w-[52%] sm:w-[42%] bg-gradient-to-r ${
          isAdmin
            ? 'from-[#22070d]/88 via-[#1a0a0f]/38 to-transparent'
            : weather === 'snow'
              ? 'from-[#091826]/82 via-[#0d2230]/28 to-transparent'
              : 'from-[#05080c]/82 via-[#05080c]/30 to-transparent'
        }`}
      />
      <div
        className={`pointer-events-none fixed inset-x-0 bottom-0 h-28 bg-gradient-to-t ${
          isAdmin
            ? 'from-[#18060a]/88 via-[#18060a]/35 to-transparent'
            : weather === 'snow'
              ? 'from-[#081520]/84 via-[#081520]/30 to-transparent'
              : 'from-[#05080c]/84 via-[#05080c]/30 to-transparent'
        }`}
      />
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-16 bg-gradient-to-b from-[#05080c]/60 to-transparent"
      />

      {/* Normal Top Lobby Bar — spaced cleanly so nothing overlaps the brand */}
      <header className="relative z-10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0 shrink-0">
          <div className="relative h-9 w-9 sm:h-10 sm:w-10 shrink-0 rounded-lg overflow-hidden border border-white/20 bg-[#080d14] shadow-md">
            <img
              src="/assets/aistudio/download_710d65f3.jpeg"
              alt="VFX Football Logo"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
            {isAdmin && (
              <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-[#180b04] border border-[#180b04]">
                <Crown className="h-2.5 w-2.5" />
              </span>
            )}
          </div>
          <div className="min-w-0">
            <div className="font-display text-lg sm:text-2xl font-extrabold tracking-wide text-white leading-none whitespace-nowrap">
              {isAdmin ? 'ADMIN COMMAND' : 'VFX FOOTBALL'}
            </div>
            <div className="flex items-center gap-1.5 text-[10px] font-mono text-slate-300 leading-none mt-0.5 whitespace-nowrap">
              <span className="truncate max-w-[110px]">{fc27.teamName}</span>
              <span aria-hidden="true">·</span>
              <span className={isAdmin ? 'text-amber-300' : 'text-emerald-300'}>
                {isAdmin ? `${liveRoomCount} Live` : formationLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-amber-300 font-bold tabular-nums">OVR {teamOvr}</span>
            </div>
          </div>
        </div>

        {/* Normal Top Bar Controls (AI & Promo moved down to bottom dock for roomy spacing!) */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Currency strip on desktop */}
          <div className="hidden xl:flex items-center gap-2 rounded-sm border border-white/12 bg-[#080f16]/86 px-2.5 py-1 text-[11px] font-mono font-bold tabular-nums mr-1">
            <span className="flex items-center gap-1 text-amber-300">
              <Coins className="h-3 w-3" />
              {fc27.coins.toLocaleString()}
            </span>
            <span className="text-white/18">·</span>
            <span className="flex items-center gap-1 text-cyan-300">
              <CreditCard className="h-3 w-3" />
              {fc27.credits.toLocaleString()}
            </span>
            <span className="text-white/18">·</span>
            <span className="flex items-center gap-1 text-fuchsia-300">
              <Gem className="h-3 w-3" />
              {fc27.gems}
            </span>
          </div>

          <button
            onClick={onOpenObjectives}
            title="Daily, Weekly & Monthly Objectives"
            className="relative flex h-7 items-center gap-1 rounded-sm border border-amber-400/45 bg-[#191307]/90 px-2 text-[11px] font-semibold text-amber-200 hover:bg-[#2a200c] transition-colors whitespace-nowrap shrink-0"
          >
            <Flame className="h-3.5 w-3.5 text-amber-300" />
            <span className="hidden md:inline">Goals</span>
            {claimableCount > 0 && (
              <span className="rounded-sm bg-amber-400 px-1 py-0 font-mono text-[9px] font-extrabold text-[#181002] tabular-nums">
                {claimableCount}
              </span>
            )}
          </button>

          <button
            onClick={onOpenChat}
            title="Lobby & Friend Chat"
            className="flex h-7 items-center gap-1 rounded-sm border border-cyan-400/45 bg-[#081920]/90 px-2 text-[11px] font-semibold text-cyan-200 hover:bg-[#0e2a36] transition-colors whitespace-nowrap shrink-0"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Chat</span>
          </button>

          <button
            onClick={onOpenAccount}
            title="Account Login & Cloud Save"
            className="relative flex h-7 items-center gap-1 rounded-sm border border-emerald-400/45 bg-[#081813]/90 px-2 text-[11px] font-semibold text-emerald-200 hover:bg-[#0f2b22] transition-colors whitespace-nowrap shrink-0"
          >
            <Cloud className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Save</span>
            {isSignedIn && (
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            )}
          </button>

          <button
            onClick={onOpenOptimiser}
            title="Game Optimiser"
            className="flex h-7 items-center gap-1 rounded-sm border border-emerald-400/40 bg-[#081611]/90 px-2 text-[11px] font-medium text-emerald-300 hover:bg-[#10291f] transition-colors whitespace-nowrap shrink-0"
          >
            <Gauge className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Optimise</span>
          </button>

          <button
            onClick={onToggleMute}
            title={muted ? 'Unmute Audio' : 'Mute Audio'}
            aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
            className="flex h-7 w-7 items-center justify-center rounded-sm border border-white/18 bg-[#0d131a]/90 text-slate-200 hover:bg-[#17212d] transition-colors shrink-0"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5 text-rose-400" /> : <Volume2 className="h-3.5 w-3.5 text-emerald-400" />}
          </button>

          <button
            onClick={onToggleFullscreen}
            title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen Landscape'}
            aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen Landscape'}
            className="flex h-7 w-7 items-center justify-center rounded-sm border border-white/18 bg-[#0d131a]/90 text-slate-200 hover:bg-[#17212d] transition-colors shrink-0"
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>

          <PWAInstallButton />

          {/* Compact Weather Toggle back in top bar */}
          <div
            className="hidden sm:flex items-center gap-0.5 rounded-sm border border-white/15 bg-[#090d12]/88 p-0.5 shrink-0"
            aria-label="Stadium Weather"
          >
            {WEATHER_BTNS.map((w) => {
              const Icon = w.icon;
              const active = weather === w.id;
              return (
                <button
                  key={w.id}
                  onClick={() => onChangeWeather(w.id)}
                  title={`Weather: ${w.label}`}
                  aria-label={`Weather: ${w.label}`}
                  className={`flex h-6 w-6 items-center justify-center rounded-[2px] transition-colors ${
                    active
                      ? isAdmin
                        ? 'bg-amber-400 text-[#180b04]'
                        : 'bg-emerald-500 text-[#04120c]'
                      : 'text-slate-400 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <Icon className="h-3 w-3" />
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Center Band: Compact Left Hero Column + Optional Squad Card */}
      <div className="relative z-10 flex items-center justify-between gap-4 my-auto py-1">
        <div className="max-w-[300px] sm:max-w-[360px] lg:max-w-[420px]">
          <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-mono font-semibold tracking-wider text-sky-200 whitespace-nowrap">
            {isAdmin ? (
              <>
                <Crown className="h-3 w-3 text-amber-300 shrink-0" />
                <span className="text-amber-200">Admin Lobby · All Access</span>
              </>
            ) : (
              <>
                <Snowflake className="h-3 w-3 text-sky-300 shrink-0" />
                <span>Christmas Era 2026 · Winter Edition</span>
              </>
            )}
          </div>

          <h1 className="title-heading mt-0.5 font-display text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[0.9] text-balance">
            {isAdmin ? (
              <>
                COMMAND.<br />
                <span className="text-amber-300">CONTROL.</span>
              </>
            ) : (
              <>
                BUILD. PLAY.<br />DOMINATE.
              </>
            )}
          </h1>

          {/* Compact Stadium Switcher Line */}
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-100 whitespace-nowrap">
              <MapPin className="h-3 w-3 text-emerald-300 shrink-0" />
              <span className="max-w-[140px] sm:max-w-[180px] truncate">{activeStadium.name}</span>
              <span className="hidden lg:inline text-slate-400">· {activeStadium.city}</span>
            </span>
            {onToggleAutoStadium && (
              <button
                type="button"
                onClick={onToggleAutoStadium}
                className={`rounded-sm border px-1.5 py-0.5 font-mono text-[9px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                  autoStadium
                    ? 'border-emerald-400/65 bg-emerald-500/22 text-emerald-200'
                    : 'border-white/18 bg-[#0b1218]/86 text-slate-300 hover:text-white'
                }`}
                title="Automatically rotate across all 18 world stadiums"
              >
                Auto: {autoStadium ? 'ON' : 'OFF'}
              </button>
            )}
            {onNextStadium && (
              <button
                type="button"
                onClick={onNextStadium}
                className="flex items-center gap-1 rounded-sm border border-white/20 bg-[#0b1218]/86 px-1.5 py-0.5 text-[9px] font-semibold text-slate-100 hover:bg-white/15 whitespace-nowrap shrink-0"
                title="Cycle to next stadium"
              >
                <SkipForward className="h-2.5 w-2.5" />
                <span>Next</span>
              </button>
            )}
          </div>

          {/* Primary CTAs */}
          <div className="title-buttons mt-2.5 flex flex-wrap items-center gap-1.5">
            {isAdmin && onOpenAdminConsole && (
              <button
                onClick={onOpenAdminConsole}
                className="flex items-center gap-1.5 rounded-sm bg-gradient-to-r from-amber-400 to-rose-500 px-3 py-1.5 text-xs font-extrabold text-[#160709] hover:brightness-110 transition-all shadow-lg whitespace-nowrap shrink-0"
              >
                <Radio className="h-3.5 w-3.5" />
                <span>Live ({liveRoomCount})</span>
              </button>
            )}
            <button
              onClick={onQuickMatch}
              className="flex items-center gap-1.5 rounded-sm bg-emerald-500 px-3.5 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm font-bold text-[#04120c] hover:bg-emerald-400 transition-colors shadow-lg whitespace-nowrap shrink-0"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Play Match</span>
            </button>
            <button
              onClick={onOpenShop}
              className="flex items-center gap-1.5 rounded-sm bg-amber-400 px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-bold text-[#181002] hover:bg-amber-300 transition-colors shadow-lg whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>Player Shop</span>
            </button>
            <button
              onClick={onOpenMultiplayer}
              className="flex items-center gap-1.5 rounded-sm border border-cyan-400/55 bg-[#081d26]/92 px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-semibold text-cyan-200 hover:bg-[#0e303f] transition-colors whitespace-nowrap shrink-0"
            >
              <Users className="h-3.5 w-3.5 text-cyan-300" />
              <span>Multiplayer</span>
            </button>
            {isAdmin && onExitAdmin && (
              <button
                onClick={onExitAdmin}
                className="flex items-center gap-1 rounded-sm border border-rose-400/55 bg-rose-500/20 px-2.5 py-1.5 text-[11px] font-bold text-rose-200 hover:bg-rose-500/30 transition-colors whitespace-nowrap shrink-0"
              >
                <LogOut className="h-3 w-3" />
                <span>Exit Admin</span>
              </button>
            )}
          </div>
        </div>

        {/* Active Squad Preview Card — desktop tall viewports only */}
        <div
          className={`hidden xl:flex [@media(max-height:540px)]:hidden flex-col rounded-md border p-3 shadow-2xl shrink-0 ${
            isAdmin
              ? 'border-amber-400/50 bg-[#190a0e]/88'
              : 'border-white/15 bg-[#080f14]/86'
          }`}
        >
          <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-2 mb-2.5">
            <div>
              <div
                className={`text-[10px] font-mono tracking-wider ${
                  isAdmin ? 'text-amber-300' : 'text-emerald-300'
                }`}
              >
                {isAdmin ? 'Admin Command Squad' : 'Active Club Squad'}
              </div>
              <div className="font-display text-lg font-extrabold text-white leading-none tabular-nums">
                {fc27.teamName} · {teamOvr} OVR
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {isAdmin && onOpenAdminConsole && (
                <button
                  onClick={onOpenAdminConsole}
                  className="flex items-center gap-1 rounded-sm border border-amber-400/55 bg-amber-500/15 px-2 py-1 text-[10px] font-bold text-amber-200 hover:bg-amber-500/25 whitespace-nowrap"
                >
                  <Unlock className="h-3 w-3" />
                  <span>Unlock</span>
                </button>
              )}
              <button
                onClick={onOpenSquad}
                className="rounded-sm border border-emerald-400/45 bg-emerald-500/12 px-2.5 py-1 text-[10px] font-bold text-emerald-300 hover:bg-emerald-500/22 whitespace-nowrap"
              >
                Edit XI
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {topThree.map((card) => (
              <div key={card.id} className="cursor-pointer" onClick={onOpenSquad}>
                <PlayerCard
                  card={card}
                  ovr={getCardDisplayOvr(fc27, card)}
                  positionLabel={card.player.position}
                  rank={getCardRank(fc27, card.id)}
                  size="sm"
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Dock: Modes + AI Coach Block + Promo/Admin Block */}
      <div className="relative z-10 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <nav
            aria-label="Game Modes"
            className="flex items-center gap-1.5 overflow-x-auto pb-0.5 min-w-0"
          >
            <button
              onClick={onOpenEvent}
              className="flex items-center gap-1 rounded-sm border border-rose-400/70 bg-[#2d1019]/92 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#3f1622] transition-colors whitespace-nowrap shrink-0"
            >
              <Snowflake className="h-3 w-3 text-sky-200" />
              <span>Christmas Era</span>
              <span className="font-mono text-[9px] text-amber-200 tabular-nums">{xmasWins}/5</span>
            </button>
            {onOpenKitMaker && (
              <button
                onClick={onOpenKitMaker}
                className="flex items-center gap-1 rounded-sm border border-fuchsia-400/45 bg-[#1b0e1f]/90 px-2.5 py-1.5 text-[11px] font-semibold text-fuchsia-200 hover:bg-[#2a1630] transition-colors whitespace-nowrap shrink-0"
              >
                <Shirt className="h-3 w-3 text-fuchsia-300" />
                <span>Custom Kit</span>
              </button>
            )}
            <button
              onClick={onOpenSquad}
              className="flex items-center gap-1 rounded-sm border border-amber-400/45 bg-[#191307]/90 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-[#2a200c] transition-colors whitespace-nowrap shrink-0"
            >
              <Star className="h-3 w-3 text-amber-300" />
              <span>Squad</span>
            </button>
            <button
              onClick={onOpenWorlds}
              className="flex items-center gap-1 rounded-sm border border-sky-400/40 bg-[#0a1624]/90 px-2.5 py-1.5 text-[11px] font-medium text-sky-200 hover:bg-[#112438] transition-colors whitespace-nowrap shrink-0"
            >
              <Globe className="h-3 w-3 text-sky-400" />
              <span>World (44)</span>
            </button>
            <button
              onClick={onOpenLiveHub}
              className="flex items-center gap-1 rounded-sm border border-emerald-400/40 bg-[#081611]/90 px-2.5 py-1.5 text-[11px] font-medium text-emerald-200 hover:bg-[#0f261e] transition-colors whitespace-nowrap shrink-0"
            >
              <Swords className="h-3 w-3 text-emerald-400" />
              <span>Rivals</span>
            </button>
            <button
              onClick={onOpenCareer}
              className="flex items-center gap-1 rounded-sm border border-white/18 bg-[#0d131a]/90 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-[#17212d] transition-colors whitespace-nowrap shrink-0"
            >
              <Trophy className="h-3 w-3 text-amber-400" />
              <span>{hasCareer ? 'Career Hub' : 'Career'}</span>
            </button>
            <button
              onClick={onOpenBotMode}
              className="flex items-center gap-1 rounded-sm border border-white/15 bg-[#0d131a]/90 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-[#17212d] transition-colors whitespace-nowrap shrink-0"
            >
              <Bot className="h-3 w-3 text-sky-400" />
              <span>Bot</span>
            </button>
            <button
              onClick={onOpenTraining}
              className="flex items-center gap-1 rounded-sm border border-sky-400/35 bg-[#091822]/90 px-2.5 py-1.5 text-[11px] font-medium text-sky-200 hover:bg-[#112a3a] transition-colors whitespace-nowrap shrink-0"
            >
              <Dumbbell className="h-3 w-3 text-sky-300" />
              <span>Training</span>
            </button>
          </nav>

          {/* AI Coach + Promo/Admin blocks moved to the bottom right */}
          <div className="flex items-center gap-1.5 shrink-0">
            {onOpenGameAi && (
              <button
                onClick={onOpenGameAi}
                title="Ask VFX AI Coach"
                className="flex items-center gap-1 rounded-sm border border-emerald-400/60 bg-[#08211a]/94 px-2.5 py-1.5 text-[11px] font-bold text-emerald-200 hover:bg-[#0f3429] transition-colors whitespace-nowrap shrink-0"
              >
                <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
                <span>AI Coach</span>
              </button>
            )}

            {isAdmin && onOpenAdminConsole ? (
              <button
                onClick={onOpenAdminConsole}
                title="Open Admin Command Console"
                className="flex items-center gap-1 rounded-sm bg-gradient-to-r from-amber-400 to-rose-500 px-2.5 py-1.5 text-[11px] font-extrabold text-[#160709] hover:brightness-110 transition-all whitespace-nowrap shrink-0"
              >
                <Crown className="h-3.5 w-3.5" />
                <span>Admin</span>
              </button>
            ) : (
              <button
                onClick={onOpenPromo}
                title="Redeem Promo Code"
                className="flex items-center gap-1 rounded-sm border border-amber-400/60 bg-[#1c1507]/94 px-2.5 py-1.5 text-[11px] font-bold text-amber-300 hover:bg-[#2d210b] transition-colors whitespace-nowrap shrink-0"
              >
                <Gift className="h-3.5 w-3.5 text-amber-300" />
                <span>Promo</span>
              </button>
            )}

            {/* Mobile-only weather toggle fallback (since top-bar weather is sm:flex) */}
            <div
              className="flex sm:hidden items-center gap-0.5 rounded-sm border border-white/15 bg-[#080f16]/90 p-0.5 shrink-0"
              aria-label="Stadium Weather"
            >
              {WEATHER_BTNS.map((w) => {
                const Icon = w.icon;
                const active = weather === w.id;
                return (
                  <button
                    key={w.id}
                    onClick={() => onChangeWeather(w.id)}
                    title={`Weather: ${w.label}`}
                    aria-label={`Weather: ${w.label}`}
                    className={`flex h-6 w-6 items-center justify-center rounded-[2px] transition-colors ${
                      active
                        ? isAdmin
                          ? 'bg-amber-400 text-[#180b04]'
                          : 'bg-emerald-500 text-[#04120c]'
                        : 'text-slate-400 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Icon className="h-3 w-3" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="title-footer flex items-center justify-between gap-2 text-[10px] text-slate-400 border-t border-white/10 pt-1">
          <div className="hidden lg:flex items-center gap-2 whitespace-nowrap">
            <span>WASD Move</span>
            <span aria-hidden="true">·</span>
            <span>Shift Sprint</span>
            <span aria-hidden="true">·</span>
            <span>Space Shoot</span>
            <span aria-hidden="true">·</span>
            <span>E Pass</span>
            <span aria-hidden="true">·</span>
            <span>U Lob</span>
            <span aria-hidden="true">·</span>
            <span>V Skill</span>
            <span aria-hidden="true">·</span>
            <span>1–4 Tactics</span>
          </div>
          <div className="flex md:hidden items-center gap-2 font-mono font-bold tabular-nums whitespace-nowrap">
            <span className="flex items-center gap-1 text-amber-300">
              <Coins className="h-2.5 w-2.5" />
              {fc27.coins.toLocaleString()}
            </span>
            <span className="flex items-center gap-1 text-cyan-300">
              <CreditCard className="h-2.5 w-2.5" />
              {fc27.credits.toLocaleString()}
            </span>
            <span className="flex items-center gap-1 text-fuchsia-300">
              <Gem className="h-2.5 w-2.5" />
              {fc27.gems}
            </span>
          </div>
          <div className="flex items-center gap-2 text-[10px] text-slate-400 ml-auto whitespace-nowrap">
            <span>© 2026 VFX Football</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onOpenPrivacy}
              className="underline decoration-white/30 underline-offset-2 hover:text-white hover:decoration-white transition-colors"
            >
              Privacy Policy
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
