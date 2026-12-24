import type { FormationId, MatchEvent, MatchStats, WeatherMode } from './types';

export const NET_PITCH_LENGTH = 84;
export const NET_PITCH_WIDTH = 56;
export const NET_GOAL_WIDTH = 7.4;
export const NET_GOAL_HEIGHT = 2.65;
export const NET_GOAL_DEPTH = 2.45;
export const NET_BALL_RADIUS = 0.28;

export type NetRole = 'home' | 'away';
export type NetRoomMemberRole = NetRole | 'spectator';

export type NetActionType =
  | 'pass'
  | 'lob'
  | 'through'
  | 'lobThrough'
  | 'shoot'
  | 'clear'
  | 'tackle'
  | 'switch';

export interface NetInputPayload {
  moveX: number; // world X -1..1
  moveZ: number; // world Z -1..1
  sprint: boolean;
}

export interface NetRoomSummary {
  code: string;
  hostName: string;
  awayName?: string;
  homeClubId: string;
  awayClubId?: string;
  formation: '4-3-3' | '2-3-1';
  weather: WeatherMode;
  players: number;
  spectators?: number;
  inProgress: boolean;
  status?: 'lobby' | 'playing' | 'finished';
  homeScore?: number;
  awayScore?: number;
  clock?: number;
  half?: 1 | 2;
}

export interface NetRoomInfo {
  code: string;
  role: NetRoomMemberRole;
  token: string;
  homeClubId: string;
  awayClubId: string;
  formation: '4-3-3' | '2-3-1';
  weather: WeatherMode;
  durationSeconds: number;
  homePlayer: { name: string; ready: boolean; connected: boolean } | null;
  awayPlayer: { name: string; ready: boolean; connected: boolean } | null;
  status: 'lobby' | 'playing' | 'finished';
  spectators?: number;
}

export interface NetActorSnapshot {
  id: string;
  side: NetRole;
  slot: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  facing: number;
  stamina: number;
  kick: number;
  tackle: number;
  celebrate: number;
  dive: number;
}

export interface NetMatchSnapshot {
  t: number; // match clock 0..90
  half: 1 | 2;
  phase: 'kickoff' | 'live' | 'goal' | 'halftime' | 'fulltime' | 'out';
  homeScore: number;
  awayScore: number;
  homePoss: number;
  homeCtrl: number; // actor index
  awayCtrl: number; // actor index
  ownerIdx: number; // -1 if loose
  ball: { x: number; y: number; z: number; vx: number; vy: number; vz: number; spinY: number };
  actors: NetActorSnapshot[];
  bannerTitle: string | null;
  bannerSubtitle: string | null;
  bannerTone: 'goal' | 'card' | 'info' | 'whistle' | null;
}

export interface NetSoundEvent {
  kind: 'kick' | 'post' | 'whistle' | 'goal' | 'tackle' | 'save';
  power?: number;
  goalEnd?: -1 | 1;
  x?: number;
  z?: number;
}

export type RtcSignalPayload =
  | { kind: 'join_voice' }
  | { kind: 'offer'; sdp: string }
  | { kind: 'answer'; sdp: string }
  | { kind: 'ice'; candidate: RTCIceCandidateInit }
  | { kind: 'mic_state'; muted: boolean }
  | { kind: 'hangup' };

export interface NetChatMessage {
  id: string;
  senderName: string;
  senderRole: NetRole | 'global' | 'admin';
  text: string;
  ts: number;
  clubCode?: string;
}

export type ServerToClientMsg =
  | { type: 'room_joined'; room: NetRoomInfo }
  | { type: 'room_update'; room: NetRoomInfo }
  | { type: 'room_error'; message: string }
  | { type: 'rooms_list'; rooms: NetRoomSummary[] }
  | { type: 'admin_rooms_list'; rooms: NetRoomSummary[] }
  | { type: 'admin_notice'; message: string }
  | { type: 'match_start'; room: NetRoomInfo; initial: NetMatchSnapshot }
  | { type: 'state'; snap: NetMatchSnapshot }
  | { type: 'fx'; event: NetSoundEvent }
  | { type: 'match_end'; stats: MatchStats }
  | { type: 'opponent_left'; message: string }
  | { type: 'rtc_signal'; from: NetRole; signal: RtcSignalPayload }
  | { type: 'chat'; scope: 'room' | 'global'; msg: NetChatMessage }
  | { type: 'chat_history'; scope: 'room' | 'global'; messages: NetChatMessage[] };

export type ClientToServerMsg =
  | { type: 'list_rooms' }
  | {
      type: 'create_room';
      playerName: string;
      homeClubId: string;
      formation: '4-3-3' | '2-3-1';
      weather: WeatherMode;
      durationSeconds: number;
    }
  | { type: 'join_room'; code: string; playerName: string; awayClubId?: string }
  | { type: 'reconnect_room'; code: string; token: string }
  | {
      type: 'update_room';
      homeClubId?: string;
      awayClubId?: string;
      formation?: '4-3-3' | '2-3-1';
      weather?: WeatherMode;
      durationSeconds?: number;
    }
  | { type: 'set_ready'; ready: boolean }
  | { type: 'start_match' }
  | { type: 'leave_room' }
  | { type: 'input'; input: NetInputPayload }
  | { type: 'action'; action: NetActionType; power?: number; aimX?: number; aimZ?: number }
  | { type: 'rematch' }
  | { type: 'rtc_signal'; signal: RtcSignalPayload }
  | { type: 'chat'; scope: 'room' | 'global'; text: string; senderName?: string; clubCode?: string }
  | { type: 'get_chat_history'; scope: 'room' | 'global' }
  | { type: 'admin_list_rooms'; adminToken: string }
  | { type: 'admin_connect_room'; adminToken: string; code: string; mode: 'spectator' | 'home' | 'away'; playerName?: string }
  | { type: 'admin_match_action'; adminToken: string; code: string; action: 'goal_home' | 'goal_away' | 'reset_ball' | 'end_match' | 'close_room' | 'weather_day' | 'weather_night' | 'weather_golden' | 'weather_rain' }
  | { type: 'admin_broadcast'; adminToken: string; text: string };

export const NET_FORMATION_SLOTS: Record<'4-3-3' | '2-3-1', Array<{ pos: 'GK' | 'DEF' | 'MID' | 'FWD'; x: number; z: number }>> = {
  '2-3-1': [
    { pos: 'GK', x: 0, z: 0.94 },
    { pos: 'DEF', x: -0.32, z: 0.64 },
    { pos: 'DEF', x: 0.32, z: 0.64 },
    { pos: 'MID', x: -0.48, z: 0.34 },
    { pos: 'MID', x: 0, z: 0.36 },
    { pos: 'MID', x: 0.48, z: 0.34 },
    { pos: 'FWD', x: 0, z: 0.08 },
  ],
  '4-3-3': [
    { pos: 'GK', x: 0, z: 0.94 },
    { pos: 'DEF', x: -0.72, z: 0.66 },
    { pos: 'DEF', x: -0.24, z: 0.72 },
    { pos: 'DEF', x: 0.24, z: 0.72 },
    { pos: 'DEF', x: 0.72, z: 0.66 },
    { pos: 'MID', x: -0.44, z: 0.36 },
    { pos: 'MID', x: 0, z: 0.46 },
    { pos: 'MID', x: 0.44, z: 0.36 },
    { pos: 'FWD', x: -0.68, z: 0.1 },
    { pos: 'FWD', x: 0, z: 0.06 },
    { pos: 'FWD', x: 0.68, z: 0.1 },
  ],
};

export type { FormationId, MatchEvent, MatchStats };
