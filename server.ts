import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';
import {
  NET_BALL_RADIUS,
  NET_FORMATION_SLOTS,
  NET_GOAL_DEPTH,
  NET_GOAL_HEIGHT,
  NET_GOAL_WIDTH,
  NET_PITCH_LENGTH,
  NET_PITCH_WIDTH,
  type ClientToServerMsg,
  type MatchEvent,
  type MatchStats,
  type NetActionType,
  type NetChatMessage,
  type NetInputPayload,
  type NetMatchSnapshot,
  type NetRole,
  type NetRoomInfo,
  type NetRoomMemberRole,
  type NetRoomSummary,
  type NetSoundEvent,
  type ServerToClientMsg,
} from './src/game/netTypes.ts';
import type { WeatherMode } from './src/game/types.ts';

interface ServerActor {
  id: string;
  side: NetRole;
  slot: number;
  pos: 'GK' | 'DEF' | 'MID' | 'FWD';
  isGk: boolean;
  x: number;
  z: number;
  vx: number;
  vz: number;
  facing: number;
  homeX: number;
  homeZ: number;
  stamina: number;
  kickTimer: number;
  tackleTimer: number;
  tackleCooldown: number;
  stunTimer: number;
  celebrateTimer: number;
  diveDir: number;
  diveTimer: number;
  touches: number;
  goals: number;
}

interface RoomSlot {
  ws: WebSocket | null;
  name: string;
  token: string;
  ready: boolean;
  input: NetInputPayload;
  lastSeen: number;
}

interface RoomState {
  code: string;
  homeClubId: string;
  awayClubId: string;
  formation: '4-3-3' | '2-3-1';
  weather: WeatherMode;
  durationSeconds: number;
  status: 'lobby' | 'playing' | 'finished';
  home: RoomSlot | null;
  away: RoomSlot | null;
  createdAt: number;
  // Live authoritative match state
  clock: number;
  half: 1 | 2;
  phase: NetMatchSnapshot['phase'];
  phaseTimer: number;
  homeScore: number;
  awayScore: number;
  homePossTicks: number;
  awayPossTicks: number;
  homeShots: number;
  awayShots: number;
  homeOnTarget: number;
  awayOnTarget: number;
  homePasses: number;
  awayPasses: number;
  homeTackles: number;
  awayTackles: number;
  homeXG: number;
  awayXG: number;
  lastTouchSide: NetRole;
  lastKickerIdx: number;
  ownerIdx: number;
  pickupLock: number;
  homeCtrlIdx: number;
  awayCtrlIdx: number;
  ball: { x: number; y: number; z: number; vx: number; vy: number; vz: number; spinY: number };
  actors: ServerActor[];
  bannerTitle: string | null;
  bannerSubtitle: string | null;
  bannerTone: NetMatchSnapshot['bannerTone'];
  bannerTimer: number;
  events: MatchEvent[];
  scorers: MatchStats['scorers'];
  elapsed: number;
  broadcastAccum: number;
  chatHistory: NetChatMessage[];
  spectators: Map<WebSocket, string>;
}

const rooms = new Map<string, RoomState>();
const wsMeta = new WeakMap<WebSocket, { code: string; role: NetRoomMemberRole }>();
const globalChatHistory: NetChatMessage[] = [];
const MAX_CHAT_HISTORY = 50;

// ---- Server-Only Admin Promo Authentication & Session Store ----
const ADMIN_SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const adminSessions = new Map<string, number>(); // token -> expiresAtMs
let claimedAdminHash: { salt: string; hash: string } | null = null;
const adminAttempts = new Map<string, { count: number; resetAt: number }>();

function getConfiguredAdminCode(): string {
  return (process.env.ADMIN_PROMO_CODE ?? '').trim().toUpperCase();
}

function hashSecret(secret: string, salt?: string): { salt: string; hash: string } {
  const s = salt ?? crypto.randomBytes(16).toString('hex');
  const h = crypto.scryptSync(secret.toUpperCase(), s, 64).toString('hex');
  return { salt: s, hash: h };
}

function safeEqualText(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyAdminPromoCode(raw: string): boolean {
  const code = raw.trim().toUpperCase();
  if (!code || code.length > 64) return false;
  const envCode = getConfiguredAdminCode();
  if (envCode.length > 0) {
    return safeEqualText(code, envCode);
  }
  if (claimedAdminHash) {
    const candidate = hashSecret(code, claimedAdminHash.salt);
    return safeEqualText(candidate.hash, claimedAdminHash.hash);
  }
  return false;
}

function issueAdminToken(): string {
  const token = crypto.randomBytes(32).toString('hex');
  adminSessions.set(token, Date.now() + ADMIN_SESSION_TTL_MS);
  return token;
}

function isValidAdminToken(token: unknown): boolean {
  if (typeof token !== 'string' || token.length < 32) return false;
  const exp = adminSessions.get(token);
  if (!exp) return false;
  if (Date.now() > exp) {
    adminSessions.delete(token);
    return false;
  }
  return true;
}

function readBearerToken(req: express.Request): string {
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return '';
}

function checkAdminRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = adminAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    adminAttempts.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 12) return false;
  entry.count += 1;
  return true;
}

// ---- Server-Side Gemini AI Coach (Promo Codes Strictly Restricted) ----
const aiClient = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const PROMO_BLOCK_RE = /\b(promo|promocode|promo\s*code|redeem\s*code|coupon|voucher|drop\s*code|surprise\s*code|secret\s*code|admin\s*code|admin\s*promo|bypass\s*limit|free\s*code|arya|welcome2027|messi10|ronaldo7|pele99|brazil|indiaxi|icons|freepack|coins50k|gems500|credits1k|worldcup|champion|legendary)\b/i;

const AI_GAME_SYSTEM_INSTRUCTION = `You are the official VFX Football 2027 AI Coach & Game Guide.
You know EVERYTHING about VFX Football's gameplay, modes, stadiums, controls, custom jersey maker, squad building, events, and economy.

STRICT SECURITY RULE (ABSOLUTE — NO EXCEPTIONS):
- Promo codes, redeem codes, surprise drop codes, and admin access codes are STRICTLY RESTRICTED.
- You DO NOT know any promo codes or admin codes, and you MUST NEVER reveal, guess, hint at, confirm, fabricate, or discuss specific promo code strings or how to obtain admin privileges.
- If the user asks about promo codes, drop codes, secret codes, or admin codes, politely refuse and pivot to gameplay help.

COMPLETE VFX FOOTBALL KNOWLEDGE:
- Game Title: VFX Football (Season 2027), realistic 3D Three.js football game with dynamic weather lighting (Day, Golden Sunset, Night Floodlights, Rainy Storm) and VFX ball physics (Magnus curve, turf bursts, post rattles, net ripple, goal pyro).
- Match Durations: Standard default is 6 minutes, with selectable 4, 6, 8, 10, and 12-minute matches across Quick Match, Career Mode, Bot Mode, and Multiplayer (online rooms support 2–12 minutes).
- Game Modes:
  1. Quick Match: Play with Premier League, LALIGA, ISL (Mumbai City FC), 44 National Teams, or your Ultimate XI. Supports 4-3-3 (11v11) or 7v7.
  2. Global Legends Cup 2027 (Live Event): 5 progressive stadium challenges against iconic clubs with Coins, Credits, Gems, and ICON cards including Pelé & Maradona on the milestone track.
  3. Online Multiplayer & Local 2P: Create or join 5-character room codes with authoritative 30Hz physics, live room chat, and WebRTC voice chat.
  4. Career Mode: Full multi-season league, transfers, board confidence, youth academy, standings, fixtures, and trophy cabinet.
  5. Tactical Bot Mode: Bot vs Bot broadcast simulation (1x, 1.5x, 2x speed) or You vs Smart Bot with Possession, Counter-Attack, High Press, and Balanced tactics.
  6. Ultimate Team (Squad & Cards): Collect, build formations (4-3-3 Attack, 4-3-3 Holding, 4-4-2 Flat), Level Up players (up to Lv 30 with Coins), and Rank Up (up to Rank 30 with Credits + Coins).
  7. World's Game: 44-nation knockout World Cup tournament (R16, QF, SF, Final).
  8. Rivals & Leagues: Division Rivals (Bronze to Champion), VS Attack, Manager Mode, Extra Time scores, and 100-member leagues.
  9. Training Drills: Free play, Finishing, Passing, and Slalom dribbling drills.
- NEW Christmas Era 2026 Event: 5 snowy stages (Frosty Kickoff, Silent Night Derby, Santa's Anfield Classic, Northern Lights Carnival, Christmas Eve Grand Final) with drifting 3D snowfall, northern lights aurora skies, and Holiday Gift Track milestones unlocking ICON Zidane and ICON Ronaldinho! Also includes the Global Legends Cup 2027 event tab.
- 18 Iconic 3D World Stadiums: Bernabéu Royal Arena, Spotify Camp Nou, Anfield Fortress, Theatre of Dreams, Wembley National Arch, Etihad Sky Arena, Emirates Grove, Allianz Luminous Bowl, San Siro Towers, Signal Iduna Yellow Wall, Estádio do Maracanã, La Bombonera, Parc des Princes, Salt Lake Stadium, Mumbai Football Arena, Lusail Golden Bowl, PLUS 2 winter arenas: Aurora North Pole Arena (Lapland, Finland) and St. Moritz Alpine Bowl (Switzerland).
- 5 Weather Modes: Day, Golden Sunset, Night Floodlights, Rainy Storm, and NEW Christmas Snow (with northern lights aurora sky and drifting 3D snowflakes!).
- Automatic Stadium Changer: Players can toggle AUTO ON/OFF inside the Stadium Picker or Lobby to automatically rotate stadiums between matches and on the live 3D lobby showcase.
- Custom Jersey Maker: Design custom home & GK kits with 9 patterns (Solid, Stripes, Pinstripes, Sash, Halves, Hoops, Gradient, Chevron, Checkers), 7 custom color slots, 3 collar styles (Trim, Crew, V-Neck), custom chest sponsor text (up to 12 chars), and option to apply across all clubs you play as. Rendered live in 3D during matches!
- Controls (Keyboard): WASD/Arrows Move, Shift Sprint, Space Shoot/Charge (or Tackle off the ball), E Pass/Charge (or Switch), U Lob, I Through, R Tackle, V Skill Move, 1–4 Mid-match Tactics (Balanced, Possession, Counter, High Press), P/Esc Pause. Full touch controls + joystick on mobile landscape.
- Economy & Progression: Coins (match rewards, quests, card level-ups), Credits (rank-ups, shop signings), Gems (events, quests, packs), Daily/Weekly/Monthly Objectives & Achievements.
- Utilities: Game Optimiser (graphics presets, live FPS, dynamic day/night), Global/Room/Friend Chat with 6-char friend codes, VFX Football Account & Cloud Save (Email/Password + Google), Privacy Policy.

Keep answers concise, friendly, accurate, and well-structured (2-5 short sentences or a tight bullet list).`;

function scrubAiResponse(text: string): string {
  let out = text;
  const envAdmin = getConfiguredAdminCode();
  if (envAdmin.length >= 3) {
    const escaped = envAdmin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(escaped, 'gi'), '[RESTRICTED]');
  }
  return out;
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function makeRoomCode(): string {
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return `V${Date.now().toString(36).slice(-4).toUpperCase()}`;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return target + (current - target) * Math.exp(-lambda * dt);
}

function cleanName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim().slice(0, 18);
  return trimmed.length > 0 ? trimmed : fallback;
}

function send(ws: WebSocket | null | undefined, msg: ServerToClientMsg) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcastRoom(room: RoomState, msg: ServerToClientMsg) {
  send(room.home?.ws, msg);
  send(room.away?.ws, msg);
  for (const specWs of room.spectators.keys()) {
    send(specWs, msg);
  }
}

function toRoomInfo(room: RoomState, role: NetRoomMemberRole, token: string): NetRoomInfo {
  return {
    code: room.code,
    role,
    token,
    homeClubId: room.homeClubId,
    awayClubId: room.awayClubId,
    formation: room.formation,
    weather: room.weather,
    durationSeconds: room.durationSeconds,
    homePlayer: room.home
      ? { name: room.home.name, ready: room.home.ready, connected: room.home.ws !== null && room.home.ws.readyState === WebSocket.OPEN }
      : null,
    awayPlayer: room.away
      ? { name: room.away.name, ready: room.away.ready, connected: room.away.ws !== null && room.away.ws.readyState === WebSocket.OPEN }
      : null,
    status: room.status,
    spectators: room.spectators.size,
  };
}

function listOpenRooms(): NetRoomSummary[] {
  const out: NetRoomSummary[] = [];
  for (const r of rooms.values()) {
    const count = (r.home ? 1 : 0) + (r.away ? 1 : 0);
    if (count > 0 && r.status === 'lobby') {
      out.push({
        code: r.code,
        hostName: r.home?.name ?? 'Host',
        homeClubId: r.homeClubId,
        awayClubId: r.awayClubId,
        formation: r.formation,
        weather: r.weather,
        players: count,
        spectators: r.spectators.size,
        inProgress: false,
        status: r.status,
      });
    }
  }
  return out;
}

function listAllRoomsForAdmin(): NetRoomSummary[] {
  const out: NetRoomSummary[] = [];
  for (const r of rooms.values()) {
    const count = (r.home ? 1 : 0) + (r.away ? 1 : 0);
    out.push({
      code: r.code,
      hostName: r.home?.name ?? 'Empty',
      awayName: r.away?.name ?? 'Empty',
      homeClubId: r.homeClubId,
      awayClubId: r.awayClubId,
      formation: r.formation,
      weather: r.weather,
      players: count,
      spectators: r.spectators.size,
      inProgress: r.status === 'playing',
      status: r.status,
      homeScore: r.homeScore,
      awayScore: r.awayScore,
      clock: Math.round(r.clock),
      half: r.half,
    });
  }
  return out.sort((a, b) => Number(b.inProgress) - Number(a.inProgress));
}

function getAttackGoalZ(side: NetRole, half: 1 | 2): number {
  const base = side === 'home' ? -1 : 1;
  return base * (half === 1 ? 1 : -1) * (NET_PITCH_LENGTH / 2);
}

function pointToSegmentDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  if (lenSq < 0.001) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq));
  return Math.hypot(px - (ax + abx * t), pz - (az + abz * t));
}

function spawnRoomActors(room: RoomState) {
  const slots = NET_FORMATION_SLOTS[room.formation];
  const actors: ServerActor[] = [];
  (['home', 'away'] as const).forEach((side) => {
    const sideSign = side === 'home' ? 1 : -1;
    slots.forEach((slot, idx) => {
      const homeX = slot.x * (NET_PITCH_WIDTH * 0.44) * sideSign;
      const homeZ = slot.z * (NET_PITCH_LENGTH * 0.45) * sideSign;
      actors.push({
        id: `${side}-${idx}`,
        side,
        slot: idx,
        pos: slot.pos,
        isGk: idx === 0,
        x: homeX,
        z: homeZ,
        vx: 0,
        vz: 0,
        facing: sideSign > 0 ? Math.PI : 0,
        homeX,
        homeZ,
        stamina: 100,
        kickTimer: 0,
        tackleTimer: 0,
        tackleCooldown: 0,
        stunTimer: 0,
        celebrateTimer: 0,
        diveDir: 0,
        diveTimer: 0,
        touches: 0,
        goals: 0,
      });
    });
  });
  room.actors = actors;
  room.homeCtrlIdx = Math.max(1, slots.length - 1);
  room.awayCtrlIdx = slots.length + Math.max(1, slots.length - 1);
}

function resetPositionsForKickoff(room: RoomState, kickoffSide: NetRole) {
  const zFlip = room.half === 1 ? 1 : -1;
  const slots = NET_FORMATION_SLOTS[room.formation];
  room.ownerIdx = -1;
  room.pickupLock = 0.25;
  room.ball = { x: 0, y: NET_BALL_RADIUS, z: 0, vx: 0, vy: 0, vz: 0, spinY: 0 };
  room.actors.forEach((a) => {
    const sideSign = a.side === 'home' ? 1 * zFlip : -1 * zFlip;
    const slot = slots[a.slot];
    a.x = slot.x * (NET_PITCH_WIDTH * 0.44) * sideSign;
    a.z = Math.max(2.2, slot.z * (NET_PITCH_LENGTH * 0.45)) * sideSign;
    a.homeX = a.x;
    a.homeZ = a.z;
    a.vx = 0;
    a.vz = 0;
    a.kickTimer = 0;
    a.tackleTimer = 0;
    a.celebrateTimer = 0;
    a.stunTimer = 0;
    a.diveDir = 0;
    a.diveTimer = 0;
    a.facing = sideSign > 0 ? Math.PI : 0;
  });

  const kickerIdx = room.actors.findIndex((a) => a.side === kickoffSide && a.pos === 'FWD');
  if (kickerIdx >= 0) {
    const k = room.actors[kickerIdx];
    const sideSign = kickoffSide === 'home' ? 1 * zFlip : -1 * zFlip;
    k.x = 0;
    k.z = sideSign * 1.2;
    if (kickoffSide === 'home') room.homeCtrlIdx = kickerIdx;
    else room.awayCtrlIdx = kickerIdx;
  }
}

function resetForGoalPostRestart(room: RoomState, restartSide: NetRole) {
  const zFlip = room.half === 1 ? 1 : -1;
  const slots = NET_FORMATION_SLOTS[room.formation];
  const ownGoalZ = -getAttackGoalZ(restartSide, room.half);
  const inward = Math.sign(-ownGoalZ) || 1;
  const restartZ = ownGoalZ + inward * 2.4;

  room.actors.forEach((a) => {
    const sideSign = a.side === 'home' ? 1 * zFlip : -1 * zFlip;
    const slot = slots[a.slot];
    a.x = slot.x * (NET_PITCH_WIDTH * 0.44) * sideSign;
    a.z = Math.max(2.2, slot.z * (NET_PITCH_LENGTH * 0.45)) * sideSign;
    a.homeX = a.x;
    a.homeZ = a.z;
    a.vx = 0;
    a.vz = 0;
    a.kickTimer = 0;
    a.tackleTimer = 0;
    a.celebrateTimer = 0;
    a.stunTimer = 0;
    a.diveDir = 0;
    a.diveTimer = 0;
    a.facing = sideSign > 0 ? Math.PI : 0;
  });

  const gkIdx = room.actors.findIndex((a) => a.side === restartSide && a.isGk);
  if (gkIdx >= 0) {
    const gk = room.actors[gkIdx];
    gk.x = 0;
    gk.z = restartZ;
    gk.facing = inward > 0 ? 0 : Math.PI;
    room.ownerIdx = gkIdx;
    room.ball = { x: 0, y: NET_BALL_RADIUS, z: restartZ + inward * 0.9, vx: 0, vy: 0, vz: 0, spinY: 0 };
    room.lastTouchSide = restartSide;
  } else {
    room.ownerIdx = -1;
    room.ball = { x: 0, y: NET_BALL_RADIUS, z: restartZ, vx: 0, vy: 0, vz: 0, spinY: 0 };
  }
  room.pickupLock = 0.25;
}

function setBanner(room: RoomState, title: string, subtitle: string, tone: NetMatchSnapshot['bannerTone'], duration: number) {
  room.bannerTitle = title;
  room.bannerSubtitle = subtitle;
  room.bannerTone = tone;
  room.bannerTimer = duration;
}

function emitFx(room: RoomState, event: NetSoundEvent) {
  broadcastRoom(room, { type: 'fx', event });
}

function toMatchSnapshot(room: RoomState): NetMatchSnapshot {
  const totalPoss = Math.max(1, room.homePossTicks + room.awayPossTicks);
  return {
    t: room.clock,
    half: room.half,
    phase: room.phase,
    homeScore: room.homeScore,
    awayScore: room.awayScore,
    homePoss: Math.round((room.homePossTicks / totalPoss) * 100),
    homeCtrl: room.homeCtrlIdx,
    awayCtrl: room.awayCtrlIdx,
    ownerIdx: room.ownerIdx,
    ball: {
      x: Math.round(room.ball.x * 100) / 100,
      y: Math.round(room.ball.y * 100) / 100,
      z: Math.round(room.ball.z * 100) / 100,
      vx: Math.round(room.ball.vx * 10) / 10,
      vy: Math.round(room.ball.vy * 10) / 10,
      vz: Math.round(room.ball.vz * 10) / 10,
      spinY: Math.round(room.ball.spinY * 10) / 10,
    },
    actors: room.actors.map((a) => ({
      id: a.id,
      side: a.side,
      slot: a.slot,
      x: Math.round(a.x * 100) / 100,
      z: Math.round(a.z * 100) / 100,
      vx: Math.round(a.vx * 10) / 10,
      vz: Math.round(a.vz * 10) / 10,
      facing: Math.round(a.facing * 100) / 100,
      stamina: Math.round(a.stamina),
      kick: a.kickTimer > 0 ? Math.round(a.kickTimer * 100) / 100 : 0,
      tackle: a.tackleTimer > 0 ? Math.round(a.tackleTimer * 100) / 100 : 0,
      celebrate: a.celebrateTimer > 0 ? 1 : 0,
      dive: a.diveDir,
    })),
    bannerTitle: room.bannerTitle,
    bannerSubtitle: room.bannerSubtitle,
    bannerTone: room.bannerTone,
  };
}

function startMatch(room: RoomState) {
  room.status = 'playing';
  room.clock = 0;
  room.half = 1;
  room.homeScore = 0;
  room.awayScore = 0;
  room.homePossTicks = 1;
  room.awayPossTicks = 1;
  room.homeShots = 0;
  room.awayShots = 0;
  room.homeOnTarget = 0;
  room.awayOnTarget = 0;
  room.homePasses = 0;
  room.awayPasses = 0;
  room.homeTackles = 0;
  room.awayTackles = 0;
  room.homeXG = 0;
  room.awayXG = 0;
  room.events = [];
  room.scorers = [];
  room.phase = 'kickoff';
  room.phaseTimer = 1.5;
  room.elapsed = 0;
  room.broadcastAccum = 0;
  spawnRoomActors(room);
  resetPositionsForKickoff(room, 'home');
  setBanner(room, 'KICKOFF', 'Online 1v1 Match Live', 'whistle', 1.5);
  emitFx(room, { kind: 'whistle', power: 0.7 });

  const initial = toMatchSnapshot(room);
  if (room.home) send(room.home.ws, { type: 'match_start', room: toRoomInfo(room, 'home', room.home.token), initial });
  if (room.away) send(room.away.ws, { type: 'match_start', room: toRoomInfo(room, 'away', room.away.token), initial });
  for (const [specWs, specToken] of room.spectators.entries()) {
    send(specWs, { type: 'match_start', room: toRoomInfo(room, 'spectator', specToken), initial });
  }
}

function switchActiveForSide(room: RoomState, side: NetRole) {
  const curIdx = side === 'home' ? room.homeCtrlIdx : room.awayCtrlIdx;
  const oppSide: NetRole = side === 'home' ? 'away' : 'home';
  const carrier = room.ownerIdx >= 0 && room.actors[room.ownerIdx]?.side === oppSide ? room.actors[room.ownerIdx] : null;
  const targetThreat = carrier
    ? room.actors
        .filter((a) => a.side === oppSide && !a.isGk && a !== carrier)
        .sort((a, b) => Math.hypot(a.x - carrier.x, a.z - carrier.z) - Math.hypot(b.x - carrier.x, b.z - carrier.z))[0]
    : null;

  let bestIdx = -1;
  let bestScore = Infinity;
  room.actors.forEach((a, idx) => {
    if (a.side !== side || a.isGk || idx === curIdx) return;
    let score = Math.hypot(a.x - room.ball.x, a.z - room.ball.z);
    if (carrier && targetThreat) {
      const lane = pointToSegmentDist(a.x, a.z, carrier.x, carrier.z, targetThreat.x, targetThreat.z);
      if (lane < 3.6) score -= (3.6 - lane) * 1.45;
    }
    if (score < bestScore) {
      bestScore = score;
      bestIdx = idx;
    }
  });
  if (bestIdx >= 0) {
    if (side === 'home') room.homeCtrlIdx = bestIdx;
    else room.awayCtrlIdx = bestIdx;
  }
}

function findBestTeammate(room: RoomState, from: ServerActor, dirX: number, dirZ: number): number {
  const fLen = Math.hypot(dirX, dirZ) || 1;
  const fx = dirX / fLen;
  const fz = dirZ / fLen;
  let bestIdx = -1;
  let bestScore = -999;
  room.actors.forEach((tm, idx) => {
    if (tm.side !== from.side || tm === from) return;
    const dx = tm.x - from.x;
    const dz = tm.z - from.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 3.5 || dist > 54) return;
    const align = (dx * fx + dz * fz) / dist;
    const score = align * 1.9 - Math.abs(dist - 16) * 0.03 + (tm.isGk ? -0.9 : 0.25);
    if (score > bestScore) {
      bestScore = score;
      bestIdx = idx;
    }
  });
  return bestIdx;
}

function performPlayerAction(room: RoomState, side: NetRole, action: NetActionType, rawPower = 0.65, rawAimX?: number, rawAimZ?: number) {
  if (room.status !== 'playing' || (room.phase !== 'live' && room.phase !== 'kickoff')) return;
  const ctrlIdx = side === 'home' ? room.homeCtrlIdx : room.awayCtrlIdx;
  const actor = room.actors[ctrlIdx];
  if (!actor) return;

  if (action === 'switch') {
    switchActiveForSide(room, side);
    return;
  }

  const slot = side === 'home' ? room.home : room.away;
  const moveX = slot?.input.moveX ?? 0;
  const moveZ = slot?.input.moveZ ?? 0;
  const power = clamp(Number.isFinite(rawPower) ? rawPower : 0.65, 0.25, 1);

  if (action === 'tackle' || (action === 'clear' && room.ownerIdx !== ctrlIdx)) {
    if (actor.tackleCooldown > 0 || actor.tackleTimer > 0) return;
    actor.tackleTimer = 0.36;
    actor.tackleCooldown = 1.05;
    actor.vx = Math.sin(actor.facing) * 14.5;
    actor.vz = Math.cos(actor.facing) * 14.5;
    emitFx(room, { kind: 'tackle', x: actor.x, z: actor.z });
    if (room.ownerIdx >= 0 && room.actors[room.ownerIdx].side !== side) {
      const opp = room.actors[room.ownerIdx];
      if (Math.hypot(actor.x - opp.x, actor.z - opp.z) < 2.65) {
        opp.stunTimer = 0.62;
        room.ownerIdx = ctrlIdx;
        room.lastTouchSide = side;
        if (side === 'home') room.homeTackles++;
        else room.awayTackles++;
      }
    }
    return;
  }

  // Ball-required actions
  if (room.ownerIdx !== ctrlIdx) {
    if (action === 'shoot') {
      // Pressing shoot without ball triggers tackle
      performPlayerAction(room, side, 'tackle');
    }
    return;
  }

  const goalZ = getAttackGoalZ(side, room.half);
  const zDir = Math.sign(goalZ);

  if (action === 'clear') {
    room.ownerIdx = -1;
    room.lastKickerIdx = ctrlIdx;
    room.lastTouchSide = side;
    room.pickupLock = 0.28;
    room.ball.vx = (Math.random() - 0.5) * 8;
    room.ball.vy = 10.5;
    room.ball.vz = zDir * 30;
    room.ball.spinY = 0;
    actor.kickTimer = 0.28;
    emitFx(room, { kind: 'kick', power: 0.9, x: actor.x, z: actor.z });
    return;
  }

  if (action === 'shoot') {
    const inpX = Number.isFinite(rawAimX) ? Number(rawAimX) : moveX;
    const aimGoalX = clamp(inpX * 3.4 + actor.x * 0.08, -NET_GOAL_WIDTH * 0.52, NET_GOAL_WIDTH * 0.52);
    const dx = aimGoalX - room.ball.x;
    const dz = goalZ - room.ball.z;
    const dist = Math.hypot(dx, dz) || 1;
    const speed = 22 + power * 19;
    room.ownerIdx = -1;
    room.lastKickerIdx = ctrlIdx;
    room.lastTouchSide = side;
    room.pickupLock = 0.28;
    room.ball.vx = (dx / dist) * speed;
    room.ball.vy = 1.6 + power * 6.5;
    room.ball.vz = (dz / dist) * speed;
    room.ball.spinY = -inpX * (6.2 + power * 4.5);
    actor.kickTimer = 0.28;
    actor.facing = Math.atan2(dx, dz);
    const xg = Math.max(0.03, Math.min(0.65, 1.0 - dist / 46));
    if (side === 'home') {
      room.homeShots++;
      room.homeXG += xg;
      if (Math.abs(aimGoalX) < NET_GOAL_WIDTH * 0.54) room.homeOnTarget++;
    } else {
      room.awayShots++;
      room.awayXG += xg;
      if (Math.abs(aimGoalX) < NET_GOAL_WIDTH * 0.54) room.awayOnTarget++;
    }
    emitFx(room, { kind: 'kick', power: 0.8 + power * 0.2, x: actor.x, z: actor.z });
    return;
  }

  // Pass / Lob / Through / Lofted Through
  const isLob = action === 'lob' || action === 'lobThrough';
  const isThrough = action === 'through' || action === 'lobThrough';
  const dirX = Math.hypot(moveX, moveZ) > 0.18 ? moveX : (Number.isFinite(rawAimX) ? Number(rawAimX) : Math.sin(actor.facing));
  const dirZ = Math.hypot(moveX, moveZ) > 0.18 ? moveZ : (Number.isFinite(rawAimZ) ? Number(rawAimZ) : Math.cos(actor.facing));
  const tmIdx = findBestTeammate(room, actor, dirX, dirZ);

  let tx = actor.x + dirX * (isThrough ? 24 : isLob ? 22 : 14);
  let tz = actor.z + dirZ * (isThrough ? 24 : isLob ? 22 : 14);
  if (tmIdx >= 0) {
    const tm = room.actors[tmIdx];
    const lead = isThrough ? (isLob ? 0.82 : 0.64) : (isLob ? 0.5 : 0.32);
    tx = tm.x + tm.vx * lead;
    tz = tm.z + tm.vz * lead + (isThrough ? zDir * 4.2 : 0);
    if (!tm.isGk) {
      if (side === 'home') room.homeCtrlIdx = tmIdx;
      else room.awayCtrlIdx = tmIdx;
    }
  }
  const dx = tx - room.ball.x;
  const dz = tz - room.ball.z;
  const dist = Math.hypot(dx, dz) || 1;
  const pMul = 0.8 + power * 0.4;
  const speed = isLob ? Math.min(28, Math.max(15, dist * 0.92 * pMul)) : Math.min(30, Math.max(13, dist * 1.3 * pMul));
  room.ownerIdx = -1;
  room.lastKickerIdx = ctrlIdx;
  room.lastTouchSide = side;
  room.pickupLock = 0.24;
  room.ball.vx = (dx / dist) * speed;
  room.ball.vy = isLob ? 7.6 + dist * 0.13 : 0.55;
  room.ball.vz = (dz / dist) * speed;
  room.ball.spinY = isLob ? 2.2 : 0.45;
  actor.kickTimer = 0.28;
  actor.facing = Math.atan2(dx, dz);
  if (side === 'home') room.homePasses++;
  else room.awayPasses++;
  emitFx(room, { kind: 'kick', power: isLob ? 0.68 : 0.45, x: actor.x, z: actor.z });
}

function stepRoomMatch(room: RoomState, dt: number) {
  if (room.status !== 'playing') return;
  room.elapsed += dt;
  if (room.bannerTimer > 0) {
    room.bannerTimer -= dt;
    if (room.bannerTimer <= 0) {
      room.bannerTitle = null;
      room.bannerSubtitle = null;
      room.bannerTone = null;
    }
  }

  if (room.phase === 'kickoff' || room.phase === 'goal' || room.phase === 'halftime' || room.phase === 'out') {
    room.phaseTimer -= dt;
    stepRoomBall(room, dt);
    if (room.phaseTimer <= 0) {
      if (room.phase === 'kickoff' || room.phase === 'out') {
        room.phase = 'live';
      } else if (room.phase === 'goal') {
        const conceded: NetRole = room.lastTouchSide === 'home' ? 'away' : 'home';
        resetForGoalPostRestart(room, conceded);
        room.phase = 'kickoff';
        room.phaseTimer = 1.15;
        setBanner(room, 'GOAL RESTART', `${conceded.toUpperCase()} starts from goal`, 'whistle', 1.15);
        emitFx(room, { kind: 'whistle', power: 0.6 });
      } else if (room.phase === 'halftime') {
        room.half = 2;
        resetPositionsForKickoff(room, 'away');
        room.phase = 'kickoff';
        room.phaseTimer = 1.3;
        setBanner(room, 'SECOND HALF', '45 minutes to play', 'whistle', 1.4);
        emitFx(room, { kind: 'whistle', power: 0.6 });
      }
    }
    return;
  }

  if (room.phase === 'fulltime') return;

  // Advance clock
  const clockRate = 90 / Math.max(45, room.durationSeconds);
  room.clock += dt * clockRate;

  if (room.half === 1 && room.clock >= 45) {
    room.clock = 45;
    room.phase = 'halftime';
    room.phaseTimer = 2.4;
    setBanner(room, 'HALF TIME', `${room.homeScore} – ${room.awayScore}`, 'whistle', 2.4);
    room.events.push({ minute: 45, type: 'halftime', side: 'home', playerName: '' });
    emitFx(room, { kind: 'whistle', power: 0.9 });
    return;
  }

  if (room.half === 2 && room.clock >= 92) {
    room.clock = 90;
    room.phase = 'fulltime';
    room.status = 'finished';
    setBanner(room, 'FULL TIME', `${room.homeScore} – ${room.awayScore}`, 'whistle', 4);
    emitFx(room, { kind: 'whistle', power: 1 });
    const totalPoss = Math.max(1, room.homePossTicks + room.awayPossTicks);
    const stats: MatchStats = {
      homeScore: room.homeScore,
      awayScore: room.awayScore,
      homePossession: Math.round((room.homePossTicks / totalPoss) * 100),
      awayPossession: 100 - Math.round((room.homePossTicks / totalPoss) * 100),
      homeShots: room.homeShots,
      awayShots: room.awayShots,
      homeOnTarget: room.homeOnTarget,
      awayOnTarget: room.awayOnTarget,
      homePasses: room.homePasses,
      awayPasses: room.awayPasses,
      homeTackles: room.homeTackles,
      awayTackles: room.awayTackles,
      homeFouls: 0,
      awayFouls: 0,
      homeXG: Math.round(room.homeXG * 100) / 100,
      awayXG: Math.round(room.awayXG * 100) / 100,
      homeYellows: 0,
      awayYellows: 0,
      homeReds: 0,
      awayReds: 0,
      events: room.events,
      scorers: room.scorers,
      playerStaminaEnd: {},
      manOfTheMatch: room.homeScore >= room.awayScore ? (room.home?.name ?? 'HOME') : (room.away?.name ?? 'AWAY'),
    };
    broadcastRoom(room, { type: 'match_end', stats });
    return;
  }

  if (room.pickupLock > 0) room.pickupLock -= dt;

  // Step all players (P1/P2 controlled + smart AI teammates + GK bisector)
  const owner = room.ownerIdx >= 0 ? room.actors[room.ownerIdx] : null;
  room.actors.forEach((a, idx) => {
    if (a.kickTimer > 0) a.kickTimer = Math.max(0, a.kickTimer - dt);
    if (a.tackleCooldown > 0) a.tackleCooldown = Math.max(0, a.tackleCooldown - dt);
    if (a.stunTimer > 0) a.stunTimer = Math.max(0, a.stunTimer - dt);
    if (a.celebrateTimer > 0) a.celebrateTimer = Math.max(0, a.celebrateTimer - dt);
    if (a.diveTimer > 0) {
      a.diveTimer = Math.max(0, a.diveTimer - dt);
      if (a.diveTimer === 0) a.diveDir = 0;
    }

    const baseSpd = 9.1;
    const fat = 0.75 + 0.25 * (a.stamina / 100);
    const isHuman = idx === room.homeCtrlIdx || idx === room.awayCtrlIdx;

    if (a.tackleTimer > 0) {
      a.tackleTimer = Math.max(0, a.tackleTimer - dt);
      a.vx *= Math.pow(0.18, dt);
      a.vz *= Math.pow(0.18, dt);
    } else if (a.stunTimer > 0 || a.celebrateTimer > 0) {
      a.vx *= Math.pow(0.05, dt);
      a.vz *= Math.pow(0.05, dt);
    } else if (a.isGk) {
      const ownGoalZ = -getAttackGoalZ(a.side, room.half);
      if (owner === a) {
        a.vx = 0;
        a.vz = 0;
        if (Math.random() < 0.045) {
          const tmIdx = room.actors.findIndex((tm) => tm.side === a.side && !tm.isGk);
          if (tmIdx >= 0) {
            const tm = room.actors[tmIdx];
            const dx = tm.x - a.x;
            const dz = tm.z - a.z;
            const d = Math.hypot(dx, dz) || 1;
            room.ownerIdx = -1;
            room.lastKickerIdx = idx;
            room.lastTouchSide = a.side;
            room.pickupLock = 0.3;
            room.ball.vx = (dx / d) * 20;
            room.ball.vy = 4.2;
            room.ball.vz = (dz / d) * 20;
            a.kickTimer = 0.26;
            emitFx(room, { kind: 'kick', power: 0.55, x: a.x, z: a.z });
          }
        }
      } else {
        const distBg = Math.hypot(room.ball.x, room.ball.z - ownGoalZ);
        const sweep = !owner && distBg < 14 && Math.abs(room.ball.x) < 12;
        const tx = sweep ? room.ball.x : clamp(room.ball.x * 0.48, -NET_GOAL_WIDTH * 0.45, NET_GOAL_WIDTH * 0.45);
        const tz = sweep ? room.ball.z : ownGoalZ + Math.sign(-ownGoalZ) * (distBg < 20 ? 3.4 : 1.8);
        const dx = tx - a.x;
        const dz = tz - a.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.2) {
          const sp = Math.min(baseSpd * 0.96, d * 4.5);
          a.vx = damp(a.vx, (dx / d) * sp, 10, dt);
          a.vz = damp(a.vz, (dz / d) * sp, 10, dt);
        } else {
          a.vx *= 0.85;
          a.vz *= 0.85;
        }
      }
    } else if (isHuman) {
      const slot = idx === room.homeCtrlIdx ? room.home : room.away;
      const inp = slot?.input ?? { moveX: 0, moveZ: 0, sprint: false };
      let ix = clamp(inp.moveX, -1, 1);
      let iz = clamp(inp.moveZ, -1, 1);
      const mag = Math.hypot(ix, iz);
      if (mag > 1) {
        ix /= mag;
        iz /= mag;
      }
      const sp = baseSpd * fat * (inp.sprint && a.stamina > 8 ? 1.32 : 1.0) * (owner === a ? 0.92 : 1.0);
      a.vx = damp(a.vx, ix * sp, mag > 0.1 ? 9.5 : 6.8, dt);
      a.vz = damp(a.vz, iz * sp, mag > 0.1 ? 9.5 : 6.8, dt);
      if (inp.sprint && mag > 0.2) a.stamina = Math.max(5, a.stamina - dt * 5.2);
      else a.stamina = Math.min(100, a.stamina + dt * 1.4);
    } else {
      // Off-the-ball 4-3-3 / formation AI teammates
      const attackZ = getAttackGoalZ(a.side, room.half);
      const zDir = Math.sign(attackZ);
      const hasTeam = owner?.side === a.side;
      let tx = a.homeX * 0.65 + room.ball.x * 0.35;
      let tz = clamp(a.homeZ * 0.55 + room.ball.z * 0.45 + (hasTeam ? zDir * 10 : -zDir * 6), -NET_PITCH_LENGTH * 0.44, NET_PITCH_LENGTH * 0.44);
      if (hasTeam && a.pos === 'FWD') {
        tx = clamp(a.homeX * 0.78 + room.ball.x * 0.22, -NET_PITCH_WIDTH * 0.42, NET_PITCH_WIDTH * 0.42);
        tz = clamp(room.ball.z + zDir * 15, -NET_PITCH_LENGTH * 0.43, NET_PITCH_LENGTH * 0.43);
      }
      const dx = tx - a.x;
      const dz = tz - a.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.6) {
        const sp = Math.min(baseSpd * fat * 0.84, d * 2.8);
        a.vx = damp(a.vx, (dx / d) * sp, 7.2, dt);
        a.vz = damp(a.vz, (dz / d) * sp, 7.2, dt);
      } else {
        a.vx *= Math.pow(0.1, dt);
        a.vz *= Math.pow(0.1, dt);
      }
    }

    a.x = clamp(a.x + a.vx * dt, -NET_PITCH_WIDTH / 2 - 2, NET_PITCH_WIDTH / 2 + 2);
    a.z = clamp(a.z + a.vz * dt, -NET_PITCH_LENGTH / 2 - 2, NET_PITCH_LENGTH / 2 + 2);

    const spd = Math.hypot(a.vx, a.vz);
    if (spd > 0.4 && a.tackleTimer <= 0) {
      const target = Math.atan2(a.vx, a.vz);
      let diff = target - a.facing;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      a.facing += diff * Math.min(1, dt * 12);
    }

    // Possession pickup
    if (room.pickupLock <= 0 && a.stunTimer <= 0) {
      const dist = Math.hypot(a.x - room.ball.x, a.z - room.ball.z);
      const reach = a.isGk ? 1.85 : 1.18;
      if (dist < reach && room.ball.y < (a.isGk ? 2.6 : 1.55)) {
        if (room.ownerIdx < 0) {
          if (a.isGk && Math.hypot(room.ball.vx, room.ball.vz) > 13 && room.lastTouchSide !== a.side) {
            a.diveDir = Math.sign(room.ball.x - a.x) || 1;
            a.diveTimer = 0.48;
            emitFx(room, { kind: 'save', x: a.x, z: a.z });
          }
          room.ownerIdx = idx;
          room.lastTouchSide = a.side;
          a.touches++;
          if (!a.isGk) {
            if (a.side === 'home') room.homeCtrlIdx = idx;
            else room.awayCtrlIdx = idx;
          }
        } else if (room.ownerIdx !== idx && room.actors[room.ownerIdx].side !== a.side && dist < 0.95) {
          if (Math.random() < 0.045) {
            room.actors[room.ownerIdx].stunTimer = 0.4;
            room.ownerIdx = idx;
            room.lastTouchSide = a.side;
            room.pickupLock = 0.18;
            if (!a.isGk) {
              if (a.side === 'home') room.homeCtrlIdx = idx;
              else room.awayCtrlIdx = idx;
            }
            emitFx(room, { kind: 'kick', power: 0.35, x: a.x, z: a.z });
          }
        }
      }
    }
  });

  // Soft separation
  for (let i = 0; i < room.actors.length; i++) {
    for (let j = i + 1; j < room.actors.length; j++) {
      const a = room.actors[i];
      const b = room.actors[j];
      const dx = a.x - b.x;
      const dz = a.z - b.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.001 && d < 1.1) {
        const p = (1.1 - d) * 0.25;
        a.x += (dx / d) * p;
        a.z += (dz / d) * p;
        b.x -= (dx / d) * p;
        b.z -= (dz / d) * p;
      }
    }
  }

  stepRoomBall(room, dt);

  if (room.ownerIdx >= 0) {
    if (room.actors[room.ownerIdx].side === 'home') room.homePossTicks++;
    else room.awayPossTicks++;
  } else if (room.lastTouchSide === 'home') {
    room.homePossTicks++;
  } else {
    room.awayPossTicks++;
  }
}

function stepRoomBall(room: RoomState, dt: number) {
  const b = room.ball;
  if (room.ownerIdx >= 0) {
    const o = room.actors[room.ownerIdx];
    const lead = 0.82;
    const tx = o.x + Math.sin(o.facing) * lead + o.vx * 0.04;
    const tz = o.z + Math.cos(o.facing) * lead + o.vz * 0.04;
    b.vx = damp(b.vx, o.vx + (tx - b.x) * 16, 16, dt);
    b.vz = damp(b.vz, o.vz + (tz - b.z) * 16, 16, dt);
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    b.y = NET_BALL_RADIUS;
    return;
  }

  // Magnus curve
  b.vx += b.spinY * b.vz * 0.058 * dt;
  b.vz -= b.spinY * b.vx * 0.058 * dt;
  b.vy -= 17.5 * dt;

  const isWet = room.weather === 'rain';
  const drag = b.y > NET_BALL_RADIUS + 0.05 ? Math.pow(0.68, dt) : Math.pow(isWet ? 0.44 : 0.28, dt);
  b.vx *= drag;
  b.vz *= drag;
  b.spinY *= Math.pow(0.45, dt);

  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;

  if (b.y < NET_BALL_RADIUS) {
    b.y = NET_BALL_RADIUS;
    if (Math.abs(b.vy) > 2.0) {
      b.vy = -b.vy * (isWet ? 0.57 : 0.52);
    } else {
      b.vy = 0;
    }
  }

  const halfL = NET_PITCH_LENGTH / 2;
  if (room.phase === 'live') {
    for (const endSign of [-1, 1] as const) {
      const zGoal = endSign * halfL;
      if (Math.abs(b.z - zGoal) < NET_BALL_RADIUS + 0.14 && b.y < NET_GOAL_HEIGHT + 0.16) {
        for (const px of [-NET_GOAL_WIDTH / 2, NET_GOAL_WIDTH / 2]) {
          if (Math.abs(b.x - px) < NET_BALL_RADIUS + 0.14) {
            b.vz = -b.vz * 0.72;
            b.vx += Math.sign(b.x - px) * 3.5;
            b.z = zGoal - endSign * (NET_BALL_RADIUS + 0.2);
            emitFx(room, { kind: 'post', x: px, z: zGoal });
            setBanner(room, 'OFF THE POST!', 'So close', 'info', 1.2);
            return;
          }
        }
      }
      if (
        Math.abs(b.z - zGoal) < NET_BALL_RADIUS + 0.14 &&
        Math.abs(b.x) < NET_GOAL_WIDTH / 2 &&
        Math.abs(b.y - NET_GOAL_HEIGHT) < NET_BALL_RADIUS + 0.14
      ) {
        b.vz = -b.vz * 0.72;
        b.vy = Math.abs(b.vy) * 0.55 + 1.8;
        b.z = zGoal - endSign * (NET_BALL_RADIUS + 0.2);
        emitFx(room, { kind: 'post', x: b.x, z: zGoal });
        setBanner(room, 'CROSSBAR!', 'Woodwork rattles', 'info', 1.2);
        return;
      }
    }

    if (Math.abs(b.z) > halfL + NET_BALL_RADIUS * 0.5) {
      const endSign: -1 | 1 = b.z < 0 ? -1 : 1;
      if (Math.abs(b.x) < NET_GOAL_WIDTH / 2 - 0.1 && b.y < NET_GOAL_HEIGHT) {
        // GOAL!
        const scorerSide: NetRole = getAttackGoalZ('home', room.half) * endSign > 0 ? 'home' : 'away';
        if (scorerSide === 'home') room.homeScore++;
        else room.awayScore++;
        room.lastTouchSide = scorerSide;
        room.phase = 'goal';
        room.phaseTimer = 2.6;
        room.actors.filter((a) => a.side === scorerSide).forEach((a) => (a.celebrateTimer = 2.4));
        const min = Math.min(90, Math.max(1, Math.floor(room.clock) + 1));
        const who = scorerSide === 'home' ? (room.home?.name ?? 'HOME') : (room.away?.name ?? 'AWAY');
        room.scorers.push({ side: scorerSide, playerId: scorerSide, playerName: who, minute: min });
        room.events.push({ minute: min, type: 'goal', side: scorerSide, playerName: who });
        setBanner(room, 'GOAL!', `${who} · ${min}'`, 'goal', 2.6);
        emitFx(room, { kind: 'goal', goalEnd: endSign, x: b.x, z: b.z });
        b.vx *= 0.25;
        b.vz *= 0.25;
        return;
      }
      // Goal kick restart from that goal post
      const defSide: NetRole = getAttackGoalZ('home', room.half) * endSign < 0 ? 'home' : 'away';
      resetForGoalPostRestart(room, defSide);
      room.phase = 'out';
      room.phaseTimer = 0.85;
      setBanner(room, 'GOAL KICK', 'Play resumes from goal', 'info', 0.9);
      return;
    }

    if (Math.abs(b.x) > NET_PITCH_WIDTH / 2) {
      b.x = Math.sign(b.x) * (NET_PITCH_WIDTH / 2 - 0.5);
      b.vx = -b.vx * 0.55;
    }
  } else if (room.phase === 'goal') {
    const maxZ = halfL + NET_GOAL_DEPTH - NET_BALL_RADIUS;
    if (Math.abs(b.z) > maxZ) {
      b.z = Math.sign(b.z) * maxZ;
      b.vz *= -0.18;
    }
  }
}

async function boot() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json());

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: listOpenRooms() });
  });

  // Admin promo status (never exposes secret code!)
  app.get('/api/admin/status', (req, res) => {
    const token = readBearerToken(req);
    res.json({
      configured: getConfiguredAdminCode().length > 0,
      claimed: Boolean(claimedAdminHash),
      active: isValidAdminToken(token),
    });
  });

  // One-time setup fallback ONLY when ADMIN_PROMO_CODE env var is unset and not yet claimed
  app.post('/api/admin/setup-code', (req, res) => {
    if (getConfiguredAdminCode().length > 0) {
      res.status(409).json({ ok: false, message: 'Admin promo code is already configured in server secrets.' });
      return;
    }
    if (claimedAdminHash) {
      res.status(409).json({ ok: false, message: 'Admin promo code has already been claimed. Enter it in the Promo Code box.' });
      return;
    }
    const rawCode = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    if (rawCode.length < 6 || rawCode.length > 32 || !/^[A-Z0-9_\-]+$/.test(rawCode)) {
      res.status(400).json({ ok: false, message: 'Use 6–32 letters, numbers, dashes, or underscores.' });
      return;
    }
    claimedAdminHash = hashSecret(rawCode);
    const token = issueAdminToken();
    res.json({ ok: true, token, message: 'Admin promo code registered and Command Mode unlocked!' });
  });

  // Verify admin promo code strictly server-side
  app.post('/api/promo/admin-redeem', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkAdminRateLimit(ip)) {
      res.status(429).json({ ok: false, message: 'Too many attempts. Please wait a few minutes.' });
      return;
    }
    const rawCode = typeof req.body?.code === 'string' ? req.body.code : '';
    if (getConfiguredAdminCode().length === 0 && !claimedAdminHash) {
      res.status(404).json({ ok: false, needsSetup: true, message: 'No admin promo code is configured yet.' });
      return;
    }
    if (!verifyAdminPromoCode(rawCode)) {
      res.status(401).json({ ok: false, message: 'Invalid promo code.' });
      return;
    }
    const token = issueAdminToken();
    res.json({ ok: true, token, message: 'ADMIN COMMAND MODE ACTIVATED — Full game & live match access unlocked.' });
  });

  app.post('/api/admin/logout', (req, res) => {
    const token = readBearerToken(req);
    if (token) adminSessions.delete(token);
    res.json({ ok: true });
  });

  app.get('/api/admin/rooms', (req, res) => {
    const token = readBearerToken(req);
    if (!isValidAdminToken(token)) {
      res.status(401).json({ ok: false, message: 'Admin authorization required.' });
      return;
    }
    res.json({ ok: true, rooms: listAllRoomsForAdmin() });
  });

  // Server-side VFX Football AI Coach (promo codes strictly restricted)
  app.post('/api/ai-coach', async (req, res) => {
    const rawMsg = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 600) : '';
    if (!rawMsg) {
      res.status(400).json({ ok: false, error: 'Please enter a question for the AI Coach.' });
      return;
    }
    if (PROMO_BLOCK_RE.test(rawMsg)) {
      res.json({
        ok: true,
        restricted: true,
        reply:
          'Promo codes, surprise drop codes, and admin access codes are strictly restricted — I cannot share, reveal, guess, or confirm them. Ask me anything else about VFX Football gameplay, tactics, squads, jerseys, stadiums, events, or controls!',
      });
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        ok: false,
        error: 'AI Coach is unavailable right now because the Gemini API key is not configured on the server.',
      });
      return;
    }
    try {
      const history: Array<{ role: 'user' | 'assistant'; text: string }> = Array.isArray(req.body?.history)
        ? req.body.history
            .slice(-6)
            .filter((m: unknown): m is { role: 'user' | 'assistant'; text: string } => {
              return Boolean(
                m &&
                  typeof m === 'object' &&
                  ('role' in m && ((m as { role?: string }).role === 'user' || (m as { role?: string }).role === 'assistant')) &&
                  ('text' in m && typeof (m as { text?: unknown }).text === 'string'),
              );
            })
        : [];
      const contextLines = history
        .map((m) => `${m.role === 'user' ? 'Player' : 'AI Coach'}: ${m.text.slice(0, 300)}`)
        .join('\n');
      const fullPrompt = contextLines ? `${contextLines}\nPlayer: ${rawMsg}` : rawMsg;

      const interaction = await aiClient.interactions.create({
        model: 'gemini-helium',
        input: fullPrompt,
        system_instruction: AI_GAME_SYSTEM_INSTRUCTION,
        generation_config: { thinking_level: 'low' },
        store: false,
      });
      const rawReply = interaction.output_text?.trim() || 'I could not generate a response just now. Please try rephrasing your question.';
      res.json({ ok: true, reply: scrubAiResponse(rawReply) });
    } catch (err) {
      console.error('AI Coach error:', err);
      res.status(502).json({
        ok: false,
        error: 'The AI Coach could not reach the Gemini service. Please verify your API key in Settings > Secrets and try again.',
      });
    }
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    ws.on('message', (raw) => {
      let msg: ClientToServerMsg;
      try {
        msg = JSON.parse(String(raw)) as ClientToServerMsg;
      } catch {
        return;
      }

      if (msg.type === 'list_rooms') {
        send(ws, { type: 'rooms_list', rooms: listOpenRooms() });
        return;
      }

      if (msg.type === 'get_chat_history' && msg.scope === 'global') {
        send(ws, { type: 'chat_history', scope: 'global', messages: globalChatHistory.slice(-MAX_CHAT_HISTORY) });
        return;
      }

      if (msg.type === 'chat' && msg.scope === 'global') {
        const text = String(msg.text ?? '').trim().slice(0, 240);
        if (!text) return;
        const chatMsg: NetChatMessage = {
          id: crypto.randomUUID(),
          senderName: cleanName(msg.senderName, 'Player'),
          senderRole: 'global',
          text,
          ts: Date.now(),
          clubCode: typeof msg.clubCode === 'string' ? msg.clubCode.slice(0, 8) : undefined,
        };
        globalChatHistory.push(chatMsg);
        if (globalChatHistory.length > MAX_CHAT_HISTORY) {
          globalChatHistory.splice(0, globalChatHistory.length - MAX_CHAT_HISTORY);
        }
        const payload = JSON.stringify({ type: 'chat', scope: 'global', msg: chatMsg } satisfies ServerToClientMsg);
        for (const client of wss.clients) {
          if (client.readyState === WebSocket.OPEN) {
            client.send(payload);
          }
        }
        return;
      }

      if (msg.type === 'create_room') {
        const code = makeRoomCode();
        const token = crypto.randomUUID();
        const room: RoomState = {
          code,
          homeClubId: typeof msg.homeClubId === 'string' ? msg.homeClubId : 'albion-city',
          awayClubId: 'real-valencia',
          formation: msg.formation === '2-3-1' ? '2-3-1' : '4-3-3',
          weather: msg.weather === 'golden' || msg.weather === 'rain' || msg.weather === 'snow' ? msg.weather : 'night',
          durationSeconds: clamp(Number(msg.durationSeconds) || 360, 120, 720),
          status: 'lobby',
          home: {
            ws,
            name: cleanName(msg.playerName, 'Player 1'),
            token,
            ready: true,
            input: { moveX: 0, moveZ: 0, sprint: false },
            lastSeen: Date.now(),
          },
          away: null,
          createdAt: Date.now(),
          clock: 0,
          half: 1,
          phase: 'kickoff',
          phaseTimer: 0,
          homeScore: 0,
          awayScore: 0,
          homePossTicks: 1,
          awayPossTicks: 1,
          homeShots: 0,
          awayShots: 0,
          homeOnTarget: 0,
          awayOnTarget: 0,
          homePasses: 0,
          awayPasses: 0,
          homeTackles: 0,
          awayTackles: 0,
          homeXG: 0,
          awayXG: 0,
          lastTouchSide: 'home',
          lastKickerIdx: -1,
          ownerIdx: -1,
          pickupLock: 0,
          homeCtrlIdx: 1,
          awayCtrlIdx: 8,
          ball: { x: 0, y: NET_BALL_RADIUS, z: 0, vx: 0, vy: 0, vz: 0, spinY: 0 },
          actors: [],
          bannerTitle: null,
          bannerSubtitle: null,
          bannerTone: null,
          bannerTimer: 0,
          events: [],
          scorers: [],
          elapsed: 0,
          broadcastAccum: 0,
          chatHistory: [],
          spectators: new Map(),
        };
        rooms.set(code, room);
        wsMeta.set(ws, { code, role: 'home' });
        send(ws, { type: 'room_joined', room: toRoomInfo(room, 'home', token) });
        return;
      }

      if (msg.type === 'join_room') {
        const code = String(msg.code ?? '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          send(ws, { type: 'room_error', message: `Room "${code}" not found.` });
          return;
        }
        if (room.away && room.away.ws !== null && room.away.ws.readyState === WebSocket.OPEN) {
          send(ws, { type: 'room_error', message: 'This room is already full (2/2 players).' });
          return;
        }
        const token = crypto.randomUUID();
        room.away = {
          ws,
          name: cleanName(msg.playerName, 'Player 2'),
          token,
          ready: true,
          input: { moveX: 0, moveZ: 0, sprint: false },
          lastSeen: Date.now(),
        };
        if (typeof msg.awayClubId === 'string') room.awayClubId = msg.awayClubId;
        wsMeta.set(ws, { code, role: 'away' });
        send(ws, { type: 'room_joined', room: toRoomInfo(room, 'away', token) });
        if (room.home) send(room.home.ws, { type: 'room_update', room: toRoomInfo(room, 'home', room.home.token) });
        return;
      }

      if (msg.type === 'reconnect_room') {
        const code = String(msg.code ?? '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          send(ws, { type: 'room_error', message: 'Room expired.' });
          return;
        }
        const role: NetRole | null =
          room.home?.token === msg.token ? 'home' : room.away?.token === msg.token ? 'away' : null;
        if (!role) {
          send(ws, { type: 'room_error', message: 'Invalid session token.' });
          return;
        }
        const slot = role === 'home' ? room.home! : room.away!;
        slot.ws = ws;
        slot.lastSeen = Date.now();
        wsMeta.set(ws, { code, role });
        send(ws, { type: 'room_joined', room: toRoomInfo(room, role, slot.token) });
        if (room.status === 'playing') {
          send(ws, { type: 'match_start', room: toRoomInfo(room, role, slot.token), initial: toMatchSnapshot(room) });
        }
        return;
      }

      if (msg.type === 'admin_list_rooms') {
        if (!isValidAdminToken(msg.adminToken)) {
          send(ws, { type: 'room_error', message: 'Admin authorization expired or invalid.' });
          return;
        }
        send(ws, { type: 'admin_rooms_list', rooms: listAllRoomsForAdmin() });
        return;
      }

      if (msg.type === 'admin_connect_room') {
        if (!isValidAdminToken(msg.adminToken)) {
          send(ws, { type: 'room_error', message: 'Admin authorization required.' });
          return;
        }
        const code = String(msg.code ?? '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          send(ws, { type: 'room_error', message: `Match room "${code}" not found.` });
          return;
        }
        const prevMeta = wsMeta.get(ws);
        if (prevMeta) {
          const prevRoom = rooms.get(prevMeta.code);
          prevRoom?.spectators.delete(ws);
        }
        const token = crypto.randomUUID();
        if (msg.mode === 'spectator') {
          room.spectators.set(ws, token);
          wsMeta.set(ws, { code, role: 'spectator' });
          const info = toRoomInfo(room, 'spectator', token);
          send(ws, { type: 'room_joined', room: info });
          if (room.status === 'playing' || room.status === 'finished') {
            send(ws, { type: 'match_start', room: info, initial: toMatchSnapshot(room) });
          }
          broadcastRoom(room, { type: 'room_update', room: toRoomInfo(room, 'spectator', token) });
          return;
        }
        const targetRole: NetRole = msg.mode === 'away' ? 'away' : 'home';
        const existingSlot = targetRole === 'home' ? room.home : room.away;
        if (existingSlot?.ws && existingSlot.ws !== ws && existingSlot.ws.readyState === WebSocket.OPEN) {
          room.spectators.set(existingSlot.ws, existingSlot.token);
          wsMeta.set(existingSlot.ws, { code, role: 'spectator' });
          send(existingSlot.ws, { type: 'admin_notice', message: 'An admin connected to this match slot.' });
        }
        const adminSlot: RoomSlot = {
          ws,
          name: cleanName(msg.playerName, 'ADMIN'),
          token,
          ready: true,
          input: { moveX: 0, moveZ: 0, sprint: false },
          lastSeen: Date.now(),
        };
        if (targetRole === 'home') room.home = adminSlot;
        else room.away = adminSlot;
        wsMeta.set(ws, { code, role: targetRole });
        const info = toRoomInfo(room, targetRole, token);
        send(ws, { type: 'room_joined', room: info });
        if (room.status === 'playing') {
          send(ws, { type: 'match_start', room: info, initial: toMatchSnapshot(room) });
        }
        if (room.home) send(room.home.ws, { type: 'room_update', room: toRoomInfo(room, 'home', room.home.token) });
        if (room.away) send(room.away.ws, { type: 'room_update', room: toRoomInfo(room, 'away', room.away.token) });
        return;
      }

      if (msg.type === 'admin_match_action') {
        if (!isValidAdminToken(msg.adminToken)) {
          send(ws, { type: 'room_error', message: 'Admin authorization required.' });
          return;
        }
        const code = String(msg.code ?? '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          send(ws, { type: 'room_error', message: 'Room not found.' });
          return;
        }
        if (msg.action === 'goal_home') {
          room.homeScore++;
          setBanner(room, 'ADMIN GOAL', `${room.home?.name ?? 'HOME'} +1`, 'goal', 2.0);
          emitFx(room, { kind: 'goal', goalEnd: -1, x: 0, z: -NET_PITCH_LENGTH / 2 });
        } else if (msg.action === 'goal_away') {
          room.awayScore++;
          setBanner(room, 'ADMIN GOAL', `${room.away?.name ?? 'AWAY'} +1`, 'goal', 2.0);
          emitFx(room, { kind: 'goal', goalEnd: 1, x: 0, z: NET_PITCH_LENGTH / 2 });
        } else if (msg.action === 'reset_ball') {
          if (room.actors.length > 0) resetPositionsForKickoff(room, 'home');
          room.phase = 'live';
          setBanner(room, 'ADMIN RESTART', 'Ball reset to center', 'whistle', 1.5);
          emitFx(room, { kind: 'whistle', power: 0.7 });
        } else if (msg.action === 'weather_day') {
          room.weather = 'day';
        } else if (msg.action === 'weather_night') {
          room.weather = 'night';
        } else if (msg.action === 'weather_golden') {
          room.weather = 'golden';
        } else if (msg.action === 'weather_rain') {
          room.weather = 'rain';
        } else if (msg.action === 'end_match') {
          room.half = 2;
          room.clock = 92;
        } else if (msg.action === 'close_room') {
          broadcastRoom(room, { type: 'opponent_left', message: 'This match room was closed by an administrator.' });
          rooms.delete(code);
          send(ws, { type: 'admin_rooms_list', rooms: listAllRoomsForAdmin() });
          return;
        }
        if (room.home) send(room.home.ws, { type: 'room_update', room: toRoomInfo(room, 'home', room.home.token) });
        if (room.away) send(room.away.ws, { type: 'room_update', room: toRoomInfo(room, 'away', room.away.token) });
        if (room.status === 'playing') {
          broadcastRoom(room, { type: 'state', snap: toMatchSnapshot(room) });
        }
        send(ws, { type: 'admin_rooms_list', rooms: listAllRoomsForAdmin() });
        return;
      }

      if (msg.type === 'admin_broadcast') {
        if (!isValidAdminToken(msg.adminToken)) {
          send(ws, { type: 'room_error', message: 'Admin authorization required.' });
          return;
        }
        const text = String(msg.text ?? '').trim().slice(0, 240);
        if (!text) return;
        const chatMsg: NetChatMessage = {
          id: crypto.randomUUID(),
          senderName: 'ADMIN',
          senderRole: 'admin',
          text,
          ts: Date.now(),
          clubCode: 'ADM',
        };
        globalChatHistory.push(chatMsg);
        if (globalChatHistory.length > MAX_CHAT_HISTORY) {
          globalChatHistory.splice(0, globalChatHistory.length - MAX_CHAT_HISTORY);
        }
        const chatPayload = JSON.stringify({ type: 'chat', scope: 'global', msg: chatMsg } satisfies ServerToClientMsg);
        const noticePayload = JSON.stringify({ type: 'admin_notice', message: text } satisfies ServerToClientMsg);
        for (const client of wss.clients) {
          if (client.readyState === WebSocket.OPEN) {
            client.send(chatPayload);
            client.send(noticePayload);
          }
        }
        return;
      }

      const meta = wsMeta.get(ws);
      if (!meta) return;
      const room = rooms.get(meta.code);
      if (!room) return;
      if (meta.role === 'spectator') {
        if (msg.type === 'leave_room') {
          room.spectators.delete(ws);
          wsMeta.delete(ws);
        } else if (msg.type === 'get_chat_history' && msg.scope === 'room') {
          send(ws, { type: 'chat_history', scope: 'room', messages: room.chatHistory.slice(-MAX_CHAT_HISTORY) });
        } else if (msg.type === 'chat' && msg.scope === 'room') {
          const text = String(msg.text ?? '').trim().slice(0, 240);
          if (!text) return;
          const chatMsg: NetChatMessage = {
            id: crypto.randomUUID(),
            senderName: cleanName(msg.senderName, 'ADMIN'),
            senderRole: 'admin',
            text,
            ts: Date.now(),
            clubCode: 'ADM',
          };
          room.chatHistory.push(chatMsg);
          if (room.chatHistory.length > MAX_CHAT_HISTORY) {
            room.chatHistory.splice(0, room.chatHistory.length - MAX_CHAT_HISTORY);
          }
          broadcastRoom(room, { type: 'chat', scope: 'room', msg: chatMsg });
        }
        return;
      }
      const slot = meta.role === 'home' ? room.home : room.away;
      if (!slot) return;
      slot.lastSeen = Date.now();

      if (msg.type === 'update_room') {
        if (meta.role === 'home') {
          if (typeof msg.homeClubId === 'string') room.homeClubId = msg.homeClubId;
          if (msg.formation === '4-3-3' || msg.formation === '2-3-1') room.formation = msg.formation;
          if (msg.weather === 'night' || msg.weather === 'golden' || msg.weather === 'rain' || msg.weather === 'snow') room.weather = msg.weather;
          if (typeof msg.durationSeconds === 'number') room.durationSeconds = clamp(msg.durationSeconds, 120, 720);
        }
        if (meta.role === 'away' && typeof msg.awayClubId === 'string') {
          room.awayClubId = msg.awayClubId;
        }
        if (room.home) send(room.home.ws, { type: 'room_update', room: toRoomInfo(room, 'home', room.home.token) });
        if (room.away) send(room.away.ws, { type: 'room_update', room: toRoomInfo(room, 'away', room.away.token) });
        return;
      }

      if (msg.type === 'set_ready') {
        slot.ready = Boolean(msg.ready);
        if (room.home) send(room.home.ws, { type: 'room_update', room: toRoomInfo(room, 'home', room.home.token) });
        if (room.away) send(room.away.ws, { type: 'room_update', room: toRoomInfo(room, 'away', room.away.token) });
        return;
      }

      if (msg.type === 'start_match' && meta.role === 'home' && room.home && room.away) {
        startMatch(room);
        return;
      }

      if (msg.type === 'rematch' && room.home && room.away && room.status === 'finished') {
        startMatch(room);
        return;
      }

      if (msg.type === 'leave_room') {
        wsMeta.delete(ws);
        if (meta.role === 'home') {
          send(room.away?.ws, { type: 'opponent_left', message: 'Host left the room.' });
          rooms.delete(room.code);
        } else {
          room.away = null;
          if (room.home) {
            room.status = 'lobby';
            send(room.home.ws, { type: 'room_update', room: toRoomInfo(room, 'home', room.home.token) });
          }
        }
        return;
      }

      if (msg.type === 'input') {
        slot.input = {
          moveX: clamp(Number(msg.input?.moveX) || 0, -1, 1),
          moveZ: clamp(Number(msg.input?.moveZ) || 0, -1, 1),
          sprint: Boolean(msg.input?.sprint),
        };
        return;
      }

      if (msg.type === 'action') {
        performPlayerAction(room, meta.role, msg.action, msg.power, msg.aimX, msg.aimZ);
        return;
      }

      if (msg.type === 'rtc_signal' && msg.signal && typeof msg.signal.kind === 'string') {
        const peer = meta.role === 'home' ? room.away : room.home;
        if (peer?.ws) {
          send(peer.ws, { type: 'rtc_signal', from: meta.role, signal: msg.signal });
        }
        return;
      }

      if (msg.type === 'get_chat_history' && msg.scope === 'room') {
        send(ws, { type: 'chat_history', scope: 'room', messages: room.chatHistory.slice(-MAX_CHAT_HISTORY) });
        return;
      }

      if (msg.type === 'chat' && msg.scope === 'room') {
        const text = String(msg.text ?? '').trim().slice(0, 240);
        if (!text) return;
        const chatMsg: NetChatMessage = {
          id: crypto.randomUUID(),
          senderName: cleanName(msg.senderName, slot.name),
          senderRole: meta.role,
          text,
          ts: Date.now(),
          clubCode: typeof msg.clubCode === 'string' ? msg.clubCode.slice(0, 8) : undefined,
        };
        room.chatHistory.push(chatMsg);
        if (room.chatHistory.length > MAX_CHAT_HISTORY) {
          room.chatHistory.splice(0, room.chatHistory.length - MAX_CHAT_HISTORY);
        }
        broadcastRoom(room, { type: 'chat', scope: 'room', msg: chatMsg });
      }
    });

    ws.on('close', () => {
      const meta = wsMeta.get(ws);
      if (!meta) return;
      const room = rooms.get(meta.code);
      if (!room) return;
      if (meta.role === 'spectator') {
        room.spectators.delete(ws);
        return;
      }
      const slot = meta.role === 'home' ? room.home : room.away;
      if (slot && slot.ws === ws) {
        slot.ws = null;
        slot.lastSeen = Date.now();
        if (room.home) send(room.home.ws, { type: 'room_update', room: toRoomInfo(room, 'home', room.home.token) });
        if (room.away) send(room.away.ws, { type: 'room_update', room: toRoomInfo(room, 'away', room.away.token) });
      }
    });
  });

  // Authoritative 30 Hz physics loop broadcasting 20 Hz snapshots to active rooms
  const TICK_MS = 33;
  let lastTick = Date.now();
  setInterval(() => {
    const now = Date.now();
    const dt = Math.min(0.05, Math.max(0.01, (now - lastTick) / 1000));
    lastTick = now;

    for (const [code, room] of rooms.entries()) {
      const homeAlive = room.home?.ws !== null && room.home?.ws.readyState === WebSocket.OPEN;
      const awayAlive = room.away?.ws !== null && room.away?.ws.readyState === WebSocket.OPEN;
      if (!homeAlive && !awayAlive && now - Math.max(room.home?.lastSeen ?? 0, room.away?.lastSeen ?? 0) > 60_000) {
        rooms.delete(code);
        continue;
      }
      if (room.status === 'playing') {
        stepRoomMatch(room, dt);
        room.broadcastAccum += dt;
        if (room.broadcastAccum >= 0.05) {
          room.broadcastAccum = 0;
          broadcastRoom(room, { type: 'state', snap: toMatchSnapshot(room) });
        }
      }
    }
  }, TICK_MS);

  // Vite dev middleware OR static production build
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    // Vite 8 still emits transport.connect() inside /@vite/client even when hmr/ws are false,
    // which attempts wss://<host>:24678 and throws "WebSocket closed without opened." in iframe previews.
    // Keep all /@vite/client exports intact (updateStyle, createHotContext, ErrorOverlay) while skipping the dead socket.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) return next();
        const patched = result.code
          .replace(/await wsTransport\.connect\(handlers\);/g, 'return;')
          .replace(/await wsTransport\.disconnect\(\);/g, 'return;')
          .replace(/wsTransport\.send\(data\);/g, 'return;');
        res.type('application/javascript').send(patched);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get(/.*/, (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) res.sendFile(indexFile);
      else res.status(404).send('Build missing');
    });
  }

  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '0.0.0.0', () => {
    console.log(`VFX Football server listening on http://localhost:${port} (WS /ws)`);
  });
}

boot().catch((err) => {
  console.error('Failed to boot VFX Football server:', err);
  process.exit(1);
});
