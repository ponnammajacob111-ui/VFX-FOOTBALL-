import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Camera, CloudRain, Crown, Gauge, Maximize2, MessageSquare, Mic, MicOff, Minimize2, Moon, Pause, Phone, PhoneOff, RotateCcw, Send, Snowflake, Sun, Sunset, Volume2, VolumeX, ChevronDown, ChevronUp, X } from 'lucide-react';
import { isFullscreenActive, toggleFullscreenAndLandscape } from '../utils/displayMode';
import type { Club, MatchHudSnapshot, PlayStyleId, TrainingDrillId, WeatherMode } from '../game/types';
import type { NetChatMessage } from '../game/netTypes';
import type { VoiceStateSnapshot } from '../game/voiceChat';

interface MatchHudProps {
  hud: MatchHudSnapshot;
  homeClub: Club;
  awayClub: Club;
  onPause: () => void;
  onCycleCamera: () => void;
  onChangeWeather: (w: WeatherMode) => void;
  onToggleMute: () => void;
  onMoveStick: (sx: number, sy: number) => void;
  onDash: (active: boolean) => void;
  onPassStart: () => void;
  onPassRelease: (lob: boolean) => void;
  onThrough: (lob: boolean) => void;
  onClear: () => void;
  onShotStart: () => void;
  onShotRelease: () => void;
  onSwitch: () => void;
  onTackle: () => void;
  onSkillMove?: () => void;
  onResume: () => void;
  onExitMatch: () => void;
  onSetBotSpeed: (speed: 1 | 1.5 | 2) => void;
  onSetTeamStyle: (side: 'home' | 'away', style: PlayStyleId) => void;
  onToggleTakeControl: () => void;
  onOpenOptimiser?: () => void;
  onSetTrainingDrill?: (drill: TrainingDrillId) => void;
  onResetTrainingBall?: () => void;
  voiceState?: VoiceStateSnapshot;
  onJoinVoice?: () => void;
  onToggleVoiceMute?: () => void;
  onLeaveVoice?: () => void;
  roomMsgs?: NetChatMessage[];
  onSendRoomChat?: (text: string) => void;
  adminToken?: string | null;
  onAdminMatchAction?: (
    action:
      | 'goal_home'
      | 'goal_away'
      | 'reset_ball'
      | 'end_match'
      | 'close_room'
      | 'weather_day'
      | 'weather_night'
      | 'weather_golden'
      | 'weather_rain',
  ) => void;
}

const WEATHER_OPTIONS: Array<{ id: WeatherMode; label: string; icon: typeof Moon }> = [
  { id: 'day', label: 'Day', icon: Sun },
  { id: 'golden', label: 'Sunset', icon: Sunset },
  { id: 'night', label: 'Night', icon: Moon },
  { id: 'rain', label: 'Storm', icon: CloudRain },
  { id: 'snow', label: 'Snow', icon: Snowflake },
];

export function MatchHud({
  hud,
  homeClub,
  awayClub,
  onPause,
  onCycleCamera,
  onChangeWeather,
  onToggleMute,
  onMoveStick,
  onDash,
  onPassStart,
  onPassRelease,
  onThrough,
  onClear,
  onShotStart,
  onShotRelease,
  onSwitch,
  onTackle,
  onSkillMove,
  onResume,
  onExitMatch,
  onSetBotSpeed,
  onSetTeamStyle,
  onToggleTakeControl,
  onOpenOptimiser,
  onSetTrainingDrill,
  onResetTrainingBall,
  voiceState,
  onJoinVoice,
  onToggleVoiceMute,
  onLeaveVoice,
  roomMsgs = [],
  onSendRoomChat,
  adminToken = null,
  onAdminMatchAction,
}: MatchHudProps) {
  const [padVisible, setPadVisible] = useState(true);
  const [dockOpen, setDockOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatDraft, setChatDraft] = useState('');
  const [isFs, setIsFs] = useState<boolean>(() => isFullscreenActive());

  useEffect(() => {
    const sync = () => setIsFs(isFullscreenActive());
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
    };
  }, []);

  // Floating eFootball-style left joystick state
  const joyBoxRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef<{ x: number; y: number } | null>(null);
  const [stickPos, setStickPos] = useState({ x: 0, y: 0, active: false });

  // Flick detection refs for Pass & Through buttons (flick up/down = lofted!)
  const passStartRef = useRef<{ y: number; id: number } | null>(null);
  const throughStartRef = useRef<{ y: number; id: number } | null>(null);
  const [flickHint, setFlickHint] = useState<string | null>(null);
  const flickTimerRef = useRef<number>(0);

  const showHint = (msg: string) => {
    setFlickHint(msg);
    window.clearTimeout(flickTimerRef.current);
    flickTimerRef.current = window.setTimeout(() => setFlickHint(null), 1100);
  };

  const handleJoyDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== null) return;
    joyPointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const ox = e.clientX - rect.left;
    const oy = e.clientY - rect.top;
    joyOrigin.current = { x: ox, y: oy };
    setStickPos({ x: 0, y: 0, active: true });
    onMoveStick(0, 0);
  };

  const handleJoyMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId || !joyOrigin.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - rect.left - joyOrigin.current.x;
    const dy = e.clientY - rect.top - joyOrigin.current.y;
    const maxR = 48;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, dist);
    const ang = Math.atan2(dy, dx);
    const ox = dist > 0.01 ? Math.cos(ang) * clamped : 0;
    const oy = dist > 0.01 ? Math.sin(ang) * clamped : 0;
    setStickPos({ x: ox, y: oy, active: true });
    onMoveStick(ox / maxR, oy / maxR);
  };

  const handleJoyUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    joyPointerId.current = null;
    joyOrigin.current = null;
    setStickPos({ x: 0, y: 0, active: false });
    onMoveStick(0, 0);
  };

  const handlePassDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    passStartRef.current = { y: e.clientY, id: e.pointerId };
    onPassStart();
  };

  const handlePassUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!passStartRef.current || passStartRef.current.id !== e.pointerId) return;
    const dy = e.clientY - passStartRef.current.y;
    passStartRef.current = null;
    const isFlickLob = Math.abs(dy) > 22;
    if (isFlickLob) showHint('Lofted Pass');
    onPassRelease(isFlickLob);
  };

  const handleThroughDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    throughStartRef.current = { y: e.clientY, id: e.pointerId };
  };

  const handleThroughUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!throughStartRef.current || throughStartRef.current.id !== e.pointerId) return;
    const dy = e.clientY - throughStartRef.current.y;
    throughStartRef.current = null;
    const isLofted = Math.abs(dy) > 22;
    if (isLofted) showHint('Lofted Through');
    onThrough(isLofted);
  };

  const mins = Math.floor(hud.matchClock);
  const secs = Math.floor((hud.matchClock - mins) * 60);
  const formattedClock = `${String(Math.min(90, mins)).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  return (
    <div
      className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-5 select-none"
      style={{
        paddingLeft: 'max(0.625rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.625rem, env(safe-area-inset-right))',
        paddingTop: 'max(0.625rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.625rem, env(safe-area-inset-bottom))',
      }}
    >
      {/* Top Broadcast Row: Scorebug + Right Utility Controls */}
      <div className="flex items-start justify-between gap-3">
        {/* Compact Broadcast Scorebug */}
        <div className="pointer-events-auto flex items-stretch overflow-hidden rounded-sm border border-white/15 bg-[#090d12]/90 shadow-lg">
          <div className="flex items-center gap-2 border-r border-white/10 px-3 py-1.5">
            <span
              className="h-5 w-1.5 rounded-[1px]"
              style={{ backgroundColor: homeClub.primaryColor }}
            />
            <span className="font-display text-lg font-bold tracking-wider text-white">
              {homeClub.code}
            </span>
          </div>

          <div className="flex items-center gap-2 bg-[#111820] px-3.5 py-1.5 font-display text-xl font-extrabold text-white tabular-nums">
            <span>{hud.homeScore}</span>
            <span className="text-slate-500">–</span>
            <span>{hud.awayScore}</span>
          </div>

          <div className="flex items-center gap-2 border-l border-white/10 px-3 py-1.5">
            <span className="font-display text-lg font-bold tracking-wider text-white">
              {awayClub.code}
            </span>
            <span
              className="h-5 w-1.5 rounded-[1px]"
              style={{ backgroundColor: awayClub.primaryColor }}
            />
          </div>

          <div className="flex items-center gap-2 border-l border-white/15 bg-emerald-500 px-3 py-1.5 font-mono text-xs font-semibold text-[#04120c] tabular-nums">
            <span>{formattedClock}</span>
            {hud.matchClock >= 90 && <span>+{hud.stoppageTime}</span>}
          </div>

          {hud.isBotVsBot && (
            <div className="flex items-center border-l border-white/15 bg-[#121a24] px-2.5 py-1.5 font-mono text-[10px] font-semibold tracking-wider text-sky-300">
              AI {hud.botSpeed}X
            </div>
          )}

          {hud.isOnline && hud.roomCode && (
            <div
              className={`flex items-center gap-1 border-l border-white/15 px-2.5 py-1.5 font-mono text-[10px] font-semibold tracking-wider ${
                hud.isAdminSpectator
                  ? 'bg-gradient-to-r from-rose-600/80 to-amber-500/80 text-white'
                  : 'bg-[#0c2017] text-emerald-300'
              }`}
            >
              {hud.isAdminSpectator && <Crown className="h-3 w-3 text-amber-200" />}
              <span>{hud.isAdminSpectator ? `ADMIN LIVE · ${hud.roomCode}` : `ONLINE · ${hud.roomCode}`}</span>
            </div>
          )}

          {hud.isLocal2P && (
            <div className="flex items-center border-l border-white/15 bg-[#1e1220] px-2.5 py-1.5 font-mono text-[10px] font-semibold tracking-wider text-rose-300">
              P1 vs P2
            </div>
          )}

          {hud.isVSAttack && (
            <div className="flex items-center border-l border-white/15 bg-[#241a08] px-2.5 py-1.5 font-mono text-[10px] font-semibold tracking-wider text-amber-300">
              VS ATTACK
            </div>
          )}

          {hud.isTraining && (
            <div className="flex items-center gap-2 border-l border-white/15 bg-[#0a1b24] px-3 py-1.5 font-mono text-[11px] font-bold text-sky-300">
              <span>TRAIN</span>
              <span className="text-amber-300">{hud.trainingScore ?? 0} PTS</span>
              {(hud.trainingStreak ?? 0) > 1 && (
                <span className="text-emerald-300">x{hud.trainingStreak}</span>
              )}
            </div>
          )}
        </div>

        {/* Tactical Radar Minimap (cleanly anchored top-center on desktop so bottom stays 100% clear for eFootball touch pad!) */}
        {hud.radar.length > 0 && (
          <div className="pointer-events-none hidden lg:block relative w-36 h-20 rounded-sm border border-white/18 bg-[#06140b]/85 overflow-hidden shadow-md">
            <div className="absolute inset-x-1/2 top-0 bottom-0 w-px bg-white/25" />
            <div className="absolute left-1/2 top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/25" />
            <div className="absolute left-0 top-1/4 bottom-1/4 w-3.5 border-y border-r border-white/25" />
            <div className="absolute right-0 top-1/4 bottom-1/4 w-3.5 border-y border-l border-white/25" />
            {hud.radar.map((dot, idx) => {
              const leftPct = 50 + dot.z * 44;
              const topPct = 50 + dot.x * 42;
              if (dot.side === 'ball') {
                return (
                  <span
                    key={`b-${idx}`}
                    style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                    className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_6px_#ffffff]"
                  />
                );
              }
              return (
                <span
                  key={`${dot.side}-${idx}`}
                  style={{
                    left: `${leftPct}%`,
                    top: `${topPct}%`,
                    backgroundColor: dot.side === 'home' ? homeClub.primaryColor : awayClub.primaryColor,
                  }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/80 ${
                    dot.active ? 'h-2.5 w-2.5 ring-1 ring-cyan-300' : 'h-1.5 w-1.5'
                  }`}
                />
              );
            })}
          </div>
        )}

        {/* Active Player Compact Strip + Utilities */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <div className="hidden sm:flex items-center gap-2.5 rounded-sm border border-white/12 bg-[#090d12]/88 px-3 py-1.5">
            <div className="text-right">
              <div className="flex items-center justify-end gap-1.5 font-display text-sm font-bold tracking-wide text-white leading-none">
                <span className="text-cyan-300 tabular-nums">#{hud.controlledNumber}</span>
                <span>{hud.controlledName}</span>
              </div>
              <div className="mt-1 h-1 w-20 overflow-hidden bg-white/15">
                <div
                  className={`h-full transition-all duration-150 ${
                    hud.controlledStamina > 45
                      ? 'bg-emerald-400'
                      : hud.controlledStamina > 25
                        ? 'bg-amber-400'
                        : 'bg-rose-500'
                  }`}
                  style={{ width: `${hud.controlledStamina}%` }}
                />
              </div>
            </div>
          </div>

          {onOpenOptimiser && (
            <button
              onClick={onOpenOptimiser}
              title="Game Optimiser & Graphics"
              className="flex h-9 items-center gap-1 rounded-sm border border-emerald-400/35 bg-[#0a1812]/90 px-2.5 text-[11px] font-medium text-emerald-300 hover:bg-[#122b20] transition-colors"
            >
              <Gauge className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Optimise</span>
            </button>
          )}

          <button
            onClick={() => setDockOpen((v) => !v)}
            title="Match settings"
            className="flex h-9 items-center gap-1 rounded-sm border border-white/12 bg-[#090d12]/88 px-2.5 text-[11px] font-medium text-slate-200 hover:bg-[#17202b] hover:text-white transition-colors"
          >
            {dockOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            <span className="hidden md:inline">Options</span>
          </button>

          <button
            onClick={() => void toggleFullscreenAndLandscape()}
            title={isFs ? 'Exit fullscreen' : 'Enter fullscreen landscape'}
            className="flex h-9 w-9 items-center justify-center rounded-sm border border-white/12 bg-[#090d12]/88 text-slate-200 hover:bg-[#17202b] hover:text-white transition-colors"
          >
            {isFs ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>

          {hud.isOnline && voiceState && (
            <>
              {voiceState.status === 'off' || voiceState.status === 'error' ? (
                <button
                  onClick={onJoinVoice}
                  title={voiceState.remoteJoined ? 'Join opponent voice call' : 'Start voice call'}
                  className={`flex h-9 items-center gap-1 rounded-sm border px-2.5 text-[11px] font-semibold transition-colors ${
                    voiceState.remoteJoined
                      ? 'border-cyan-300 bg-cyan-400 text-[#041016] animate-pulse'
                      : 'border-cyan-400/40 bg-[#081b24]/92 text-cyan-200 hover:bg-[#102d3b]'
                  }`}
                >
                  <Phone className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{voiceState.remoteJoined ? 'Join' : 'Call'}</span>
                </button>
              ) : (
                <>
                  <button
                    onClick={onToggleVoiceMute}
                    title={voiceState.micMuted ? 'Unmute Microphone' : 'Mute Microphone'}
                    className={`flex h-9 w-9 items-center justify-center rounded-sm border transition-colors ${
                      voiceState.micMuted
                        ? 'border-rose-400/60 bg-rose-500/25 text-rose-200'
                        : voiceState.localSpeaking
                          ? 'border-emerald-300 bg-emerald-500/30 text-emerald-100'
                          : 'border-emerald-400/45 bg-[#091c16]/90 text-emerald-300'
                    }`}
                  >
                    {voiceState.micMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  </button>
                  <button
                    onClick={onLeaveVoice}
                    title="End Voice Call"
                    className="flex h-9 w-9 items-center justify-center rounded-sm border border-rose-500/45 bg-rose-500/20 text-rose-200 hover:bg-rose-500/35"
                  >
                    <PhoneOff className="h-4 w-4" />
                  </button>
                </>
              )}
            </>
          )}

          {hud.isOnline && onSendRoomChat && (
            <button
              onClick={() => setChatOpen((v) => !v)}
              title="In-Match Chat"
              className={`relative flex h-9 w-9 items-center justify-center rounded-sm border transition-colors ${
                chatOpen
                  ? 'border-cyan-300 bg-cyan-500/25 text-white'
                  : 'border-cyan-400/40 bg-[#081920]/90 text-cyan-200 hover:bg-[#0f2c38]'
              }`}
            >
              <MessageSquare className="h-4 w-4" />
              {roomMsgs.length > 0 && !chatOpen && (
                <span className="absolute -right-1 -top-1 rounded-full bg-amber-400 px-1 font-mono text-[8px] font-extrabold text-[#181002]">
                  {Math.min(99, roomMsgs.length)}
                </span>
              )}
            </button>
          )}

          <button
            onClick={onToggleMute}
            title={hud.muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
            className="flex h-9 w-9 items-center justify-center rounded-sm border border-white/12 bg-[#090d12]/88 text-slate-200 hover:bg-[#17202b] hover:text-white transition-colors"
          >
            {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <button
            onClick={hud.isOnline ? onExitMatch : onPause}
            title={hud.isOnline ? 'Leave Online Match' : 'Pause (Esc)'}
            className="flex h-9 w-9 items-center justify-center rounded-sm border border-white/12 bg-[#090d12]/88 text-slate-200 hover:bg-[#17202b] hover:text-white transition-colors"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Live Training Session Compact Drill Strip */}
      {hud.isTraining && onSetTrainingDrill && onResetTrainingBall && (
        <div className="pointer-events-auto self-center mt-1.5 flex flex-wrap items-center justify-center gap-1.5 rounded-sm border border-sky-400/35 bg-[#08131a]/92 px-3 py-1.5 shadow-lg">
          {([
            { id: 'free', label: 'Free Play' },
            { id: 'finishing', label: 'Finishing Targets' },
            { id: 'passing', label: 'Passing Rings' },
            { id: 'slalom', label: 'Dribble Slalom' },
          ] as const).map((d) => (
            <button
              key={d.id}
              onClick={() => onSetTrainingDrill(d.id)}
              className={`rounded-[2px] px-2.5 py-1 text-[11px] font-medium transition-colors ${
                hud.trainingDrill === d.id
                  ? 'bg-sky-400 text-[#041016] font-semibold'
                  : 'bg-[#12202a] text-slate-300 hover:text-white'
              }`}
            >
              {d.label}
            </button>
          ))}
          <button
            onClick={onResetTrainingBall}
            className="ml-1 flex items-center gap-1 rounded-[2px] border border-amber-400/45 bg-[#201809] px-2.5 py-1 text-[11px] font-semibold text-amber-300 hover:bg-[#2f230e]"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset Ball (R)</span>
          </button>
          <span className="hidden sm:inline ml-2 text-[10px] font-mono text-slate-400">
            BEST {hud.trainingBest ?? 0}
          </span>
        </div>
      )}

      {/* Collapsible Top Quick Options Drawer (Camera, Weather, AI Auto, Bot Speed) */}
      {dockOpen && (
        <div className="pointer-events-auto self-center mt-2 flex flex-wrap items-center justify-center gap-2.5 rounded-sm border border-white/15 bg-[#090d12]/94 px-4 py-2 shadow-xl">
          {hud.isBotVsBot ? (
            <>
              <button
                onClick={onToggleTakeControl}
                className="px-3 py-1 rounded-sm bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-[#04120c]"
              >
                Take Control
              </button>
              <div className="flex items-center bg-[#131a22] rounded-sm border border-white/10 p-0.5">
                {([1, 1.5, 2] as const).map((spd) => (
                  <button
                    key={spd}
                    onClick={() => onSetBotSpeed(spd)}
                    className={`px-2 py-0.5 text-[11px] font-mono font-semibold rounded-[2px] ${
                      hud.botSpeed === spd ? 'bg-sky-500 text-[#041016]' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>
              <select
                value={hud.homeStyle}
                onChange={(e) => onSetTeamStyle('home', e.target.value as PlayStyleId)}
                className="rounded-sm border border-white/15 bg-[#121922] px-2 py-1 text-[11px] text-white"
              >
                <option value="balanced">{homeClub.code}: Balanced</option>
                <option value="possession">{homeClub.code}: Possession</option>
                <option value="counter">{homeClub.code}: Counter</option>
                <option value="press">{homeClub.code}: Press</option>
              </select>
              <select
                value={hud.awayStyle}
                onChange={(e) => onSetTeamStyle('away', e.target.value as PlayStyleId)}
                className="rounded-sm border border-white/15 bg-[#121922] px-2 py-1 text-[11px] text-white"
              >
                <option value="balanced">{awayClub.code}: Balanced</option>
                <option value="possession">{awayClub.code}: Possession</option>
                <option value="counter">{awayClub.code}: Counter</option>
                <option value="press">{awayClub.code}: Press</option>
              </select>
            </>
          ) : (
            <>
              <button
                onClick={() => setPadVisible((v) => !v)}
                className="px-2.5 py-1 rounded-sm bg-[#16202a] hover:bg-[#1e2c39] text-xs font-medium text-slate-200 border border-white/10"
              >
                {padVisible ? 'Hide Pad' : 'Show Pad'}
              </button>
              <button
                onClick={onTackle}
                className="px-2.5 py-1 rounded-sm bg-[#16202a] hover:bg-[#1e2c39] text-xs font-medium text-amber-300 border border-white/10"
              >
                Slide (F)
              </button>
              {!hud.isOnline && !hud.isLocal2P && (
                <>
                  <div className="flex items-center bg-[#131a22] rounded-sm border border-white/10 p-0.5">
                    {([
                      { id: 'balanced', label: 'BAL' },
                      { id: 'possession', label: 'POS' },
                      { id: 'counter', label: 'CTR' },
                      { id: 'press', label: 'PRS' },
                    ] as const).map((gp) => (
                      <button
                        key={gp.id}
                        onClick={() => onSetTeamStyle('home', gp.id)}
                        className={`px-2 py-0.5 text-[10px] font-mono font-semibold rounded-[2px] ${
                          hud.homeStyle === gp.id ? 'bg-amber-400 text-[#181002]' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {gp.label}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={onToggleTakeControl}
                    className="px-2.5 py-1 rounded-sm bg-[#131a22] hover:bg-[#1d2733] text-xs font-medium text-sky-300 border border-sky-500/30"
                  >
                    AI Auto
                  </button>
                </>
              )}
              {hud.isOnline && (
                <button
                  onClick={onExitMatch}
                  className="px-2.5 py-1 rounded-sm bg-rose-500/20 hover:bg-rose-500/35 text-xs font-medium text-rose-200 border border-rose-500/40"
                >
                  Leave Room
                </button>
              )}
            </>
          )}

          <button
            onClick={onCycleCamera}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-sm bg-[#131a22] hover:bg-[#1d2733] text-xs font-medium text-slate-200 border border-white/10"
          >
            <Camera className="h-3.5 w-3.5 text-emerald-400" />
            <span className="capitalize">{hud.cameraPreset}</span>
          </button>

          <div className="flex items-center bg-[#131a22] rounded-sm border border-white/10 p-0.5">
            {WEATHER_OPTIONS.map((w) => {
              const Icon = w.icon;
              const active = hud.weather === w.id;
              return (
                <button
                  key={w.id}
                  onClick={() => onChangeWeather(w.id)}
                  className={`flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-[2px] ${
                    active ? 'bg-emerald-500 text-[#04120c]' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  <span className="hidden sm:inline">{w.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Collapsible Online In-Match Chat Overlay */}
      {hud.isOnline && chatOpen && onSendRoomChat && (
        <div className="pointer-events-auto self-end mt-2 w-72 max-w-[88vw] rounded-sm border border-cyan-400/45 bg-[#08131a]/92 p-2.5 shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/10 pb-1.5 mb-1.5">
            <span className="text-[10px] font-mono font-bold text-cyan-300">MATCH CHAT · {hud.roomCode}</span>
            <button onClick={() => setChatOpen(false)} className="text-slate-400 hover:text-white">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="max-h-28 overflow-y-auto space-y-1 pr-1 mb-2">
            {roomMsgs.length === 0 ? (
              <div className="text-[11px] text-slate-400">No messages yet.</div>
            ) : (
              roomMsgs.slice(-12).map((m) => (
                <div key={m.id} className="text-[11px] leading-snug">
                  <span className="font-semibold text-amber-300">{m.senderName}: </span>
                  <span className="text-white">{m.text}</span>
                </div>
              ))
            )}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const t = chatDraft.trim();
              if (!t) return;
              onSendRoomChat(t);
              setChatDraft('');
            }}
            className="flex gap-1.5"
          >
            <input
              type="text"
              maxLength={180}
              value={chatDraft}
              onChange={(e) => setChatDraft(e.target.value)}
              placeholder="Quick message..."
              className="min-w-0 flex-1 rounded-sm border border-white/20 bg-[#0d1c26] px-2 py-1 text-xs text-white focus:border-cyan-400 focus:outline-none"
            />
            <button
              type="submit"
              className="flex items-center justify-center rounded-sm bg-cyan-400 px-2.5 py-1 text-[#041016] hover:bg-cyan-300"
            >
              <Send className="h-3 w-3" />
            </button>
          </form>
        </div>
      )}

      {/* Center Dramatic Match Event Banner + Live Power Gauge */}
      <div className="flex flex-col items-center justify-center my-auto">
        {hud.bannerTitle && (
          <div
            className={`px-8 py-4 text-center border rounded-sm shadow-2xl transition-all duration-200 ${
              hud.bannerTone === 'goal'
                ? 'bg-[#08150f]/95 border-emerald-400/70'
                : hud.bannerTone === 'card'
                  ? 'bg-[#1a1308]/95 border-amber-400/70'
                  : 'bg-[#0b1016]/92 border-white/20'
            }`}
          >
            <div
              className={`font-display text-5xl sm:text-6xl font-extrabold tracking-tight leading-none ${
                hud.bannerTone === 'goal'
                  ? 'text-emerald-400'
                  : hud.bannerTone === 'card'
                    ? 'text-amber-400'
                    : 'text-white'
              }`}
            >
              {hud.bannerTitle}
            </div>
            {hud.bannerSubtitle && (
              <div className="mt-1.5 text-sm font-medium tracking-wide text-slate-200">
                {hud.bannerSubtitle}
              </div>
            )}
          </div>
        )}

        {(flickHint || hud.botActionLabel) && !hud.bannerTitle && (
          <div className="mb-2 rounded-sm border border-white/15 bg-[#090d12]/88 px-3 py-1 font-mono text-[11px] font-semibold tracking-wide text-emerald-300">
            {flickHint ?? hud.botActionLabel}
          </div>
        )}

        {/* Shot / Ground Pass Power Gauge */}
        {hud.shotCharge > 0.02 && (
          <div className="mt-2 w-52 overflow-hidden rounded-sm border border-white/25 bg-[#090d12]/90 p-1">
            <div className="flex items-center justify-between px-1 pb-1 text-[11px] font-mono text-slate-300">
              <span>{hud.chargeLabel ?? 'SHOT POWER'}</span>
              <span className="tabular-nums">{Math.round(hud.shotCharge * 100)}%</span>
            </div>
            <div className="h-2.5 w-full bg-white/10">
              <div
                className="h-full transition-all duration-75"
                style={{
                  width: `${hud.shotCharge * 100}%`,
                  background:
                    hud.shotCharge > 0.78
                      ? '#f59e0b'
                      : hud.shotCharge > 0.45
                        ? '#10b981'
                        : '#38bdf8',
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* eFootball-Style Bottom Touch/Mouse Controller Overlay */}
      {!hud.isBotVsBot && !hud.isAdminSpectator && padVisible && (
        <div className="flex items-end justify-between gap-4 pb-1">
          {/* Left Floating Virtual Joystick Zone (crisp white rounded border + mint-emerald glowing knob) */}
          <div
            ref={joyBoxRef}
            onPointerDown={handleJoyDown}
            onPointerMove={handleJoyMove}
            onPointerUp={handleJoyUp}
            onPointerCancel={handleJoyUp}
            className="hud-joy-box pointer-events-auto relative h-36 w-44 sm:h-44 sm:w-52 md:h-48 md:w-60 rounded-2xl border-[3px] border-white/80 touch-none cursor-grab active:cursor-grabbing"
            style={{
              background: 'rgba(10, 28, 16, 0.14)',
            }}
          >
            {/* Subtle guide crosshair when idle */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-20">
              <div className="h-px w-10 bg-white" />
              <div className="absolute h-10 w-px bg-white" />
            </div>

            {/* Glowing mint-emerald floating thumb knob (matches attached reference!) */}
            <div
              className="hud-joy-knob pointer-events-none absolute left-1/2 top-1/2 h-12 w-12 sm:h-14 sm:w-14 md:h-16 md:w-16 rounded-full transition-transform duration-75"
              style={{
                transform: `translate(calc(-50% + ${stickPos.x}px), calc(-50% + ${stickPos.y}px)) scale(${stickPos.active ? 1.06 : 1})`,
                background: 'radial-gradient(circle at 38% 35%, #67ffb9, #1ef29b 58%, #0ed17e 100%)',
                boxShadow: stickPos.active
                  ? '0 0 24px rgba(30, 242, 155, 0.72), 0 4px 12px rgba(0,0,0,0.35)'
                  : '0 0 14px rgba(30, 242, 155, 0.48), 0 3px 8px rgba(0,0,0,0.3)',
              }}
            />

            <div className="pointer-events-none absolute bottom-1.5 left-2.5 text-[10px] font-medium tracking-wide text-white/60">
              MOVE · DRAG
            </div>
          </div>

          {/* Right eFootball-Style Staggered 4-Button Circular Action Cluster + Switch */}
          <div className="pointer-events-auto relative flex flex-col items-end gap-2 touch-none">
            {/* Compact Skill Move & Switch Buttons */}
            <div className="flex items-center gap-1.5">
              {!hud.isOnline && onSkillMove && hud.hasBall && (
                <button
                  onClick={onSkillMove}
                  title="Skill Move Feint (V)"
                  className="px-3.5 py-1 rounded-full border border-amber-300/60 bg-[#211908]/85 text-[11px] font-semibold tracking-wide text-amber-300 hover:bg-[#33270d] transition-colors"
                >
                  Skill · V
                </button>
              )}
              <button
                onClick={onSwitch}
                title="Switch to nearest / lane defender (Q)"
                className="px-3.5 py-1 rounded-full border border-white/40 bg-[#0d1c12]/80 text-[11px] font-semibold tracking-wide text-cyan-200 hover:bg-[#16301f] transition-colors"
              >
                Switch · Q
              </button>
            </div>

            <div className="hud-action-pad relative h-40 w-52 sm:h-48 sm:w-60 md:h-52 md:w-64">
              {/* Top-Left: THROUGH (flick up/down for Lofted Through-Ball!) */}
              <button
                onPointerDown={handleThroughDown}
                onPointerUp={handleThroughUp}
                onPointerCancel={handleThroughUp}
                className="hud-action-btn group absolute left-3 top-0 flex h-[74px] w-[74px] sm:h-22 sm:w-22 md:h-24 md:w-24 items-center justify-center rounded-full border-2 border-[#a8e2a3]/65 text-white font-semibold text-xs sm:text-sm tracking-wide shadow-xl active:scale-95 transition-transform"
                style={{
                  background:
                    'radial-gradient(circle at 38% 30%, rgba(124,186,112,0.82), rgba(58,118,54,0.82) 66%, rgba(36,78,34,0.92))',
                }}
              >
                <span className="absolute inset-2 rounded-full border border-white/25" />
                {/* 4-way flick arrows matching reference */}
                <span className="absolute top-1.5 text-[8px] text-white/85">▲</span>
                <span className="absolute bottom-1.5 text-[8px] text-white/85">▼</span>
                <span className="absolute left-1.5 text-[8px] text-white/85">◀</span>
                <span className="absolute right-1.5 text-[8px] text-white/85">▶</span>
                <span className="drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">Through</span>
              </button>

              {/* Top-Right: CLEAR / SHOOT (hold for power gauge) */}
              <button
                onPointerDown={() => (hud.hasBall ? onShotStart() : onClear())}
                onPointerUp={() => (hud.hasBall ? onShotRelease() : undefined)}
                onPointerLeave={() => (hud.hasBall ? onShotRelease() : undefined)}
                className="hud-action-btn absolute right-0 -top-1 flex h-[74px] w-[74px] sm:h-22 sm:w-22 md:h-24 md:w-24 items-center justify-center rounded-full border-2 border-[#a8e2a3]/65 text-white font-semibold text-xs sm:text-sm tracking-wide shadow-xl active:scale-95 transition-transform"
                style={{
                  background: hud.hasBall
                    ? 'radial-gradient(circle at 38% 30%, rgba(251,191,36,0.82), rgba(217,119,6,0.84) 66%, rgba(146,64,14,0.92))'
                    : 'radial-gradient(circle at 38% 30%, rgba(124,186,112,0.82), rgba(58,118,54,0.82) 66%, rgba(36,78,34,0.92))',
                }}
              >
                <span className="absolute inset-2 rounded-full border border-white/25" />
                <span className="drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
                  {hud.hasBall ? 'Shoot' : 'Clear'}
                </span>
              </button>

              {/* Bottom-Left: PASS (hold for power gauge, flick up/down for Lofted Pass!) */}
              <button
                onPointerDown={handlePassDown}
                onPointerUp={handlePassUp}
                onPointerCancel={handlePassUp}
                className="hud-action-btn absolute left-0 bottom-0 flex h-[74px] w-[74px] sm:h-22 sm:w-22 md:h-24 md:w-24 items-center justify-center rounded-full border-2 border-[#a8e2a3]/65 text-white font-semibold text-xs sm:text-sm tracking-wide shadow-xl active:scale-95 transition-transform"
                style={{
                  background:
                    'radial-gradient(circle at 38% 30%, rgba(124,186,112,0.82), rgba(58,118,54,0.82) 66%, rgba(36,78,34,0.92))',
                }}
              >
                <span className="absolute inset-2 rounded-full border border-white/25" />
                <span className="absolute top-1.5 text-[8px] text-white/85">▲</span>
                <span className="absolute bottom-1.5 text-[8px] text-white/85">▼</span>
                <span className="absolute left-1.5 text-[8px] text-white/85">◀</span>
                <span className="absolute right-1.5 text-[8px] text-white/85">▶</span>
                <span className="drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">Pass</span>
              </button>

              {/* Bottom-Right: DASH (hold to sprint / press-dash) */}
              <button
                onPointerDown={() => onDash(true)}
                onPointerUp={() => onDash(false)}
                onPointerLeave={() => onDash(false)}
                onPointerCancel={() => onDash(false)}
                className="hud-action-btn absolute right-1 bottom-0 flex h-[74px] w-[74px] sm:h-22 sm:w-22 md:h-24 md:w-24 items-center justify-center rounded-full border-2 border-[#a8e2a3]/65 text-white font-semibold text-xs sm:text-sm tracking-wide shadow-xl active:scale-95 transition-transform"
                style={{
                  background:
                    'radial-gradient(circle at 38% 30%, rgba(124,186,112,0.82), rgba(58,118,54,0.82) 66%, rgba(36,78,34,0.92))',
                }}
              >
                <span className="absolute inset-2 rounded-full border border-white/25" />
                <span className="drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">Dash</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live Admin Intervention Bar (when watching as admin spectator OR playing online as admin) */}
      {adminToken && hud.isOnline && onAdminMatchAction && (hud.isAdminSpectator || dockOpen) && (
        <div className="pointer-events-auto self-center flex flex-wrap items-center justify-center gap-1.5 rounded-sm border border-amber-400/60 bg-[#190a0e]/94 px-3 py-2 shadow-2xl">
          <span className="flex items-center gap-1 pr-1 font-mono text-[10px] font-extrabold text-amber-300">
            <Crown className="h-3.5 w-3.5" />
            <span>{hud.isAdminSpectator ? 'LIVE ADMIN FEED' : 'ADMIN'}</span>
          </span>
          <button
            onClick={() => onAdminMatchAction('goal_home')}
            className="rounded-sm border border-emerald-400/50 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/25"
          >
            +1 Home
          </button>
          <button
            onClick={() => onAdminMatchAction('goal_away')}
            className="rounded-sm border border-sky-400/50 bg-sky-500/15 px-2.5 py-1 text-[11px] font-bold text-sky-200 hover:bg-sky-500/25"
          >
            +1 Away
          </button>
          <button
            onClick={() => onAdminMatchAction('reset_ball')}
            className="rounded-sm border border-white/18 bg-white/8 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/15"
          >
            Reset Ball
          </button>
          <button
            onClick={() => onAdminMatchAction('end_match')}
            className="rounded-sm border border-amber-400/45 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25"
          >
            End Match
          </button>
          <button
            onClick={onCycleCamera}
            className="flex items-center gap-1 rounded-sm border border-white/15 bg-[#121922] px-2.5 py-1 text-[11px] font-medium text-slate-200"
          >
            <Camera className="h-3 w-3 text-emerald-400" />
            <span className="capitalize">{hud.cameraPreset}</span>
          </button>
          <button
            onClick={onExitMatch}
            className="rounded-sm border border-rose-400/50 bg-rose-500/20 px-2.5 py-1 text-[11px] font-bold text-rose-200 hover:bg-rose-500/35"
          >
            Exit
          </button>
        </div>
      )}

      {/* Bot Mode Quick Bottom Controls Bar */}
      {hud.isBotVsBot && (
        <div className="pointer-events-auto self-center flex flex-wrap items-center gap-2 rounded-sm border border-white/15 bg-[#090d12]/90 px-4 py-2">
          <button
            onClick={onToggleTakeControl}
            className="px-3.5 py-1.5 rounded-sm bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-[#04120c]"
          >
            Take Control
          </button>
          <div className="flex items-center bg-[#131a22] rounded-sm border border-white/10 p-0.5">
            {([1, 1.5, 2] as const).map((spd) => (
              <button
                key={spd}
                onClick={() => onSetBotSpeed(spd)}
                className={`px-2 py-1 text-[11px] font-mono font-semibold rounded-[2px] ${
                  hud.botSpeed === spd ? 'bg-sky-500 text-[#041016]' : 'text-slate-400 hover:text-white'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>
          <button
            onClick={onCycleCamera}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-sm bg-[#131a22] hover:bg-[#1d2733] text-xs font-medium text-slate-200 border border-white/10"
          >
            <Camera className="h-3.5 w-3.5 text-emerald-400" />
            <span className="capitalize">{hud.cameraPreset}</span>
          </button>
        </div>
      )}

      {/* Pause Overlay Modal */}
      {hud.phase === 'paused' && (
        <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-black/75 p-4">
          <div className="hud-pause-card w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-sm border border-white/15 bg-[#0c1117] p-6 sm:p-8 shadow-2xl">
            <div className="text-xs font-mono text-emerald-400 tracking-wider">MATCH PAUSED</div>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-white">
              {homeClub.shortName} {hud.homeScore} – {hud.awayScore} {awayClub.shortName}
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Minute {Math.min(90, mins)}&apos; · Possession {hud.homePossession}% / {100 - hud.homePossession}%
            </p>

            <div className="hud-pause-controls mt-5 space-y-2 border-t border-white/10 pt-4 text-xs text-slate-300">
              <div className="flex justify-between">
                <span>Move / Aim Curl</span>
                <span className="font-mono text-white">Left Stick or WASD</span>
              </div>
              <div className="flex justify-between">
                <span>Dash / Sprint</span>
                <span className="font-mono text-white">Hold Dash / Shift</span>
              </div>
              <div className="flex justify-between">
                <span>Ground / Lofted Pass</span>
                <span className="font-mono text-white">Tap or Flick Pass / E, U</span>
              </div>
              <div className="flex justify-between">
                <span>Through / Lofted Through</span>
                <span className="font-mono text-white">Tap or Flick Through</span>
              </div>
              <div className="flex justify-between">
                <span>Shoot / Clear (Power)</span>
                <span className="font-mono text-white">Hold Shoot / Space</span>
              </div>
              <div className="flex justify-between">
                <span>Switch Defender (Lane)</span>
                <span className="font-mono text-white">Switch / Q</span>
              </div>
            </div>

            <div className="mt-7 flex items-center gap-3">
              <button
                onClick={onResume}
                className="flex-1 rounded-sm bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-[#04120c] hover:bg-emerald-400 transition-colors"
              >
                Resume Match
              </button>
              <button
                onClick={onExitMatch}
                className="rounded-sm border border-white/15 bg-[#161e27] px-5 py-2.5 text-sm font-medium text-slate-200 hover:bg-[#1f2a37] transition-colors"
              >
                Quit Match
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
