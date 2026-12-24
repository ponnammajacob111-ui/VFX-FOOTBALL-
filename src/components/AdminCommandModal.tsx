import { useEffect, useState } from 'react';
import { apiUrl } from '../utils/apiBase';
import {
  Crown,
  Eye,
  Flame,
  KeyRound,
  LogOut,
  Megaphone,
  Radio,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
  Trophy,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import {
  grantAdminVault,
  resetAdminCooldowns,
  unlockAllAdminCards,
  unlockAllAdminEvents,
  type FC27State,
} from '../game/fc27Store';
import type { NetRoomSummary } from '../game/netTypes';
import { WORLD_STADIUMS } from '../game/stadiums';

interface AdminCommandModalProps {
  adminToken: string | null;
  setupMode?: boolean;
  fc27: FC27State;
  rooms: NetRoomSummary[];
  currentStadiumId: string;
  onRefreshRooms: () => void;
  onConnectRoom: (code: string, mode: 'spectator' | 'home' | 'away') => void;
  onMatchAction: (
    code: string,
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
  onBroadcast: (text: string) => void;
  onUpdateFc27: (next: FC27State) => void;
  onTriggerSurprise: () => void;
  onSwitchLobbyStadium: (stadiumId: string) => void;
  onAdminActivated: (token: string) => void;
  onLogout: () => void;
  onClose: () => void;
}

type AdminTab = 'matches' | 'access' | 'broadcast';

export function AdminCommandModal({
  adminToken,
  setupMode = false,
  fc27,
  rooms,
  currentStadiumId,
  onRefreshRooms,
  onConnectRoom,
  onMatchAction,
  onBroadcast,
  onUpdateFc27,
  onTriggerSurprise,
  onSwitchLobbyStadium,
  onAdminActivated,
  onLogout,
  onClose,
}: AdminCommandModalProps) {
  const [tab, setTab] = useState<AdminTab>('matches');
  const [broadcastText, setBroadcastText] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [setupCode, setSetupCode] = useState('');
  const [setupBusy, setSetupBusy] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (adminToken) {
      onRefreshRooms();
    }
  }, [adminToken, onRefreshRooms]);

  const showFeedback = (text: string, ok = true) => {
    setFeedback({ ok, text });
  };

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = setupCode.trim().toUpperCase();
    if (code.length < 6) {
      showFeedback('Use 6–32 letters, numbers, dashes, or underscores.', false);
      return;
    }
    setSetupBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(apiUrl('/api/admin/setup-code'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const data = (await res.json()) as { ok?: boolean; token?: string; message?: string };
      if (!res.ok || !data.ok || !data.token) {
        showFeedback(data.message || 'Could not register admin code.', false);
        return;
      }
      setSetupCode('');
      onAdminActivated(data.token);
    } catch {
      showFeedback('Network error while contacting server.', false);
    } finally {
      setSetupBusy(false);
    }
  };

  if (!adminToken || setupMode) {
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
          aria-label="One-Time Admin Code Setup"
          className="flex w-full max-w-md flex-col overflow-hidden rounded-md border border-amber-400/55 bg-[#120b0d] shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-amber-400/20 bg-[#1a0d11] px-5 py-3.5">
            <div className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-amber-300" />
              <h2 className="font-display text-2xl font-extrabold text-white leading-none">
                Admin Code Setup
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-sm border border-white/15 bg-white/5 p-1.5 text-slate-300 hover:bg-white/12 hover:text-white"
              aria-label="Close admin setup"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <form onSubmit={(e) => void handleSetupSubmit(e)} className="space-y-4 p-5">
            <p className="text-xs leading-relaxed text-slate-300">
              No <span className="font-mono text-amber-300">ADMIN_PROMO_CODE</span> secret is set on this server yet. Claim your private admin code once below — it is hashed on the server and never shown again. For production sharing, set <span className="font-mono text-amber-300">ADMIN_PROMO_CODE</span> in Settings &gt; Secrets.
            </p>
            <div>
              <label className="mb-1.5 block text-[11px] font-mono uppercase tracking-wider text-amber-200">
                Choose Admin Promo Code
              </label>
              <input
                type="password"
                value={setupCode}
                onChange={(e) => setSetupCode(e.target.value)}
                minLength={6}
                maxLength={32}
                placeholder="Min 6 chars (A-Z, 0-9, -, _)"
                autoComplete="new-password"
                className="w-full rounded-sm border border-amber-400/40 bg-[#0b0708] px-3.5 py-2.5 font-mono text-sm text-white focus:border-amber-300 focus:outline-none"
              />
            </div>
            {feedback && (
              <div
                className={`rounded-sm border px-3 py-2 text-xs ${
                  feedback.ok
                    ? 'border-emerald-400/45 bg-emerald-500/12 text-emerald-200'
                    : 'border-rose-400/45 bg-rose-500/12 text-rose-200'
                }`}
              >
                {feedback.text}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-sm border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={setupBusy || setupCode.trim().length < 6}
                className="rounded-sm bg-gradient-to-r from-amber-400 to-rose-500 px-5 py-2 text-xs font-extrabold text-[#160709] hover:brightness-110 disabled:opacity-45"
              >
                {setupBusy ? 'Saving...' : 'Claim & Activate'}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/84 p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Admin Command Console"
        className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-md border border-amber-400/60 bg-[#10090b] shadow-2xl"
      >
        {/* Header */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-amber-400/25 bg-gradient-to-r from-[#290c13] via-[#1c0f12] to-[#261a06] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-sm border border-amber-300/70 bg-amber-400/15">
              <Crown className="h-5 w-5 text-amber-300" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-extrabold tracking-wide text-white leading-none">
                Admin Command Console
              </h2>
              <div className="mt-0.5 text-[10px] font-mono uppercase tracking-widest text-amber-300">
                Full Game Access · Live Online Match Control
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onLogout}
              className="flex items-center gap-1 rounded-sm border border-rose-400/50 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Exit Admin</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1 rounded-sm border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/12"
              aria-label="Close admin console"
            >
              <X className="h-4 w-4" />
              <span>Close</span>
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#160b0e] px-5 py-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTab('matches')}
              className={`flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-bold transition-colors ${
                tab === 'matches'
                  ? 'bg-gradient-to-r from-amber-400 to-rose-500 text-[#160709]'
                  : 'bg-white/5 text-slate-300 hover:text-white'
              }`}
            >
              <Radio className="h-3.5 w-3.5" />
              <span>Live Matches ({rooms.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('access')}
              className={`flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-bold transition-colors ${
                tab === 'access'
                  ? 'bg-gradient-to-r from-amber-400 to-rose-500 text-[#160709]'
                  : 'bg-white/5 text-slate-300 hover:text-white'
              }`}
            >
              <Unlock className="h-3.5 w-3.5" />
              <span>All Access</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('broadcast')}
              className={`flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-bold transition-colors ${
                tab === 'broadcast'
                  ? 'bg-gradient-to-r from-amber-400 to-rose-500 text-[#160709]'
                  : 'bg-white/5 text-slate-300 hover:text-white'
              }`}
            >
              <Megaphone className="h-3.5 w-3.5" />
              <span>Broadcast</span>
            </button>
          </div>

          {tab === 'matches' && (
            <button
              type="button"
              onClick={() => {
                onRefreshRooms();
                showFeedback('Live rooms list refreshed.');
              }}
              className="flex items-center gap-1 rounded-sm border border-amber-400/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/20"
            >
              <RefreshCw className="h-3 w-3" />
              <span>Refresh</span>
            </button>
          )}
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`mx-5 mt-3 shrink-0 flex items-center justify-between rounded-sm border px-3 py-2 text-xs ${
              feedback.ok
                ? 'border-emerald-400/45 bg-emerald-500/12 text-emerald-200'
                : 'border-rose-400/45 bg-rose-500/12 text-rose-200'
            }`}
          >
            <span>{feedback.text}</span>
            <button onClick={() => setFeedback(null)} className="text-current opacity-70 hover:opacity-100">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'matches' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-300">
                Connect directly to any active online lobby or live match as a hidden spectator, take over the Home or Away slot, or intervene in real time.
              </p>

              {rooms.length === 0 ? (
                <div className="rounded-sm border border-white/10 bg-[#180e11] px-6 py-12 text-center">
                  <Users className="mx-auto h-9 w-9 text-amber-400/60" />
                  <div className="mt-2 font-display text-2xl font-bold text-white">
                    No Online Rooms Active Right Now
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    As soon as any player creates a room or plays online, it appears here instantly.
                  </p>
                </div>
              ) : (
                rooms.map((r) => {
                  const statusLabel = r.inProgress || r.status === 'playing' ? 'LIVE' : r.status === 'finished' ? 'FT' : 'LOBBY';
                  const mins = Math.floor(r.clock ?? 0);
                  return (
                    <div
                      key={r.code}
                      className="rounded-sm border border-amber-400/35 bg-[#190e11] p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`rounded-sm px-2 py-0.5 font-mono text-[10px] font-extrabold ${
                              statusLabel === 'LIVE'
                                ? 'bg-rose-500 text-white'
                                : statusLabel === 'FT'
                                  ? 'bg-slate-600 text-white'
                                  : 'bg-amber-400 text-[#181002]'
                            }`}
                          >
                            {statusLabel}
                          </span>
                          <span className="font-mono text-sm font-extrabold text-amber-300 tracking-wider">
                            {r.code}
                          </span>
                          <span className="text-xs font-semibold text-white">
                            {r.hostName} vs {r.awayName || 'Open Slot'}
                          </span>
                        </div>

                        <div className="flex items-center gap-3 font-mono text-xs text-slate-300">
                          {(r.inProgress || r.status === 'playing' || r.status === 'finished') && (
                            <span className="rounded-sm bg-black/45 px-2 py-0.5 font-bold text-white">
                              {r.homeScore ?? 0} – {r.awayScore ?? 0} · {mins}&apos;
                            </span>
                          )}
                          <span>{r.players}/2 players</span>
                          <span>{r.spectators ?? 0} watching</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onConnectRoom(r.code, 'spectator')}
                          className="flex items-center gap-1 rounded-sm bg-amber-400 px-3 py-1.5 text-xs font-bold text-[#181002] hover:bg-amber-300"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Watch Live</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onConnectRoom(r.code, 'home')}
                          className="rounded-sm border border-emerald-400/50 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
                        >
                          Take Home Slot
                        </button>
                        <button
                          type="button"
                          onClick={() => onConnectRoom(r.code, 'away')}
                          className="rounded-sm border border-sky-400/50 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25"
                        >
                          Take Away Slot
                        </button>

                        <span className="mx-1 hidden sm:inline text-white/15">|</span>

                        <button
                          type="button"
                          onClick={() => {
                            onMatchAction(r.code, 'goal_home');
                            showFeedback(`Awarded +1 Home goal in room ${r.code}.`);
                          }}
                          className="rounded-sm border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-white/12"
                        >
                          +1 Home
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onMatchAction(r.code, 'goal_away');
                            showFeedback(`Awarded +1 Away goal in room ${r.code}.`);
                          }}
                          className="rounded-sm border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-white/12"
                        >
                          +1 Away
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onMatchAction(r.code, 'reset_ball');
                            showFeedback(`Reset ball in room ${r.code}.`);
                          }}
                          className="flex items-center gap-1 rounded-sm border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-white/12"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Reset</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onMatchAction(r.code, 'end_match');
                            showFeedback(`Ended match in room ${r.code}.`);
                          }}
                          className="rounded-sm border border-amber-400/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/20"
                        >
                          End Match
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onMatchAction(r.code, 'close_room');
                            showFeedback(`Closed room ${r.code}.`);
                          }}
                          className="flex items-center gap-1 rounded-sm border border-rose-400/45 bg-rose-500/12 px-2.5 py-1.5 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/25"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Close Room</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'access' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onUpdateFc27(grantAdminVault(fc27));
                    showFeedback('Added +1,000,000 Coins, +50,000 Credits & +10,000 Gems!');
                  }}
                  className="flex items-start gap-3 rounded-sm border border-amber-400/50 bg-[#1e1408] p-4 text-left hover:bg-[#2a1d0b] transition-colors"
                >
                  <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
                  <div>
                    <div className="font-display text-xl font-bold text-white leading-none">
                      Admin Treasury Vault
                    </div>
                    <div className="mt-1 text-xs text-slate-300">
                      +1,000,000 Coins · +50,000 Credits · +10,000 Gems
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onUpdateFc27(unlockAllAdminCards(fc27));
                    showFeedback('All Superstar & ICON cards unlocked and maxed to Rank 30!');
                  }}
                  className="flex items-start gap-3 rounded-sm border border-rose-400/50 bg-[#210d12] p-4 text-left hover:bg-[#2e1219] transition-colors"
                >
                  <Crown className="mt-0.5 h-5 w-5 shrink-0 text-rose-300" />
                  <div>
                    <div className="font-display text-xl font-bold text-white leading-none">
                      Unlock All Cards (Rank 30)
                    </div>
                    <div className="mt-1 text-xs text-slate-300">
                      Own every card in the game with maximum rank upgrade.
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onUpdateFc27(unlockAllAdminEvents(fc27));
                    showFeedback('All Christmas Era & Legends Cup stages unlocked & cleared!');
                  }}
                  className="flex items-start gap-3 rounded-sm border border-emerald-400/45 bg-[#0c1d16] p-4 text-left hover:bg-[#11291f] transition-colors"
                >
                  <Trophy className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />
                  <div>
                    <div className="font-display text-xl font-bold text-white leading-none">
                      Unlock All Event Stages
                    </div>
                    <div className="mt-1 text-xs text-slate-300">
                      Complete all 10 stages across Christmas Era 2026 &amp; Legends Cup 2027.
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onUpdateFc27(resetAdminCooldowns(fc27));
                    showFeedback('Daily promo code & weekly surprise drop limits reset!');
                  }}
                  className="flex items-start gap-3 rounded-sm border border-cyan-400/45 bg-[#0b1921] p-4 text-left hover:bg-[#112531] transition-colors"
                >
                  <Flame className="mt-0.5 h-5 w-5 shrink-0 text-cyan-300" />
                  <div>
                    <div className="font-display text-xl font-bold text-white leading-none">
                      Reset Cooldowns &amp; Limits
                    </div>
                    <div className="mt-1 text-xs text-slate-300">
                      Clears daily promo code &amp; weekly surprise popup limits.
                    </div>
                  </div>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-amber-400/30 bg-[#1a0f12] p-4">
                <div>
                  <div className="text-xs font-bold text-amber-200">Instant Surprise Drop Popup</div>
                  <div className="text-[11px] text-slate-400">
                    Reset cooldown and fire a surprise drop popup right now.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateFc27(resetAdminCooldowns(fc27));
                    onClose();
                    onTriggerSurprise();
                  }}
                  className="rounded-sm bg-amber-400 px-4 py-2 text-xs font-bold text-[#181002] hover:bg-amber-300"
                >
                  Trigger Drop Now
                </button>
              </div>

              <div>
                <div className="mb-2 text-xs font-mono uppercase tracking-wider text-amber-300">
                  Instant Lobby Stadium Switcher ({WORLD_STADIUMS.length} Arenas)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {WORLD_STADIUMS.map((st) => {
                    const active = st.id === currentStadiumId;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          onSwitchLobbyStadium(st.id);
                          showFeedback(`Lobby arena switched to ${st.name}.`);
                        }}
                        className={`rounded-sm border px-2.5 py-2 text-left text-[11px] transition-colors ${
                          active
                            ? 'border-amber-300 bg-amber-400/20 text-white font-bold'
                            : 'border-white/10 bg-[#170e10] text-slate-300 hover:border-amber-400/45 hover:text-white'
                        }`}
                      >
                        <div className="truncate">{st.name}</div>
                        <div className="text-[9px] font-mono text-slate-400 truncate">{st.city}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'broadcast' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const clean = broadcastText.trim();
                if (!clean) return;
                onBroadcast(clean);
                setBroadcastText('');
                showFeedback('Global ADMIN broadcast sent to all connected players!');
              }}
              className="space-y-4"
            >
              <div className="flex items-start gap-2.5 rounded-sm border border-amber-400/35 bg-[#1b1008] p-3.5 text-xs text-amber-100">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <span>
                  Broadcasts appear in the global lobby chat and as an alert banner for every player currently connected online.
                </span>
              </div>
              <textarea
                rows={4}
                maxLength={220}
                value={broadcastText}
                onChange={(e) => setBroadcastText(e.target.value)}
                placeholder="Write a global announcement (e.g. Tournament finals starting in 5 minutes!)"
                className="w-full rounded-sm border border-amber-400/40 bg-[#0b0708] p-3 text-sm text-white focus:border-amber-300 focus:outline-none"
              />
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] text-slate-400">
                  {broadcastText.length}/220 chars
                </span>
                <button
                  type="submit"
                  disabled={!broadcastText.trim()}
                  className="flex items-center gap-1.5 rounded-sm bg-gradient-to-r from-amber-400 to-rose-500 px-5 py-2.5 text-xs font-extrabold text-[#160709] hover:brightness-110 disabled:opacity-45"
                >
                  <Megaphone className="h-3.5 w-3.5" />
                  <span>Send Broadcast</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
