import type {
  ClientToServerMsg,
  NetActionType,
  NetChatMessage,
  NetInputPayload,
  NetMatchSnapshot,
  NetRoomInfo,
  NetRoomSummary,
  NetSoundEvent,
  RtcSignalPayload,
  ServerToClientMsg,
} from './netTypes';
import type { MatchStats, WeatherMode } from './types';
import { wsUrl } from '../utils/apiBase';

export interface NetClientHandlers {
  onStatus?: (status: 'connecting' | 'connected' | 'disconnected') => void;
  onRoomJoined?: (room: NetRoomInfo) => void;
  onRoomUpdate?: (room: NetRoomInfo) => void;
  onRoomError?: (message: string) => void;
  onRoomsList?: (rooms: NetRoomSummary[]) => void;
  onAdminRoomsList?: (rooms: NetRoomSummary[]) => void;
  onAdminNotice?: (message: string) => void;
  onMatchStart?: (room: NetRoomInfo, initial: NetMatchSnapshot) => void;
  onState?: (snap: NetMatchSnapshot) => void;
  onFx?: (event: NetSoundEvent) => void;
  onMatchEnd?: (stats: MatchStats) => void;
  onOpponentLeft?: (message: string) => void;
  onRtcSignal?: (from: 'home' | 'away', signal: RtcSignalPayload) => void;
  onChat?: (scope: 'room' | 'global', msg: NetChatMessage) => void;
  onChatHistory?: (scope: 'room' | 'global', messages: NetChatMessage[]) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private handlers: NetClientHandlers;
  private closedByUser = false;
  private reconnectTimer = 0;
  private sessionCode: string | null = null;
  private sessionToken: string | null = null;
  private pendingQueue: ClientToServerMsg[] = [];
  private lastInputSent = 0;

  constructor(handlers: NetClientHandlers) {
    this.handlers = handlers;
    this.connect();
  }

  public setHandlers(handlers: NetClientHandlers) {
    this.handlers = handlers;
  }

  private getWsUrl(): string {
    return wsUrl('/ws');
  }

  private connect() {
    if (this.closedByUser) return;
    this.handlers.onStatus?.('connecting');
    try {
      const ws = new WebSocket(this.getWsUrl());
      this.ws = ws;

      ws.onopen = () => {
        this.handlers.onStatus?.('connected');
        // Auto-rejoin active room after brief drop
        if (this.sessionCode && this.sessionToken) {
          this.sendRaw({ type: 'reconnect_room', code: this.sessionCode, token: this.sessionToken });
        }
        while (this.pendingQueue.length > 0) {
          const item = this.pendingQueue.shift()!;
          this.sendRaw(item);
        }
      };

      ws.onmessage = (ev) => {
        let msg: ServerToClientMsg;
        try {
          msg = JSON.parse(String(ev.data)) as ServerToClientMsg;
        } catch {
          return;
        }
        switch (msg.type) {
          case 'room_joined':
            this.sessionCode = msg.room.code;
            this.sessionToken = msg.room.token;
            this.handlers.onRoomJoined?.(msg.room);
            break;
          case 'room_update':
            this.handlers.onRoomUpdate?.(msg.room);
            break;
          case 'room_error':
            this.handlers.onRoomError?.(msg.message);
            break;
          case 'rooms_list':
            this.handlers.onRoomsList?.(msg.rooms);
            break;
          case 'admin_rooms_list':
            this.handlers.onAdminRoomsList?.(msg.rooms);
            break;
          case 'admin_notice':
            this.handlers.onAdminNotice?.(msg.message);
            break;
          case 'match_start':
            this.handlers.onMatchStart?.(msg.room, msg.initial);
            break;
          case 'state':
            this.handlers.onState?.(msg.snap);
            break;
          case 'fx':
            this.handlers.onFx?.(msg.event);
            break;
          case 'match_end':
            this.handlers.onMatchEnd?.(msg.stats);
            break;
          case 'opponent_left':
            this.sessionCode = null;
            this.sessionToken = null;
            this.handlers.onOpponentLeft?.(msg.message);
            break;
          case 'rtc_signal':
            this.handlers.onRtcSignal?.(msg.from, msg.signal);
            break;
          case 'chat':
            this.handlers.onChat?.(msg.scope, msg.msg);
            break;
          case 'chat_history':
            this.handlers.onChatHistory?.(msg.scope, msg.messages);
            break;
        }
      };

      ws.onclose = () => {
        this.handlers.onStatus?.('disconnected');
        this.ws = null;
        if (!this.closedByUser) {
          this.reconnectTimer = window.setTimeout(() => this.connect(), 1600);
        }
      };

      ws.onerror = () => {
        // Error fires right before close; reconnect happens in onclose
      };
    } catch {
      this.handlers.onStatus?.('disconnected');
      if (!this.closedByUser) {
        this.reconnectTimer = window.setTimeout(() => this.connect(), 2000);
      }
    }
  }

  private sendRaw(msg: ClientToServerMsg) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    } else if (msg.type !== 'input') {
      this.pendingQueue.push(msg);
    }
  }

  public listRooms() {
    this.sendRaw({ type: 'list_rooms' });
  }

  public createRoom(
    playerName: string,
    homeClubId: string,
    formation: '4-3-3' | '2-3-1',
    weather: WeatherMode,
    durationSeconds: number,
  ) {
    this.sendRaw({ type: 'create_room', playerName, homeClubId, formation, weather, durationSeconds });
  }

  public joinRoom(code: string, playerName: string, awayClubId?: string) {
    this.sendRaw({ type: 'join_room', code, playerName, awayClubId });
  }

  public updateRoom(patch: {
    homeClubId?: string;
    awayClubId?: string;
    formation?: '4-3-3' | '2-3-1';
    weather?: WeatherMode;
    durationSeconds?: number;
  }) {
    this.sendRaw({ type: 'update_room', ...patch });
  }

  public startMatch() {
    this.sendRaw({ type: 'start_match' });
  }

  public rematch() {
    this.sendRaw({ type: 'rematch' });
  }

  public leaveRoom() {
    this.sessionCode = null;
    this.sessionToken = null;
    this.sendRaw({ type: 'leave_room' });
  }

  public sendInput(input: NetInputPayload, force = false) {
    const now = performance.now();
    if (!force && now - this.lastInputSent < 40) return; // ~25 Hz max
    this.lastInputSent = now;
    this.sendRaw({ type: 'input', input });
  }

  public sendAction(action: NetActionType, power?: number, aimX?: number, aimZ?: number) {
    this.sendRaw({ type: 'action', action, power, aimX, aimZ });
  }

  public sendRtcSignal(signal: RtcSignalPayload) {
    this.sendRaw({ type: 'rtc_signal', signal });
  }

  public sendChat(scope: 'room' | 'global', text: string, senderName?: string, clubCode?: string) {
    const clean = text.trim().slice(0, 240);
    if (!clean) return;
    this.sendRaw({ type: 'chat', scope, text: clean, senderName, clubCode });
  }

  public requestChatHistory(scope: 'room' | 'global') {
    this.sendRaw({ type: 'get_chat_history', scope });
  }

  public adminListRooms(adminToken: string) {
    this.sendRaw({ type: 'admin_list_rooms', adminToken });
  }

  public adminConnectRoom(
    adminToken: string,
    code: string,
    mode: 'spectator' | 'home' | 'away',
    playerName?: string,
  ) {
    this.sendRaw({ type: 'admin_connect_room', adminToken, code, mode, playerName });
  }

  public adminMatchAction(
    adminToken: string,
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
  ) {
    this.sendRaw({ type: 'admin_match_action', adminToken, code, action });
  }

  public adminBroadcast(adminToken: string, text: string) {
    this.sendRaw({ type: 'admin_broadcast', adminToken, text: text.trim().slice(0, 240) });
  }

  public dispose() {
    this.closedByUser = true;
    window.clearTimeout(this.reconnectTimer);
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore close error
      }
      this.ws = null;
    }
  }
}
