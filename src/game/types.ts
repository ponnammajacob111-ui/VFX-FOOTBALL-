export type Position = 'GK' | 'DEF' | 'MID' | 'FWD';
export type FormationId = '2-2-2' | '2-3-1' | '3-2-1' | '1-3-2' | '4-3-3';
export type PlayStyleId = 'balanced' | 'press' | 'possession' | 'counter';
export type WeatherMode = 'day' | 'golden' | 'night' | 'rain' | 'snow';
export type DifficultyLevel = 'amateur' | 'semi-pro' | 'professional' | 'world-class' | 'legendary';
export type CameraPreset = 'broadcast' | 'pro' | 'dynamic' | 'tactical';
export type TrainingDrillId = 'free' | 'finishing' | 'passing' | 'slalom';
export type AppScreen =
  | 'title'
  | 'quick-setup'
  | 'bot-setup'
  | 'multiplayer'
  | 'career-create'
  | 'career-hub'
  | 'ultimate-team'
  | 'player-shop'
  | 'worlds-game'
  | 'live-hub'
  | 'training-setup'
  | 'match'
  | 'post-match';

export type KitPattern = 'solid' | 'stripes' | 'sash' | 'halves' | 'hoops' | 'gradient' | 'chevron' | 'pinstripes' | 'checkers';

export interface CustomKit {
  enabled: boolean;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  shortsColor: string;
  socksColor: string;
  gkColor: string;
  pattern: KitPattern;
  collarStyle: 'crew' | 'vneck' | 'trim';
  sponsorText: string;
  numberColor: string;
  applyToAllModes?: boolean;
}

export interface PlayerAttributes {
  pace: number;
  shooting: number;
  passing: number;
  dribbling: number;
  defending: number;
  physical: number;
  gk?: number;
}

export interface FootballPlayer {
  id: string;
  name: string;
  shortName: string;
  number: number;
  position: Position;
  age: number;
  nationality: string;
  overall: number;
  potential: number;
  fitness: number; // 0..100
  morale: number; // 0..100
  value: number; // in millions EUR
  wage: number; // in thousands EUR / week
  goals: number;
  assists: number;
  appearances: number;
  yellowCards: number;
  redCards: number;
  skinTone: string;
  hairColor: string;
  hairStyle: 'short' | 'fade' | 'curly' | 'afro' | 'headband';
  attrs: PlayerAttributes;
  isYouth?: boolean;
}

export interface Club {
  id: string;
  name: string;
  shortName: string;
  code: string;
  city: string;
  stadium: string;
  capacity: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  gkColor: string;
  shortsColor: string;
  socksColor: string;
  pattern: KitPattern;
  prestige: number; // 1..5 stars
  budget: number; // millions EUR
  objective: string;
  formation: FormationId;
  style: PlayStyleId;
  roster: FootballPlayer[];
  startingIds: string[]; // 7 player ids (1 GK + 6 outfield)
  customSponsorText?: string;
  customNumberColor?: string;
  customCollarStyle?: 'crew' | 'vneck' | 'trim';
}

export interface StandingRow {
  clubId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  pts: number;
  form: Array<'W' | 'D' | 'L'>;
}

export interface Fixture {
  id: string;
  round: number;
  homeId: string;
  awayId: string;
  played: boolean;
  homeGoals: number;
  awayGoals: number;
  weather: WeatherMode;
  scorers?: Array<{ clubId: string; playerId: string; playerName: string; minute: number }>;
}

export interface NewsItem {
  id: string;
  round: number;
  category: 'Result' | 'Transfer' | 'Board' | 'Training' | 'Milestone';
  headline: string;
  body: string;
}

export interface TrophyRecord {
  season: number;
  clubName: string;
  title: string;
  position: number;
  points: number;
  goalsScored: number;
}

export interface CareerState {
  version: number;
  managerName: string;
  clubId: string;
  season: number;
  currentRound: number; // 1..totalRounds
  totalRounds: number;
  boardConfidence: number; // 0..100
  fanMorale: number; // 0..100
  trainingPoints: number;
  difficulty: DifficultyLevel;
  matchLengthMins: number; // real minutes (4, 6, 8, 10, 12)
  clubs: Club[];
  standings: StandingRow[];
  fixtures: Fixture[];
  news: NewsItem[];
  trophies: TrophyRecord[];
  youthPool: FootballPlayer[];
  seasonFinished: boolean;
  lastPlayedFixtureId?: string;
}

export interface MatchConfig {
  homeClub: Club;
  awayClub: Club;
  weather: WeatherMode;
  difficulty: DifficultyLevel;
  durationSeconds: number; // real match duration in seconds
  isCareerMatch: boolean;
  fixtureId?: string;
  cameraPreset: CameraPreset;
  isUserHome: boolean;
  isBotVsBot?: boolean;
  botSpeed?: 1 | 1.5 | 2;
  homeBotStyle?: PlayStyleId;
  awayBotStyle?: PlayStyleId;
  isOnline?: boolean;
  onlineRole?: 'home' | 'away' | 'spectator';
  roomCode?: string;
  isAdminSpectator?: boolean;
  isLocal2P?: boolean;
  isVSAttack?: boolean;
  isTraining?: boolean;
  trainingDrill?: TrainingDrillId;
  stadiumId?: string;
  fc27Mode?: 'quick' | 'rivals' | 'vs-attack' | 'manager' | 'tournament' | 'online' | 'training' | 'event';
  tournamentMatchId?: string;
  eventStageId?: string;
}

export interface MatchEvent {
  minute: number;
  type: 'goal' | 'yellow' | 'red' | 'save' | 'post' | 'penalty' | 'halftime' | 'fulltime';
  side: 'home' | 'away';
  playerName: string;
  detail?: string;
}

export interface MatchStats {
  homeScore: number;
  awayScore: number;
  homePossession: number; // 0..100
  awayPossession: number;
  homeShots: number;
  awayShots: number;
  homeOnTarget: number;
  awayOnTarget: number;
  homePasses: number;
  awayPasses: number;
  homeTackles: number;
  awayTackles: number;
  homeFouls: number;
  awayFouls: number;
  homeXG: number;
  awayXG: number;
  homeYellows: number;
  awayYellows: number;
  homeReds: number;
  awayReds: number;
  events: MatchEvent[];
  scorers: Array<{ side: 'home' | 'away'; playerId: string; playerName: string; minute: number }>;
  playerStaminaEnd: Record<string, number>;
  manOfTheMatch: string;
}

export interface RadarDot {
  x: number; // normalized -1..1
  z: number; // normalized -1..1
  side: 'home' | 'away' | 'ball';
  active?: boolean;
}

export interface MatchHudSnapshot {
  phase: 'kickoff' | 'live' | 'goal' | 'halftime' | 'fulltime' | 'paused' | 'penalty' | 'out';
  matchClock: number; // 0..90 (+ stoppage)
  stoppageTime: number;
  half: 1 | 2;
  homeScore: number;
  awayScore: number;
  homePossession: number;
  controlledName: string;
  controlledNumber: number;
  controlledStamina: number;
  hasBall: boolean;
  shotCharge: number; // 0..1
  chargeLabel?: 'SHOT POWER' | 'PASS POWER';
  bannerTitle: string | null;
  bannerSubtitle: string | null;
  bannerTone: 'goal' | 'card' | 'info' | 'whistle' | null;
  cameraPreset: CameraPreset;
  weather: WeatherMode;
  muted: boolean;
  fpsSpeedHint: string;
  isBotVsBot: boolean;
  botSpeed: 1 | 1.5 | 2;
  botActionLabel: string | null;
  homeStyle: PlayStyleId;
  awayStyle: PlayStyleId;
  radar: RadarDot[];
  isOnline?: boolean;
  onlineRole?: 'home' | 'away' | 'spectator';
  roomCode?: string;
  isAdminSpectator?: boolean;
  isLocal2P?: boolean;
  isVSAttack?: boolean;
  isTraining?: boolean;
  trainingDrill?: TrainingDrillId;
  trainingScore?: number;
  trainingStreak?: number;
  trainingBest?: number;
  trainingHint?: string;
  dayNightHour?: number;
  liveFps?: number;
}

export const GENERATED_ASSETS = {
  stadiumHero: '/src/assets/images/stadium_night_hero_1797846525843.jpg',
  trophyGold: '/src/assets/images/career_trophy_gold_1797846524922.jpg',
  managerOffice: '/src/assets/images/career_office_tactics_1797846528516.jpg',
} as const;
