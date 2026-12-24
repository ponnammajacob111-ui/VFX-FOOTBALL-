import type { DifficultyLevel, WeatherMode } from './types';

export interface EventStageDef {
  id: string;
  stageNumber: number;
  title: string;
  subtitle: string;
  opponentClubId: string;
  stadiumId: string;
  weather: WeatherMode;
  difficulty: DifficultyLevel;
  durationSeconds: number;
  rewardCoins: number;
  rewardCredits: number;
  rewardGems: number;
  bonusCardId?: string;
}

export interface EventMilestoneDef {
  id: string;
  winsRequired: number;
  label: string;
  coins: number;
  credits: number;
  gems: number;
  cardId?: string;
}

export const LEGENDS_EVENT_INFO = {
  id: 'legends-cup-2027',
  title: 'Global Legends Cup 2027',
  tagline: 'Conquer 5 iconic stadiums worldwide to unlock massive rewards & an exclusive ICON star.',
  endsAtIso: '2027-01-31T23:59:59Z',
} as const;

export const LEGENDS_EVENT_STAGES: EventStageDef[] = [
  {
    id: 'ev-s1-clasico',
    stageNumber: 1,
    title: 'El Clásico Under Lights',
    subtitle: 'Beat Barcelona in the Bernabéu Royal Arena',
    opponentClubId: 'll-barcelona',
    stadiumId: 'bernabeu',
    weather: 'night',
    difficulty: 'semi-pro',
    durationSeconds: 300,
    rewardCoins: 3500,
    rewardCredits: 180,
    rewardGems: 50,
  },
  {
    id: 'ev-s2-anfield',
    stageNumber: 2,
    title: 'Rainy Night at Anfield',
    subtitle: 'Survive the Kop press in pouring storm conditions',
    opponentClubId: 'pl-liverpool',
    stadiumId: 'anfield',
    weather: 'rain',
    difficulty: 'professional',
    durationSeconds: 300,
    rewardCoins: 5000,
    rewardCredits: 260,
    rewardGems: 75,
  },
  {
    id: 'ev-s3-india',
    stageNumber: 3,
    title: 'Kolkata Derby Showdown',
    subtitle: 'Play in front of 85,000 fans at Salt Lake Stadium',
    opponentClubId: 'isl-mohunbagan',
    stadiumId: 'salt-lake',
    weather: 'golden',
    difficulty: 'professional',
    durationSeconds: 300,
    rewardCoins: 6500,
    rewardCredits: 340,
    rewardGems: 100,
  },
  {
    id: 'ev-s4-maracana',
    stageNumber: 4,
    title: 'Rio Carnival Classic',
    subtitle: 'Defeat Brazil inside the iconic Estádio do Maracanã',
    opponentClubId: 'nat-brazil',
    stadiumId: 'maracana',
    weather: 'day',
    difficulty: 'world-class',
    durationSeconds: 360,
    rewardCoins: 8500,
    rewardCredits: 420,
    rewardGems: 130,
  },
  {
    id: 'ev-s5-final',
    stageNumber: 5,
    title: 'Grand Final: Wembley Arch',
    subtitle: 'Crown yourself champion vs Real Madrid under the Arch',
    opponentClubId: 'll-realmadrid',
    stadiumId: 'wembley',
    weather: 'night',
    difficulty: 'legendary',
    durationSeconds: 360,
    rewardCoins: 15000,
    rewardCredits: 750,
    rewardGems: 250,
    bonusCardId: 'ut-icon-pele',
  },
];

export const LEGENDS_EVENT_MILESTONES: EventMilestoneDef[] = [
  { id: 'em-1', winsRequired: 1, label: 'Challenger Crate', coins: 2500, credits: 120, gems: 40 },
  { id: 'em-3', winsRequired: 3, label: 'World Tour Pack', coins: 7500, credits: 380, gems: 120 },
  { id: 'em-5', winsRequired: 5, label: 'Champion ICON Vault', coins: 20000, credits: 1000, gems: 350, cardId: 'ut-icon-maradona' },
];

export const CHRISTMAS_EVENT_INFO = {
  id: 'christmas-era-2026',
  title: 'Christmas Era 2026',
  tagline: 'Enter the Winter Wonderland! Conquer 5 snowy clashes under the Northern Lights to unlock ICON Zidane & Ronaldinho.',
  endsAtIso: '2027-01-10T23:59:59Z',
} as const;

export const CHRISTMAS_EVENT_STAGES: EventStageDef[] = [
  {
    id: 'xmas-s1-alpine',
    stageNumber: 1,
    title: 'Frosty Kickoff',
    subtitle: 'Beat Arsenal under falling snow in St. Moritz Alpine Bowl',
    opponentClubId: 'pl-arsenal',
    stadiumId: 'alpine-snow-bowl',
    weather: 'snow',
    difficulty: 'semi-pro',
    durationSeconds: 300,
    rewardCoins: 4500,
    rewardCredits: 220,
    rewardGems: 75,
  },
  {
    id: 'xmas-s2-silent-night',
    stageNumber: 2,
    title: 'Silent Night Derby',
    subtitle: 'Outplay Bayern Munich at the snowy Allianz Luminous Bowl',
    opponentClubId: 'bl-bayern',
    stadiumId: 'allianz',
    weather: 'snow',
    difficulty: 'professional',
    durationSeconds: 300,
    rewardCoins: 6500,
    rewardCredits: 320,
    rewardGems: 100,
  },
  {
    id: 'xmas-s3-anfield-frost',
    stageNumber: 3,
    title: 'Santa’s Anfield Classic',
    subtitle: 'Topple Liverpool on a frosted holiday night at Anfield',
    opponentClubId: 'pl-liverpool',
    stadiumId: 'anfield',
    weather: 'snow',
    difficulty: 'professional',
    durationSeconds: 360,
    rewardCoins: 8000,
    rewardCredits: 400,
    rewardGems: 130,
  },
  {
    id: 'xmas-s4-aurora-samba',
    stageNumber: 4,
    title: 'Northern Lights Carnival',
    subtitle: 'Defeat Brazil beneath the aurora at North Pole Arena',
    opponentClubId: 'nat-brazil',
    stadiumId: 'north-pole-arena',
    weather: 'snow',
    difficulty: 'world-class',
    durationSeconds: 360,
    rewardCoins: 11000,
    rewardCredits: 550,
    rewardGems: 175,
  },
  {
    id: 'xmas-s5-eve-final',
    stageNumber: 5,
    title: 'Christmas Eve Grand Final',
    subtitle: 'Defeat Real Madrid in the Aurora North Pole Arena to claim ICON Zidane',
    opponentClubId: 'll-realmadrid',
    stadiumId: 'north-pole-arena',
    weather: 'snow',
    difficulty: 'legendary',
    durationSeconds: 360,
    rewardCoins: 20000,
    rewardCredits: 1000,
    rewardGems: 350,
    bonusCardId: 'ut-icon-zidane',
  },
];

export const CHRISTMAS_EVENT_MILESTONES: EventMilestoneDef[] = [
  { id: 'xm-1', winsRequired: 1, label: 'Stocking Gift Box', coins: 3500, credits: 180, gems: 60 },
  { id: 'xm-3', winsRequired: 3, label: 'Aurora Winter Crate', coins: 10000, credits: 520, gems: 160 },
  {
    id: 'xm-5',
    winsRequired: 5,
    label: 'Santa’s ICON Vault',
    coins: 25000,
    credits: 1250,
    gems: 450,
    cardId: 'ut-icon-ronaldinho',
  },
];

export const ALL_EVENT_STAGES: EventStageDef[] = [
  ...CHRISTMAS_EVENT_STAGES,
  ...LEGENDS_EVENT_STAGES,
];

export function getEventCountdownLabel(endsAtIso: string = LEGENDS_EVENT_INFO.endsAtIso, nowMs = Date.now()): string {
  const diff = Math.max(0, Date.parse(endsAtIso) - nowMs);
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  if (days > 0) return `${days}d ${hours}h left`;
  const mins = Math.floor((diff % 3600000) / 60000);
  return `${hours}h ${mins}m left`;
}
