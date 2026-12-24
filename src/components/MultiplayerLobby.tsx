import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Gamepad2,
  Globe,
  MessageSquare,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Play,
  RefreshCw,
  Send,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { getClubRating } from '../game/data';
import type { NetChatMessage, NetRoomInfo, NetRoomSummary } from '../game/netTypes';
import type { VoiceStateSnapshot } from '../game/voiceChat';
import type { Club, WeatherMode } from '../game/types';
import { ClubCrest } from './ClubCrest';

interface MultiplayerLobbyProps {
  clubs: Club[];
  wsStatus: 'connecting' | 'connected' | 'disconnected';
  room: NetRoomInfo | null;
  openRooms: NetRoomSummary[];
  errorMsg: string | null;
  onClearError: () => void;
  onRefreshRooms: () => void;
  onCreateRoom: (
    playerName: string,
    homeClubId: string,
    formation: '4-3-3' | '2-3-1',
    weather: WeatherMode,
    durationSeconds: number,
  ) => void;
  onJoinRoom: (code: string, playerName: string, awayClubId: string) => void;
  onUpdateRoom: (patch: {
    homeClubId?: string;
    awayClubId?: string;
    formation?: '4-3-3' | '2-3-1';
    weather?: WeatherMode;
    durationSeconds?: number;
  }) => void;
  onStartOnlineMatch: () => void;
  onLeaveRoom: () => void;
  onStartLocal2P: (
    homeClubId: string,
    awayClubId: string,
    formation: '4-3-3' | '2-3-1',
    weather: WeatherMode,
    durationSeconds: number,
  ) => void;
  voiceState: VoiceStateSnapshot;
  onJoinVoice: () => void;
  onToggleVoiceMute: () => void;
  onLeaveVoice: () => void;
  roomMsgs?: NetChatMessage[];
  onSendRoomChat?: (text: string, senderName: string) => void;
  onBack: () => void;
}

export function MultiplayerLobby({
  clubs,
  wsStatus,
  room,
  openRooms,
  errorMsg,
  onClearError,
  onRefreshRooms,
  onCreateRoom,
  onJoinRoom,
  onUpdateRoom,
  onStartOnlineMatch,
  onLeaveRoom,
  onStartLocal2P,
  voiceState,
  onJoinVoice,
  onToggleVoiceMute,
  onLeaveVoice,
  roomMsgs = [],
  onSendRoomChat,
  onBack,
}: MultiplayerLobbyProps) {
  const [tab, setTab] = useState<'online' | 'local'>('online');
  const [playerName, setPlayerName] = useState('Player 1');
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [chatDraft, setChatDraft] = useState('');

  // Shared create / local defaults
  const [homeClubId, setHomeClubId] = useState(clubs[0].id);
  const [awayClubId, setAwayClubId] = useState(clubs[2]?.id ?? clubs[1].id);
  const [formation, setFormation] = useState<'4-3-3' | '2-3-1'>('4-3-3');
  const [weather, setWeather] = useState<WeatherMode>('night');
  const [minutes, setMinutes] = useState(6);

  useEffect(() => {
    if (tab === 'online' && !room) {
      onRefreshRooms();
    }
  }, [tab, room, onRefreshRooms]);

  const handleCopyCode = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard fallback not critical
    }
  };

  const homeClub = clubs.find((c) => c.id === (room ? room.homeClubId : homeClubId)) ?? clubs[0];
  const awayClub = clubs.find((c) => c.id === (room ? room.awayClubId : awayClubId)) ?? clubs[1];
  const bothReady = Boolean(room?.homePlayer?.connected && room?.awayPlayer?.connected);

  return (
    <div className="fixed inset-0 z-30 overflow-y-auto bg-[#080b0e] px-6 py-8">
      <div className="mx-auto max-w-5xl">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <button
            onClick={() => {
              if (room) onLeaveRoom();
              onBack();
            }}
            className="flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Menu</span>
          </button>

          {tab === 'online' && (
            <div
              className={`flex items-center gap-1.5 rounded-sm border px-3 py-1 text-xs font-mono ${
                wsStatus === 'connected'
                  ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300'
                  : wsStatus === 'connecting'
                    ? 'border-amber-400/40 bg-amber-500/12 text-amber-300'
                    : 'border-rose-500/40 bg-rose-500/12 text-rose-300'
              }`}
            >
              {wsStatus === 'connected' ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              <span className="capitalize">{wsStatus === 'disconnected' ? 'Reconnecting' : wsStatus}</span>
            </div>
          )}
        </div>

        <h1 className="font-display text-5xl font-extrabold text-white">Multiplayer</h1>
        <p className="mt-1 text-sm text-slate-400">
          Challenge a friend live online with room codes or share one keyboard in Local 2-Player mode.
        </p>

        {/* Mode Tabs */}
        {!room && (
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              onClick={() => {
                setTab('online');
                onClearError();
              }}
              className={`flex items-center gap-3.5 rounded-sm border p-4 text-left transition-colors ${
                tab === 'online'
                  ? 'border-emerald-400 bg-emerald-500/12 text-white'
                  : 'border-white/10 bg-[#0d1218] text-slate-300 hover:border-white/25'
              }`}
            >
              <Globe className={`h-6 w-6 shrink-0 ${tab === 'online' ? 'text-emerald-400' : 'text-slate-400'}`} />
              <div>
                <div className="font-display text-2xl font-bold leading-none">Online 1v1</div>
                <div className="mt-1 text-xs text-slate-400">
                  Real-time WebSocket match room with shareable 5-letter code.
                </div>
              </div>
            </button>

            <button
              onClick={() => {
                setTab('local');
                onClearError();
              }}
              className={`flex items-center gap-3.5 rounded-sm border p-4 text-left transition-colors ${
                tab === 'local'
                  ? 'border-sky-400 bg-sky-500/12 text-white'
                  : 'border-white/10 bg-[#0d1218] text-slate-300 hover:border-white/25'
              }`}
            >
              <Gamepad2 className={`h-6 w-6 shrink-0 ${tab === 'local' ? 'text-sky-400' : 'text-slate-400'}`} />
              <div>
                <div className="font-display text-2xl font-bold leading-none">Local 2-Player</div>
                <div className="mt-1 text-xs text-slate-400">
                  Head-to-head on the same device: WASD vs Arrow Keys.
                </div>
              </div>
            </button>
          </div>
        )}

        {/* Inline Error Notice */}
        {errorMsg && (
          <div className="mt-5 flex items-center justify-between gap-3 rounded-sm border border-rose-500/40 bg-rose-500/12 px-4 py-2.5 text-xs text-rose-200">
            <span>{errorMsg}</span>
            <button onClick={onClearError} className="text-rose-300 hover:text-white font-semibold">
              Dismiss
            </button>
          </div>
        )}

        {/* ONLINE: ACTIVE ROOM LOBBY */}
        {room && (
          <div className="mt-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-sm border border-emerald-500/40 bg-[#0c1612] p-5">
              <div>
                <div className="text-xs font-mono text-emerald-400 tracking-wider">ROOM CODE</div>
                <div className="mt-1 flex items-center gap-3">
                  <span className="font-mono text-4xl font-extrabold tracking-[0.22em] text-white">
                    {room.code}
                  </span>
                  <button
                    onClick={handleCopyCode}
                    className="flex items-center gap-1.5 rounded-sm border border-white/15 bg-[#12221c] px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-[#193027] transition-colors"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <p className="mt-1.5 text-xs text-slate-400">
                  Share this code with your opponent or open another tab to join the match.
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                {room.role === 'home' ? (
                  <button
                    disabled={!bothReady}
                    onClick={onStartOnlineMatch}
                    className="flex items-center gap-2 rounded-sm bg-emerald-500 px-6 py-3 text-sm font-semibold text-[#04120c] hover:bg-emerald-400 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>{bothReady ? 'Kick Off Match' : 'Waiting for Opponent...'}</span>
                  </button>
                ) : (
                  <div className="rounded-sm border border-sky-400/35 bg-sky-500/10 px-4 py-2.5 text-xs font-medium text-sky-200">
                    Waiting for host to kick off...
                  </div>
                )}

                <button
                  onClick={onLeaveRoom}
                  className="rounded-sm border border-white/15 bg-[#141b24] px-4 py-3 text-xs font-medium text-slate-200 hover:bg-[#1f2936]"
                >
                  Leave Room
                </button>
              </div>
            </div>

            {/* Live WebRTC Voice Call Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-cyan-500/35 bg-[#081720] px-4 py-3">
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                    voiceState.status === 'connected'
                      ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                      : voiceState.status === 'connecting'
                        ? 'bg-amber-400 animate-pulse'
                        : voiceState.remoteJoined
                          ? 'bg-cyan-400 animate-pulse'
                          : 'bg-slate-600'
                  }`}
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-white">
                    <span>Voice Call</span>
                    {voiceState.status === 'connected' && (
                      <span className="font-mono text-[10px] text-emerald-300">LIVE</span>
                    )}
                    {voiceState.localSpeaking && (
                      <span className="rounded-[2px] bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[9px] text-emerald-300">
                        YOU TALKING
                      </span>
                    )}
                    {voiceState.remoteSpeaking && (
                      <span className="rounded-[2px] bg-sky-500/20 px-1.5 py-0.5 font-mono text-[9px] text-sky-300">
                        OPPONENT TALKING
                      </span>
                    )}
                    {voiceState.remoteJoined && voiceState.remoteMuted && voiceState.status === 'connected' && (
                      <span className="font-mono text-[10px] text-slate-400">Opponent muted</span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {voiceState.errorMsg
                      ? voiceState.errorMsg
                      : voiceState.status === 'connected'
                        ? 'Encrypted peer-to-peer audio active across lobby & match.'
                        : voiceState.status === 'connecting'
                          ? 'Waiting for opponent to join voice call...'
                          : voiceState.remoteJoined
                            ? 'Opponent started voice call — tap Join Call!'
                            : 'Start a live voice call with your opponent (continues in-match).'}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {voiceState.status === 'off' || voiceState.status === 'error' ? (
                  <button
                    onClick={onJoinVoice}
                    className="flex items-center gap-1.5 rounded-sm bg-cyan-400 px-3.5 py-2 text-xs font-bold text-[#041016] hover:bg-cyan-300 transition-colors"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>{voiceState.remoteJoined ? 'Join Voice Call' : 'Start Voice Call'}</span>
                  </button>
                ) : (
                  <>
                    <button
                      onClick={onToggleVoiceMute}
                      className={`flex items-center gap-1.5 rounded-sm border px-3 py-2 text-xs font-semibold transition-colors ${
                        voiceState.micMuted
                          ? 'border-rose-400/60 bg-rose-500/20 text-rose-200'
                          : 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                      }`}
                    >
                      {voiceState.micMuted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                      <span>{voiceState.micMuted ? 'Mic Off' : 'Mic On'}</span>
                    </button>
                    <button
                      onClick={onLeaveVoice}
                      className="flex items-center gap-1.5 rounded-sm border border-rose-500/45 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
                    >
                      <PhoneOff className="h-3.5 w-3.5" />
                      <span>End</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Player Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Home Player Card */}
              <div className="rounded-sm border border-white/12 bg-[#0d1218] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${
                        room.homePlayer?.connected ? 'bg-emerald-400' : 'bg-slate-600'
                      }`}
                    />
                    <span className="text-xs font-semibold text-emerald-400">
                      HOME (HOST) {room.role === 'home' ? '· YOU' : ''}
                    </span>
                  </div>
                  <span className="text-xs font-mono text-white">{room.homePlayer?.name ?? 'Open'}</span>
                </div>

                <div className="flex items-center gap-3 rounded-sm border border-white/10 bg-[#121821] p-3">
                  <ClubCrest club={homeClub} size={42} />
                  <div>
                    <div className="font-display text-2xl font-bold text-white leading-tight">
                      {homeClub.name}
                    </div>
                    <div className="text-xs font-mono text-slate-400">OVR {getClubRating(homeClub)}</div>
                  </div>
                </div>

                {room.role === 'home' && (
                  <div className="grid grid-cols-2 gap-1.5 max-h-40 overflow-y-auto pr-1">
                    {clubs.map((c) => (
                      <button
                        key={c.id}
                        disabled={c.id === room.awayClubId}
                        onClick={() => onUpdateRoom({ homeClubId: c.id })}
                        className={`flex items-center gap-2 rounded-sm border p-1.5 text-left text-xs transition-colors disabled:opacity-30 ${
                          room.homeClubId === c.id
                            ? 'border-emerald-400 bg-emerald-500/12 text-white'
                            : 'border-white/10 bg-[#121821] text-slate-300'
                        }`}
                      >
                        <ClubCrest club={c} size={20} />
                        <span className="truncate">{c.shortName}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Away Player Card */}
              <div className="rounded-sm border border-white/12 bg-[#0d1218] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${
                        room.awayPlayer?.connected ? 'bg-sky-400' : 'bg-slate-600'
                      }`}
                    />
                    <span className="text-xs font-semibold text-sky-400">
                      AWAY (CHALLENGER) {room.role === 'away' ? '· YOU' : ''}
                    </span>
                  </div>
                  <span className="text-xs font-mono text-white">
                    {room.awayPlayer ? room.awayPlayer.name : 'Waiting...'}
                  </span>
                </div>

                <div className="flex items-center gap-3 rounded-sm border border-white/10 bg-[#121821] p-3">
                  <ClubCrest club={awayClub} size={42} />
                  <div>
                    <div className="font-display text-2xl font-bold text-white leading-tight">
                      {awayClub.name}
                    </div>
                    <div className="text-xs font-mono text-slate-400">OVR {getClubRating(awayClub)}</div>
                  </div>
                </div>

                {room.role === 'away' && (
                  <div className="grid grid-cols-2 gap-1.5 max-h-40 overflow-y-auto pr-1">
                    {clubs.map((c) => (
                      <button
                        key={c.id}
                        disabled={c.id === room.homeClubId}
                        onClick={() => onUpdateRoom({ awayClubId: c.id })}
                        className={`flex items-center gap-2 rounded-sm border p-1.5 text-left text-xs transition-colors disabled:opacity-30 ${
                          room.awayClubId === c.id
                            ? 'border-sky-400 bg-sky-500/12 text-white'
                            : 'border-white/10 bg-[#121821] text-slate-300'
                        }`}
                      >
                        <ClubCrest club={c} size={20} />
                        <span className="truncate">{c.shortName}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Match Rules Bar (Host editable) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-sm border border-white/10 bg-[#0d1218] p-4">
              <div>
                <div className="text-[11px] text-slate-400 mb-1.5">Formation</div>
                {room.role === 'home' ? (
                  <select
                    value={room.formation}
                    onChange={(e) => onUpdateRoom({ formation: e.target.value as '4-3-3' | '2-3-1' })}
                    className="w-full rounded-sm border border-white/15 bg-[#121922] px-3 py-2 text-xs text-white"
                  >
                    <option value="4-3-3">4-3-3 (11v11)</option>
                    <option value="2-3-1">2-3-1 (7v7 Fast)</option>
                  </select>
                ) : (
                  <div className="text-sm font-semibold text-white">{room.formation}</div>
                )}
              </div>
              <div>
                <div className="text-[11px] text-slate-400 mb-1.5">Weather &amp; Lighting</div>
                {room.role === 'home' ? (
                  <select
                    value={room.weather}
                    onChange={(e) => onUpdateRoom({ weather: e.target.value as WeatherMode })}
                    className="w-full rounded-sm border border-white/15 bg-[#121922] px-3 py-2 text-xs text-white"
                  >
                    <option value="night">Night Floodlights</option>
                    <option value="golden">Golden Hour</option>
                    <option value="rain">Rainy Dusk</option>
                    <option value="snow">Christmas Snow</option>
                  </select>
                ) : (
                  <div className="text-sm font-semibold text-white capitalize">{room.weather}</div>
                )}
              </div>
              <div>
                <div className="text-[11px] text-slate-400 mb-1.5">Match Length</div>
                {room.role === 'home' ? (
                  <select
                    value={room.durationSeconds}
                    onChange={(e) => onUpdateRoom({ durationSeconds: Number(e.target.value) })}
                    className="w-full rounded-sm border border-white/15 bg-[#121922] px-3 py-2 text-xs text-white"
                  >
                    <option value={240}>4 Minutes</option>
                    <option value={360}>6 Minutes (Standard)</option>
                    <option value={480}>8 Minutes</option>
                    <option value={600}>10 Minutes</option>
                    <option value={720}>12 Minutes (Full)</option>
                  </select>
                ) : (
                  <div className="text-sm font-semibold text-white">{Math.round(room.durationSeconds / 60)} Minutes</div>
                )}
              </div>
            </div>

            {/* Compact Live Room Chat */}
            {onSendRoomChat && (
              <div className="rounded-sm border border-cyan-500/30 bg-[#0b1318] p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>Room Chat ({room.code})</span>
                </div>
                <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                  {roomMsgs.length === 0 ? (
                    <div className="text-xs text-slate-500">Say hi to your opponent before kickoff!</div>
                  ) : (
                    roomMsgs.map((m) => (
                      <div key={m.id} className="text-xs">
                        <span className="font-semibold text-amber-300">{m.senderName}: </span>
                        <span className="text-slate-200">{m.text}</span>
                      </div>
                    ))
                  )}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const t = chatDraft.trim();
                    if (!t) return;
                    onSendRoomChat(t, playerName || (room.role === 'home' ? 'Host' : 'Challenger'));
                    setChatDraft('');
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    maxLength={240}
                    value={chatDraft}
                    onChange={(e) => setChatDraft(e.target.value)}
                    placeholder="Type a message..."
                    className="flex-1 rounded-sm border border-white/15 bg-[#111c24] px-3 py-1.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="flex items-center gap-1 rounded-sm bg-cyan-400 px-3 py-1.5 text-xs font-bold text-[#041016] hover:bg-cyan-300"
                  >
                    <Send className="h-3 w-3" />
                    <span>Send</span>
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        {/* ONLINE: CREATE OR JOIN */}
        {tab === 'online' && !room && (
          <div className="mt-6 space-y-6">
            <div className="rounded-sm border border-white/10 bg-[#0d1218] p-4 max-w-sm">
              <label className="block text-xs text-slate-400 mb-1.5">Your Display Name</label>
              <input
                type="text"
                maxLength={18}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="Player 1"
                className="w-full rounded-sm border border-white/15 bg-[#121922] px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Create Room Card */}
              <div className="rounded-sm border border-white/12 bg-[#0d1218] p-5 space-y-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-emerald-400">
                  <Users className="h-4 w-4" />
                  <span>Host a New Room</span>
                </div>

                <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                  {clubs.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => setHomeClubId(c.id)}
                      className={`flex items-center gap-2 rounded-sm border p-2 text-left transition-colors ${
                        homeClubId === c.id
                          ? 'border-emerald-400 bg-emerald-500/12 text-white'
                          : 'border-white/10 bg-[#121821] text-slate-300'
                      }`}
                    >
                      <ClubCrest club={c} size={24} />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{c.shortName}</div>
                        <div className="text-[10px] font-mono text-slate-400">OVR {getClubRating(c)}</div>
                      </div>
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={formation}
                    onChange={(e) => setFormation(e.target.value as '4-3-3' | '2-3-1')}
                    className="rounded-sm border border-white/15 bg-[#121922] px-2 py-2 text-xs text-white"
                  >
                    <option value="4-3-3">4-3-3 (11v11)</option>
                    <option value="2-3-1">2-3-1 (7v7)</option>
                  </select>
                  <select
                    value={weather}
                    onChange={(e) => setWeather(e.target.value as WeatherMode)}
                    className="rounded-sm border border-white/15 bg-[#121922] px-2 py-2 text-xs text-white"
                  >
                    <option value="night">Night</option>
                    <option value="golden">Golden</option>
                    <option value="rain">Rain</option>
                    <option value="snow">Snow (Christmas)</option>
                  </select>
                  <select
                    value={minutes}
                    onChange={(e) => setMinutes(Number(e.target.value))}
                    className="rounded-sm border border-white/15 bg-[#121922] px-2 py-2 text-xs text-white"
                  >
                    <option value={2}>2 Min</option>
                    <option value={3}>3 Min</option>
                    <option value={4}>4 Min</option>
                  </select>
                </div>

                <button
                  disabled={wsStatus !== 'connected'}
                  onClick={() => onCreateRoom(playerName || 'Host', homeClubId, formation, weather, minutes * 60)}
                  className="w-full flex items-center justify-center gap-2 rounded-sm bg-emerald-500 px-6 py-3 text-sm font-semibold text-[#04120c] hover:bg-emerald-400 transition-colors disabled:opacity-40"
                >
                  <Globe className="h-4 w-4" />
                  <span>Create Match Room</span>
                </button>
              </div>

              {/* Join Room Card + Open Rooms */}
              <div className="rounded-sm border border-white/12 bg-[#0d1218] p-5 space-y-4">
                <div className="text-sm font-semibold text-sky-400">Join Existing Room</div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={5}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="ENTER CODE"
                    className="flex-1 rounded-sm border border-white/15 bg-[#121922] px-3.5 py-2.5 font-mono text-base font-bold tracking-[0.2em] text-white uppercase focus:border-sky-400 focus:outline-none"
                  />
                  <button
                    disabled={wsStatus !== 'connected' || joinCode.trim().length < 4}
                    onClick={() => onJoinRoom(joinCode.trim().toUpperCase(), playerName || 'Challenger', awayClubId)}
                    className="rounded-sm bg-sky-500 px-5 py-2.5 text-sm font-semibold text-[#041016] hover:bg-sky-400 transition-colors disabled:opacity-40"
                  >
                    Join
                  </button>
                </div>

                <div className="border-t border-white/10 pt-4">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-medium text-slate-400">Open Rooms</span>
                    <button
                      onClick={onRefreshRooms}
                      className="flex items-center gap-1 text-xs text-sky-300 hover:text-white transition-colors"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Refresh</span>
                    </button>
                  </div>

                  {openRooms.length === 0 ? (
                    <div className="rounded-sm border border-dashed border-white/12 bg-[#10161f] px-4 py-7 text-center text-xs text-slate-400">
                      No open rooms right now. Create one and share the code!
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                      {openRooms.map((r) => {
                        const hostClub = clubs.find((c) => c.id === r.homeClubId) ?? clubs[0];
                        return (
                          <div
                            key={r.code}
                            className="flex items-center justify-between gap-3 rounded-sm border border-white/10 bg-[#121821] px-3 py-2.5"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <ClubCrest club={hostClub} size={26} />
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-white truncate">
                                  {r.hostName} · {r.code}
                                </div>
                                <div className="text-[10px] text-slate-400 font-mono">
                                  {r.formation} · {r.weather.toUpperCase()} · {r.players}/2
                                </div>
                              </div>
                            </div>
                            <button
                              disabled={r.players >= 2}
                              onClick={() => onJoinRoom(r.code, playerName || 'Challenger', awayClubId)}
                              className="rounded-sm bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-[#04120c] hover:bg-emerald-400 disabled:opacity-35"
                            >
                              {r.players >= 2 ? 'Full' : 'Join'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* LOCAL 2-PLAYER SETUP */}
        {tab === 'local' && !room && (
          <div className="mt-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* P1 */}
              <div className="rounded-sm border border-emerald-500/35 bg-[#0d1218] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-emerald-400">PLAYER 1 (HOME)</span>
                  <span className="font-mono text-[10px] text-slate-400">CYAN MARKER</span>
                </div>
                <div className="grid grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-1">
                  {clubs.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => {
                        setHomeClubId(c.id);
                        if (awayClubId === c.id) setAwayClubId(clubs.find((x) => x.id !== c.id)!.id);
                      }}
                      className={`flex items-center gap-2 rounded-sm border p-2 text-left transition-colors ${
                        homeClubId === c.id
                          ? 'border-emerald-400 bg-emerald-500/12 text-white'
                          : 'border-white/10 bg-[#121821] text-slate-300'
                      }`}
                    >
                      <ClubCrest club={c} size={24} />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{c.shortName}</div>
                        <div className="text-[10px] font-mono text-slate-400">OVR {getClubRating(c)}</div>
                      </div>
                    </button>
                  ))}
                </div>
                <div className="border-t border-white/10 pt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-slate-300">
                  <span>Move</span><span className="font-mono text-right text-white">WASD</span>
                  <span>Dash</span><span className="font-mono text-right text-white">Left Shift</span>
                  <span>Shoot / Tackle</span><span className="font-mono text-right text-white">Space / J</span>
                  <span>Pass / Lob</span><span className="font-mono text-right text-white">E / U</span>
                  <span>Switch</span><span className="font-mono text-right text-white">Q</span>
                </div>
              </div>

              {/* P2 */}
              <div className="rounded-sm border border-rose-500/35 bg-[#0d1218] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-rose-400">PLAYER 2 (AWAY)</span>
                  <span className="font-mono text-[10px] text-slate-400">RED MARKER</span>
                </div>
                <div className="grid grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-1">
                  {clubs.map((c) => (
                    <button
                      key={c.id}
                      disabled={c.id === homeClubId}
                      onClick={() => setAwayClubId(c.id)}
                      className={`flex items-center gap-2 rounded-sm border p-2 text-left transition-colors disabled:opacity-30 ${
                        awayClubId === c.id
                          ? 'border-rose-400 bg-rose-500/12 text-white'
                          : 'border-white/10 bg-[#121821] text-slate-300'
                      }`}
                    >
                      <ClubCrest club={c} size={24} />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{c.shortName}</div>
                        <div className="text-[10px] font-mono text-slate-400">OVR {getClubRating(c)}</div>
                      </div>
                    </button>
                  ))}
                </div>
                <div className="border-t border-white/10 pt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-slate-300">
                  <span>Move</span><span className="font-mono text-right text-white">Arrow Keys</span>
                  <span>Dash</span><span className="font-mono text-right text-white">Right Shift</span>
                  <span>Shoot / Tackle</span><span className="font-mono text-right text-white">Enter / Num 0</span>
                  <span>Pass / Lob</span><span className="font-mono text-right text-white">/  and  .</span>
                  <span>Switch</span><span className="font-mono text-right text-white">,</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-sm border border-white/10 bg-[#0d1218] p-4">
              <div>
                <div className="text-xs text-slate-400 mb-1.5">Formation</div>
                <select
                  value={formation}
                  onChange={(e) => setFormation(e.target.value as '4-3-3' | '2-3-1')}
                  className="w-full rounded-sm border border-white/15 bg-[#121922] px-3 py-2 text-sm text-white"
                >
                  <option value="4-3-3">4-3-3 (11v11)</option>
                  <option value="2-3-1">2-3-1 (7v7 Fast)</option>
                </select>
              </div>
              <div>
                <div className="text-xs text-slate-400 mb-1.5">Weather &amp; Lighting</div>
                <select
                  value={weather}
                  onChange={(e) => setWeather(e.target.value as WeatherMode)}
                  className="w-full rounded-sm border border-white/15 bg-[#121922] px-3 py-2 text-sm text-white"
                >
                  <option value="night">Night Floodlights</option>
                  <option value="golden">Golden Hour</option>
                  <option value="rain">Rainy Dusk</option>
                  <option value="snow">Christmas Snow</option>
                </select>
              </div>
              <div>
                <div className="text-xs text-slate-400 mb-1.5">Match Length</div>
                <select
                  value={minutes}
                  onChange={(e) => setMinutes(Number(e.target.value))}
                  className="w-full rounded-sm border border-white/15 bg-[#121922] px-3 py-2 text-sm text-white"
                >
                  <option value={4}>4 Minutes</option>
                  <option value={6}>6 Minutes (Standard)</option>
                  <option value={8}>8 Minutes</option>
                  <option value={10}>10 Minutes</option>
                  <option value={12}>12 Minutes (Full)</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => onStartLocal2P(homeClubId, awayClubId, formation, weather, minutes * 60)}
                className="flex items-center gap-2 rounded-sm bg-emerald-500 px-8 py-3 text-sm font-semibold text-[#04120c] hover:bg-emerald-400 transition-colors"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Start Local 2P Match</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
