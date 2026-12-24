import { ALL_EVENT_STAGES } from './events';
import { WORLD_STADIUMS } from './stadiums';
import type { Club, CustomKit } from './types';
import { INITIAL_UT_CARDS, NATIONAL_TEAMS, type UTCard, type WorldClub, getBoostedPlayer } from './worldData';

const STORAGE_KEY = 'vfx_football_fc27_v1';

export type UTFormationId = '4-3-3-attack' | '4-3-3-holding' | '4-4-2';

export interface FormationSlot {
  index: number;
  label: string;
  role: 'FWD' | 'MID' | 'DEF' | 'GK';
  /** Percentage coordinates on the squad pitch (0..100) */
  x: number;
  y: number;
}

export const UT_FORMATIONS: Record<UTFormationId, { label: string; slots: FormationSlot[] }> = {
  '4-3-3-attack': {
    label: '4-3-3 Attack',
    slots: [
      { index: 0, label: 'LW', role: 'FWD', x: 24, y: 20 },
      { index: 1, label: 'ST', role: 'FWD', x: 50, y: 15 },
      { index: 2, label: 'RW', role: 'FWD', x: 76, y: 20 },
      { index: 3, label: 'CM', role: 'MID', x: 22, y: 46 },
      { index: 4, label: 'CAM', role: 'MID', x: 50, y: 40 },
      { index: 5, label: 'CM', role: 'MID', x: 78, y: 46 },
      { index: 6, label: 'LB', role: 'DEF', x: 16, y: 69 },
      { index: 7, label: 'CB', role: 'DEF', x: 37, y: 72 },
      { index: 8, label: 'CB', role: 'DEF', x: 63, y: 72 },
      { index: 9, label: 'RB', role: 'DEF', x: 84, y: 69 },
      { index: 10, label: 'GK', role: 'GK', x: 50, y: 86 },
    ],
  },
  '4-3-3-holding': {
    label: '4-3-3 Holding',
    slots: [
      { index: 0, label: 'LW', role: 'FWD', x: 24, y: 19 },
      { index: 1, label: 'ST', role: 'FWD', x: 50, y: 14 },
      { index: 2, label: 'RW', role: 'FWD', x: 76, y: 19 },
      { index: 3, label: 'CM', role: 'MID', x: 26, y: 42 },
      { index: 4, label: 'CDM', role: 'MID', x: 50, y: 51 },
      { index: 5, label: 'CM', role: 'MID', x: 74, y: 42 },
      { index: 6, label: 'LB', role: 'DEF', x: 16, y: 70 },
      { index: 7, label: 'CB', role: 'DEF', x: 37, y: 72 },
      { index: 8, label: 'CB', role: 'DEF', x: 63, y: 72 },
      { index: 9, label: 'RB', role: 'DEF', x: 84, y: 70 },
      { index: 10, label: 'GK', role: 'GK', x: 50, y: 86 },
    ],
  },
  '4-4-2': {
    label: '4-4-2 Flat',
    slots: [
      { index: 0, label: 'ST', role: 'FWD', x: 36, y: 16 },
      { index: 1, label: 'ST', role: 'FWD', x: 64, y: 16 },
      { index: 2, label: 'LM', role: 'MID', x: 17, y: 44 },
      { index: 3, label: 'CM', role: 'MID', x: 38, y: 47 },
      { index: 4, label: 'CM', role: 'MID', x: 62, y: 47 },
      { index: 5, label: 'RM', role: 'MID', x: 83, y: 44 },
      { index: 6, label: 'LB', role: 'DEF', x: 16, y: 70 },
      { index: 7, label: 'CB', role: 'DEF', x: 37, y: 72 },
      { index: 8, label: 'CB', role: 'DEF', x: 63, y: 72 },
      { index: 9, label: 'RB', role: 'DEF', x: 84, y: 70 },
      { index: 10, label: 'GK', role: 'GK', x: 50, y: 86 },
    ],
  },
};

export interface TournamentMatch {
  id: string;
  round: 'R16' | 'QF' | 'SF' | 'FINAL';
  teamAId: string;
  teamBId: string;
  scoreA: number | null;
  scoreB: number | null;
  winnerId: string | null;
}

export interface WorldTournamentState {
  playerTeamId: string;
  matches: TournamentMatch[];
  championId: string | null;
  eliminated: boolean;
}

export type QuestCategory = 'daily' | 'weekly' | 'monthly' | 'achievement';

export interface QuestItem {
  id: string;
  title: string;
  category: QuestCategory;
  target: number;
  progress: number;
  rewardCoins: number;
  rewardCredits?: number;
  rewardGems: number;
  claimed: boolean;
}

export interface LeagueCommunity {
  id: string;
  name: string;
  tag: string;
  language: string;
  region: string;
  favoriteClub: string;
  members: number;
  maxMembers: number;
  seasonPoints: number;
}

export interface RivalsLeaderboardRow {
  rank: number;
  name: string;
  club: string;
  division: string;
  rating: number;
  isYou?: boolean;
}

export interface ExtraTimeScore {
  id: string;
  comp: 'Premier League' | 'LALIGA' | 'ISL' | 'World';
  home: string;
  away: string;
  scoreH: number;
  scoreA: number;
  status: string;
}

export interface FC27State {
  coins: number;
  credits: number;
  gems: number;
  ownedCardIds: string[];
  cardLevels: Record<string, number>;
  cardRanks: Record<string, number>;
  lineupCardIds: string[];
  formation: UTFormationId;
  teamName: string;
  rivalsRating: number;
  rivalsWins: number;
  rivalsDraws: number;
  rivalsLosses: number;
  vsAttackWins: number;
  managerModeWins: number;
  joinedLeagueId: string | null;
  leagueContribution: number;
  tournament: WorldTournamentState | null;
  quests: QuestItem[];
  totalGoals: number;
  totalMatches: number;
  packsOpened: number;
  levelUps: number;
  redeemedPromoCodes?: string[];
  lastPromoRedeemDay?: string;
  lastSurprisePopupWeek?: string;
  eventWins?: string[];
  eventClaimed?: string[];
  customKit?: CustomKit;
  autoStadium?: boolean;
  stadiumCycleIndex?: number;
  dailyKey?: string;
  weeklyKey?: string;
  monthlyKey?: string;
  updatedAtMs?: number;
}

export const DEFAULT_CUSTOM_KIT: CustomKit = {
  enabled: false,
  primaryColor: '#0f172a',
  secondaryColor: '#f59e0b',
  accentColor: '#fbbf24',
  shortsColor: '#090d12',
  socksColor: '#f59e0b',
  gkColor: '#10b981',
  pattern: 'sash',
  collarStyle: 'trim',
  sponsorText: 'VFX 27',
  numberColor: '#f8fafc',
  applyToAllModes: false,
};

export function applyCustomKitToClub<T extends Club>(club: T, kit?: CustomKit, force = false): T {
  if (!kit || !kit.enabled) return club;
  if (!force && !kit.applyToAllModes && club.id !== 'ultimate-xi') return club;
  return {
    ...club,
    primaryColor: kit.primaryColor,
    secondaryColor: kit.secondaryColor,
    accentColor: kit.accentColor,
    shortsColor: kit.shortsColor,
    socksColor: kit.socksColor,
    gkColor: kit.gkColor,
    pattern: kit.pattern,
    customSponsorText: kit.sponsorText,
    customNumberColor: kit.numberColor,
    customCollarStyle: kit.collarStyle,
  };
}

export function getNextAutoStadiumId(currentIndex = 0): { stadiumId: string; nextIndex: number } {
  const count = WORLD_STADIUMS.length;
  const idx = ((currentIndex % count) + count) % count;
  const nextIndex = (idx + 1) % count;
  return { stadiumId: WORLD_STADIUMS[idx].id, nextIndex };
}

export function grantAdminVault(state: FC27State): FC27State {
  const next: FC27State = {
    ...state,
    coins: Math.min(99999999, state.coins + 1000000),
    credits: Math.min(9999999, state.credits + 50000),
    gems: Math.min(9999999, state.gems + 10000),
    updatedAtMs: Date.now(),
  };
  saveFC27State(next);
  return next;
}

export function unlockAllAdminCards(state: FC27State): FC27State {
  const allIds = INITIAL_UT_CARDS.map((c) => c.id);
  const cardLevels: Record<string, number> = { ...state.cardLevels };
  const cardRanks: Record<string, number> = { ...state.cardRanks };
  for (const id of allIds) {
    cardLevels[id] = 30;
    cardRanks[id] = 30;
  }
  const next: FC27State = {
    ...state,
    ownedCardIds: allIds,
    cardLevels,
    cardRanks,
    updatedAtMs: Date.now(),
  };
  saveFC27State(next);
  return next;
}

export function unlockAllAdminEvents(state: FC27State): FC27State {
  const allStageIds = ALL_EVENT_STAGES.map((s) => s.id);
  const next: FC27State = {
    ...state,
    eventWins: allStageIds,
    updatedAtMs: Date.now(),
  };
  saveFC27State(next);
  return next;
}

export function resetAdminCooldowns(state: FC27State): FC27State {
  try {
    localStorage.removeItem(SURPRISE_POPUP_WEEK_KEY);
  } catch {
    // ignore storage errors
  }
  const next: FC27State = {
    ...state,
    lastPromoRedeemDay: undefined,
    lastSurprisePopupWeek: undefined,
    updatedAtMs: Date.now(),
  };
  saveFC27State(next);
  return next;
}

const SURPRISE_POPUP_WEEK_KEY = 'vfx_football_surprise_week_v1';

export function canRedeemPromoToday(state: FC27State): boolean {
  return state.lastPromoRedeemDay !== getDailyKey();
}

export function canShowSurprisePopupThisWeek(state: FC27State): boolean {
  const wk = getWeeklyKey();
  if (state.lastSurprisePopupWeek === wk) return false;
  try {
    if (localStorage.getItem(SURPRISE_POPUP_WEEK_KEY) === wk) return false;
  } catch {
    // ignore storage errors
  }
  return true;
}

export function markSurprisePopupShown(state: FC27State): FC27State {
  const wk = getWeeklyKey();
  try {
    localStorage.setItem(SURPRISE_POPUP_WEEK_KEY, wk);
  } catch {
    // ignore storage errors
  }
  const next: FC27State = { ...state, lastSurprisePopupWeek: wk, updatedAtMs: Date.now() };
  saveFC27State(next);
  return next;
}

export function getDailyKey(now = new Date()): string {
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-${String(now.getUTCDate()).padStart(2, '0')}`;
}

export function getWeeklyKey(now = new Date()): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getMonthlyKey(now = new Date()): string {
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
}

export const LEAGUES_DIRECTORY: LeagueCommunity[] = [
  { id: 'lg-mumbai', name: 'Mumbai Islanders 100', tag: 'ISL', language: 'English / Hindi', region: 'India', favoriteClub: 'Mumbai City FC', members: 94, maxMembers: 100, seasonPoints: 48200 },
  { id: 'lg-madrid', name: 'Los Blancos Global', tag: 'HMCF', language: 'Spanish / English', region: 'Europe', favoriteClub: 'Real Madrid', members: 98, maxMembers: 100, seasonPoints: 61540 },
  { id: 'lg-anfield', name: 'You Never Walk Alone', tag: 'YNWA', language: 'English', region: 'UK', favoriteClub: 'Liverpool', members: 87, maxMembers: 100, seasonPoints: 53910 },
  { id: 'lg-cules', name: 'Blaugrana Tiki-Taka', tag: 'BAR', language: 'Spanish / Catalan', region: 'Spain', favoriteClub: 'Barcelona', members: 91, maxMembers: 100, seasonPoints: 57180 },
  { id: 'lg-blue-tigers', name: 'India Blue Tigers', tag: 'IND', language: 'Hindi / English', region: 'South Asia', favoriteClub: 'Bengaluru FC', members: 76, maxMembers: 100, seasonPoints: 39440 },
  { id: 'lg-icons', name: 'ICONs & Legends XI', tag: 'ICON', language: 'Global', region: 'Worldwide', favoriteClub: 'Ultimate XI', members: 99, maxMembers: 100, seasonPoints: 68920 },
];

export const EXTRA_TIME_SCORES: ExtraTimeScore[] = [
  { id: 'et-1', comp: 'Premier League', home: 'Liverpool', away: 'Man City', scoreH: 2, scoreA: 1, status: 'FT' },
  { id: 'et-2', comp: 'Premier League', home: 'Arsenal', away: 'Chelsea', scoreH: 3, scoreA: 2, status: 'FT' },
  { id: 'et-3', comp: 'LALIGA', home: 'Real Madrid', away: 'Barcelona', scoreH: 3, scoreA: 1, status: 'FT' },
  { id: 'et-4', comp: 'LALIGA', home: 'Atlético', away: 'Athletic', scoreH: 1, scoreA: 1, status: "78'" },
  { id: 'et-5', comp: 'ISL', home: 'Mumbai City', away: 'Mohun Bagan', scoreH: 2, scoreA: 0, status: 'FT' },
  { id: 'et-6', comp: 'ISL', home: 'FC Goa', away: 'Bengaluru', scoreH: 2, scoreA: 2, status: "84'" },
  { id: 'et-7', comp: 'World', home: 'Portugal', away: 'Spain', scoreH: 2, scoreA: 3, status: 'FT' },
  { id: 'et-8', comp: 'World', home: 'Brazil', away: 'England', scoreH: 1, scoreA: 0, status: "62'" },
];

export function createDefaultQuests(): QuestItem[] {
  return [
    // Daily (resets daily UTC)
    { id: 'd-train', title: 'Play 1 Match in Any Mode', category: 'daily', target: 1, progress: 0, rewardCoins: 900, rewardCredits: 45, rewardGems: 15, claimed: false },
    { id: 'd-goals', title: 'Score 3 Goals Today', category: 'daily', target: 3, progress: 0, rewardCoins: 1200, rewardCredits: 60, rewardGems: 20, claimed: false },
    { id: 'd-win', title: 'Win 1 Match Today', category: 'daily', target: 1, progress: 0, rewardCoins: 1500, rewardCredits: 75, rewardGems: 25, claimed: false },
    { id: 'd-lvl', title: 'Level Up or Rank Up a Star', category: 'daily', target: 1, progress: 0, rewardCoins: 850, rewardCredits: 40, rewardGems: 15, claimed: false },
    { id: 'd-chat', title: 'Send a Message in Chat', category: 'daily', target: 1, progress: 0, rewardCoins: 600, rewardCredits: 30, rewardGems: 10, claimed: false },
    { id: 'd-matches2', title: 'Complete 2 Matches Today', category: 'daily', target: 2, progress: 0, rewardCoins: 1400, rewardCredits: 65, rewardGems: 25, claimed: false },

    // Weekly (resets every Monday UTC)
    { id: 'w-matches5', title: 'Play 5 Matches This Week', category: 'weekly', target: 5, progress: 0, rewardCoins: 3500, rewardCredits: 180, rewardGems: 55, claimed: false },
    { id: 'w-goals12', title: 'Score 12 Goals This Week', category: 'weekly', target: 12, progress: 0, rewardCoins: 4500, rewardCredits: 220, rewardGems: 70, claimed: false },
    { id: 'q-rivals', title: 'Win 2 Division Rivals / Online Matches', category: 'weekly', target: 2, progress: 0, rewardCoins: 4000, rewardCredits: 200, rewardGems: 65, claimed: false },
    { id: 'q-pack', title: 'Open a Pack or Sign a Player', category: 'weekly', target: 1, progress: 0, rewardCoins: 2800, rewardCredits: 140, rewardGems: 45, claimed: false },
    { id: 'w-lvl3', title: 'Upgrade Players 3 Times', category: 'weekly', target: 3, progress: 0, rewardCoins: 3200, rewardCredits: 160, rewardGems: 50, claimed: false },
    { id: 'w-wins3', title: 'Win 3 Matches in Any Mode', category: 'weekly', target: 3, progress: 0, rewardCoins: 3800, rewardCredits: 190, rewardGems: 60, claimed: false },

    // Monthly (resets 1st of every month UTC)
    { id: 'm-matches20', title: 'Season Grinder: Play 20 Matches', category: 'monthly', target: 20, progress: 0, rewardCoins: 12000, rewardCredits: 600, rewardGems: 180, claimed: false },
    { id: 'm-goals40', title: 'Golden Boot: Score 40 Monthly Goals', category: 'monthly', target: 40, progress: 0, rewardCoins: 15000, rewardCredits: 750, rewardGems: 220, claimed: false },
    { id: 'm-wins10', title: 'Title Charge: Win 10 Matches', category: 'monthly', target: 10, progress: 0, rewardCoins: 11000, rewardCredits: 550, rewardGems: 160, claimed: false },
    { id: 'm-sign3', title: 'Transfer Window: Sign or Pull 3 Stars', category: 'monthly', target: 3, progress: 0, rewardCoins: 9000, rewardCredits: 450, rewardGems: 140, claimed: false },
    { id: 'm-promo', title: 'Redeem Any Promo Code', category: 'monthly', target: 1, progress: 0, rewardCoins: 5000, rewardCredits: 250, rewardGems: 90, claimed: false },
    { id: 'm-lvl8', title: 'Elite Coach: 8 Player Upgrades', category: 'monthly', target: 8, progress: 0, rewardCoins: 10000, rewardCredits: 500, rewardGems: 150, claimed: false },

    // Lifetime Achievements
    { id: 'a-goals10', title: 'Century Striker: Score 10 Total Goals', category: 'achievement', target: 10, progress: 0, rewardCoins: 3500, rewardCredits: 220, rewardGems: 75, claimed: false },
    { id: 'a-goals50', title: 'Goal Machine: Score 50 Career Goals', category: 'achievement', target: 50, progress: 0, rewardCoins: 18000, rewardCredits: 900, rewardGems: 250, claimed: false },
    { id: 'q-tourney', title: "Reach The World's Game Semi-Final", category: 'achievement', target: 1, progress: 0, rewardCoins: 6000, rewardCredits: 320, rewardGems: 100, claimed: false },
    { id: 'a-league', title: 'Join a 100-Member League', category: 'achievement', target: 1, progress: 0, rewardCoins: 1800, rewardCredits: 90, rewardGems: 35, claimed: false },
    { id: 'a-squad20', title: 'Club Builder: Own 20 Player Cards', category: 'achievement', target: 20, progress: 0, rewardCoins: 8000, rewardCredits: 400, rewardGems: 120, claimed: false },
    { id: 'a-promo3', title: 'Promo Hunter: Redeem 3 Promo Codes', category: 'achievement', target: 3, progress: 0, rewardCoins: 10000, rewardCredits: 500, rewardGems: 150, claimed: false },
  ];
}

function mergeAndResetQuests(
  savedQuests: QuestItem[] | undefined,
  savedDailyKey: string | undefined,
  savedWeeklyKey: string | undefined,
  savedMonthlyKey: string | undefined,
  ownedCount: number,
  redeemedCount: number,
): { quests: QuestItem[]; dailyKey: string; weeklyKey: string; monthlyKey: string } {
  const dailyKey = getDailyKey();
  const weeklyKey = getWeeklyKey();
  const monthlyKey = getMonthlyKey();
  const resetDaily = savedDailyKey !== dailyKey;
  const resetWeekly = savedWeeklyKey !== weeklyKey;
  const resetMonthly = savedMonthlyKey !== monthlyKey;

  const byId = new Map<string, QuestItem>();
  if (Array.isArray(savedQuests)) {
    for (const q of savedQuests) {
      if (q && typeof q.id === 'string') {
        byId.set(q.id, q);
      }
    }
  }

  const defaults = createDefaultQuests();
  const merged = defaults.map((def) => {
    const prev = byId.get(def.id);
    const shouldReset =
      (def.category === 'daily' && resetDaily) ||
      (def.category === 'weekly' && resetWeekly) ||
      (def.category === 'monthly' && resetMonthly);

    let progress = prev && !shouldReset ? Math.min(def.target, Math.max(0, prev.progress || 0)) : 0;
    const claimed = prev && !shouldReset ? Boolean(prev.claimed) : false;

    // Auto-sync cumulative achievements cleanly
    if (def.id === 'a-squad20') {
      progress = Math.max(progress, Math.min(def.target, ownedCount));
    }
    if (def.id === 'a-promo3') {
      progress = Math.max(progress, Math.min(def.target, redeemedCount));
    }

    return { ...def, progress, claimed };
  });

  return { quests: merged, dailyKey, weeklyKey, monthlyKey };
}

export function createInitialFC27State(): FC27State {
  // Ordered cleanly to match 4-3-3 Attack slots: LW, ST, RW, CM, CAM, CM, LB, CB, CB, RB, GK
  const starterOwned = [
    'ut-isl-chhangte', // LW
    'ut-isl-chhetri',  // ST
    'ut-isl-singh',    // RW
    'ut-pedri',        // CM
    'ut-bellingham',   // CAM
    'ut-isl-brandon',  // CM
    'ut-isl-apui',     // LB/WB
    'ut-isl-anwar',    // CB
    'ut-isl-sandesh',  // CB
    'ut-isl-mehtab',   // RB
    'ut-isl-lachenpa', // GK
    'ut-isl-sah',      // Bench
    'ut-isl-gurpreet', // Bench GK
  ];
  const dailyKey = getDailyKey();
  const weeklyKey = getWeeklyKey();
  const monthlyKey = getMonthlyKey();
  return {
    coins: 6500,
    credits: 320,
    gems: 150,
    ownedCardIds: starterOwned,
    cardLevels: {
      'ut-bellingham': 3,
      'ut-pedri': 2,
      'ut-isl-chhetri': 2,
    },
    cardRanks: {
      'ut-bellingham': 15,
      'ut-pedri': 10,
      'ut-isl-chhetri': 15,
      'ut-isl-chhangte': 10,
      'ut-isl-lachenpa': 10,
    },
    lineupCardIds: starterOwned.slice(0, 11),
    formation: '4-3-3-attack',
    teamName: 'MY TEAM',
    rivalsRating: 1000,
    rivalsWins: 0,
    rivalsDraws: 0,
    rivalsLosses: 0,
    vsAttackWins: 0,
    managerModeWins: 0,
    joinedLeagueId: 'lg-mumbai',
    leagueContribution: 120,
    tournament: null,
    quests: createDefaultQuests(),
    totalGoals: 0,
    totalMatches: 0,
    packsOpened: 0,
    levelUps: 0,
    redeemedPromoCodes: [],
    dailyKey,
    weeklyKey,
    monthlyKey,
    updatedAtMs: Date.now(),
  };
}

export function hydrateFC27State(parsed: Partial<FC27State>): FC27State {
  const base = createInitialFC27State();
  const owned = Array.isArray(parsed.ownedCardIds) && parsed.ownedCardIds.length > 0 ? parsed.ownedCardIds : base.ownedCardIds;
  let lineup = Array.isArray(parsed.lineupCardIds) && parsed.lineupCardIds.length > 0 ? [...parsed.lineupCardIds] : [...base.lineupCardIds];
  if (lineup.length < 11) {
    for (const id of owned) {
      if (lineup.length >= 11) break;
      if (!lineup.includes(id)) lineup.push(id);
    }
  }
  lineup = lineup.slice(0, 11);
  const redeemedPromoCodes = Array.isArray(parsed.redeemedPromoCodes) ? parsed.redeemedPromoCodes : [];
  const merged = mergeAndResetQuests(
    parsed.quests,
    parsed.dailyKey,
    parsed.weeklyKey,
    parsed.monthlyKey,
    owned.length,
    redeemedPromoCodes.length,
  );

  return {
    ...base,
    ...parsed,
    credits: typeof parsed.credits === 'number' ? parsed.credits : base.credits,
    cardLevels: parsed.cardLevels && typeof parsed.cardLevels === 'object' ? parsed.cardLevels : base.cardLevels,
    cardRanks: parsed.cardRanks && typeof parsed.cardRanks === 'object' ? parsed.cardRanks : base.cardRanks,
    formation: parsed.formation && parsed.formation in UT_FORMATIONS ? parsed.formation : base.formation,
    ownedCardIds: owned,
    lineupCardIds: lineup,
    quests: merged.quests,
    dailyKey: merged.dailyKey,
    weeklyKey: merged.weeklyKey,
    monthlyKey: merged.monthlyKey,
    customKit: parsed.customKit && typeof parsed.customKit === 'object'
      ? { ...DEFAULT_CUSTOM_KIT, ...parsed.customKit }
      : DEFAULT_CUSTOM_KIT,
    autoStadium: typeof parsed.autoStadium === 'boolean' ? parsed.autoStadium : false,
    stadiumCycleIndex: typeof parsed.stadiumCycleIndex === 'number' && Number.isFinite(parsed.stadiumCycleIndex)
      ? Math.max(0, Math.floor(parsed.stadiumCycleIndex))
      : 0,
    redeemedPromoCodes,
    updatedAtMs: typeof parsed.updatedAtMs === 'number' ? parsed.updatedAtMs : Date.now(),
  };
}

export function loadFC27State(): FC27State {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialFC27State();
    const parsed = JSON.parse(raw) as Partial<FC27State>;
    return hydrateFC27State(parsed);
  } catch {
    return createInitialFC27State();
  }
}

export function saveFC27State(state: FC27State) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, updatedAtMs: Date.now() }));
  } catch {
    // ignore quota errors
  }
}

export function exportFC27Json(state: FC27State): string {
  return JSON.stringify({ ...state, exportedAt: new Date().toISOString() }, null, 2);
}

export function importFC27Json(raw: string): { ok: boolean; state?: FC27State; message: string } {
  try {
    const parsed = JSON.parse(raw) as Partial<FC27State>;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.ownedCardIds)) {
      return { ok: false, message: 'Invalid backup file format.' };
    }
    const hydrated = hydrateFC27State(parsed);
    saveFC27State(hydrated);
    return { ok: true, state: hydrated, message: `Backup restored! ${hydrated.ownedCardIds.length} cards, ${hydrated.coins.toLocaleString()} coins.` };
  } catch {
    return { ok: false, message: 'Could not read JSON backup file.' };
  }
}

export function serializeFC27ForCloud(state: FC27State): Record<string, unknown> {
  const nonNegInt = (n: unknown, max = 100000000) => {
    const v = typeof n === 'number' && Number.isFinite(n) ? Math.round(n) : 0;
    return Math.max(0, Math.min(max, v));
  };
  const safeLevels: Record<string, number> = {};
  for (const [k, v] of Object.entries(state.cardLevels || {}).slice(0, 250)) {
    if (typeof k === 'string' && typeof v === 'number' && Number.isFinite(v)) {
      safeLevels[k] = Math.max(1, Math.min(30, Math.round(v)));
    }
  }
  const safeRanks: Record<string, number> = {};
  for (const [k, v] of Object.entries(state.cardRanks || {}).slice(0, 250)) {
    if (typeof k === 'string' && typeof v === 'number' && Number.isFinite(v)) {
      safeRanks[k] = Math.max(0, Math.min(30, Math.round(v)));
    }
  }
  const ownedCardIds = state.ownedCardIds.filter((id) => typeof id === 'string').slice(0, 250);
  const safeOwned = ownedCardIds.length > 0 ? ownedCardIds : createInitialFC27State().ownedCardIds;
  const lineupCardIds = state.lineupCardIds.filter((id) => typeof id === 'string').slice(0, 11);
  const safeLineup = lineupCardIds.length > 0 ? lineupCardIds : safeOwned.slice(0, 11);

  return {
    coins: nonNegInt(state.coins, 100000000),
    credits: nonNegInt(state.credits, 10000000),
    gems: nonNegInt(state.gems, 10000000),
    rivalsRating: nonNegInt(state.rivalsRating, 10000),
    rivalsWins: nonNegInt(state.rivalsWins),
    rivalsDraws: nonNegInt(state.rivalsDraws),
    rivalsLosses: nonNegInt(state.rivalsLosses),
    vsAttackWins: nonNegInt(state.vsAttackWins),
    managerModeWins: nonNegInt(state.managerModeWins),
    totalGoals: nonNegInt(state.totalGoals),
    totalMatches: nonNegInt(state.totalMatches),
    packsOpened: nonNegInt(state.packsOpened),
    levelUps: nonNegInt(state.levelUps),
    teamName: (state.teamName || 'MY TEAM').trim().slice(0, 30) || 'MY TEAM',
    formation: (state.formation || '4-3-3-attack').slice(0, 24),
    joinedLeagueId: state.joinedLeagueId ? String(state.joinedLeagueId).slice(0, 64) : null,
    leagueContribution: nonNegInt(state.leagueContribution),
    dailyKey: (state.dailyKey || getDailyKey()).slice(0, 16),
    weeklyKey: (state.weeklyKey || getWeeklyKey()).slice(0, 16),
    monthlyKey: (state.monthlyKey || getMonthlyKey()).slice(0, 16),
    lastPromoRedeemDay: state.lastPromoRedeemDay ? state.lastPromoRedeemDay.slice(0, 16) : null,
    lastSurprisePopupWeek: state.lastSurprisePopupWeek ? state.lastSurprisePopupWeek.slice(0, 16) : null,
    ownedCardIds: safeOwned,
    lineupCardIds: safeLineup,
    redeemedPromoCodes: (state.redeemedPromoCodes ?? []).filter((c) => typeof c === 'string').slice(0, 50),
    eventWins: (state.eventWins ?? []).filter((id) => typeof id === 'string').slice(0, 25),
    eventClaimed: (state.eventClaimed ?? []).filter((id) => typeof id === 'string').slice(0, 25),
    quests: (state.quests ?? []).slice(0, 40).map((q) => ({
      id: q.id,
      title: q.title,
      category: q.category,
      target: nonNegInt(q.target, 100000),
      progress: nonNegInt(q.progress, 100000),
      rewardCoins: nonNegInt(q.rewardCoins, 10000000),
      rewardCredits: nonNegInt(q.rewardCredits ?? 40, 1000000),
      rewardGems: nonNegInt(q.rewardGems, 1000000),
      claimed: Boolean(q.claimed),
    })),
    cardLevels: safeLevels,
    cardRanks: safeRanks,
    autoStadium: Boolean(state.autoStadium),
    stadiumCycleIndex: nonNegInt(state.stadiumCycleIndex ?? 0, 10000),
    customKit: state.customKit
      ? {
          enabled: Boolean(state.customKit.enabled),
          primaryColor: String(state.customKit.primaryColor || '#0f172a').slice(0, 16),
          secondaryColor: String(state.customKit.secondaryColor || '#f59e0b').slice(0, 16),
          accentColor: String(state.customKit.accentColor || '#fbbf24').slice(0, 16),
          shortsColor: String(state.customKit.shortsColor || '#090d12').slice(0, 16),
          socksColor: String(state.customKit.socksColor || '#f59e0b').slice(0, 16),
          gkColor: String(state.customKit.gkColor || '#10b981').slice(0, 16),
          pattern: String(state.customKit.pattern || 'sash').slice(0, 16),
          collarStyle: String(state.customKit.collarStyle || 'trim').slice(0, 12),
          sponsorText: String(state.customKit.sponsorText || '').slice(0, 16),
          numberColor: String(state.customKit.numberColor || '#f8fafc').slice(0, 16),
          applyToAllModes: Boolean(state.customKit.applyToAllModes),
        }
      : { ...DEFAULT_CUSTOM_KIT },
  };
}

export function hydrateFC27FromCloud(docData: Record<string, unknown>): FC27State | null {
  try {
    // Legacy blob fallback if an older save exists
    if (typeof docData.dataJson === 'string') {
      const parsed = JSON.parse(docData.dataJson) as Partial<FC27State>;
      return hydrateFC27State(parsed);
    }
    if (!Array.isArray(docData.ownedCardIds)) return null;
    const updatedAtRaw = docData.updatedAt as { toMillis?: () => number } | number | undefined;
    const updatedAtMs =
      typeof updatedAtRaw === 'object' && updatedAtRaw && typeof updatedAtRaw.toMillis === 'function'
        ? updatedAtRaw.toMillis()
        : typeof docData.updatedAtMs === 'number'
          ? docData.updatedAtMs
          : Date.now();
    return hydrateFC27State({
      ...(docData as Partial<FC27State>),
      updatedAtMs,
    });
  } catch {
    return null;
  }
}

export function getCardRank(state: FC27State, cardId: string): number {
  return state.cardRanks[cardId] ?? 5;
}

export function getCardDisplayOvr(state: FC27State, card: UTCard): number {
  const boosted = getBoostedPlayer(card).overall;
  const rank = getCardRank(state, card.id);
  const rankBonus = Math.floor(rank / 5);
  return Math.min(115, boosted + rankBonus);
}

export function getOwnedUTCards(state: FC27State): UTCard[] {
  return state.ownedCardIds
    .map((id) => {
      const base = INITIAL_UT_CARDS.find((c) => c.id === id);
      if (!base) return null;
      return {
        ...base,
        level: state.cardLevels[id] ?? 1,
      };
    })
    .filter((c): c is UTCard => Boolean(c));
}

export function getTeamRatingFromCards(cards: UTCard[], lineupIds: string[], cardRanks?: Record<string, number>): number {
  const active = lineupIds
    .map((id) => cards.find((c) => c.id === id))
    .filter((c): c is UTCard => Boolean(c));
  if (active.length === 0) return 75;
  const sum = active.reduce((s, c) => {
    const rank = cardRanks?.[c.id] ?? 5;
    return s + Math.min(115, getBoostedPlayer(c).overall + Math.floor(rank / 5));
  }, 0);
  return Math.round(sum / active.length);
}

export function getSquadValueCoins(state: FC27State, cards: UTCard[]): number {
  const active = state.lineupCardIds
    .map((id) => cards.find((c) => c.id === id))
    .filter((c): c is UTCard => Boolean(c));
  return active.reduce((total, c) => {
    const ovr = getCardDisplayOvr(state, c);
    const tierMult = c.tier === 'icon' ? 4.2 : c.tier === 'totw' ? 2.4 : c.tier === 'gold' ? 1.5 : 1.0;
    return total + Math.round(Math.pow(Math.max(70, ovr) - 60, 2.35) * 420 * tierMult);
  }, 0);
}

export function getDivisionInfo(rating: number): { name: string; color: string; nextAt: number } {
  if (rating >= 1800) return { name: 'Champion', color: '#f59e0b', nextAt: 2200 };
  if (rating >= 1550) return { name: 'World Class', color: '#a855f7', nextAt: 1800 };
  if (rating >= 1350) return { name: 'Elite', color: '#38bdf8', nextAt: 1550 };
  if (rating >= 1180) return { name: 'Gold', color: '#eab308', nextAt: 1350 };
  if (rating >= 1020) return { name: 'Silver', color: '#cbd5e1', nextAt: 1180 };
  return { name: 'Bronze', color: '#d97706', nextAt: 1020 };
}

export function buildRivalsLeaderboard(state: FC27State): RivalsLeaderboardRow[] {
  const div = getDivisionInfo(state.rivalsRating).name;
  const rows: RivalsLeaderboardRow[] = [
    { rank: 1, name: 'Rohan_MCFC', club: 'Mumbai City', division: 'Champion', rating: 1945 },
    { rank: 2, name: 'KylianNo9', club: 'Real Madrid', division: 'Champion', rating: 1890 },
    { rank: 3, name: 'AnfieldKing', club: 'Liverpool', division: 'Champion', rating: 1835 },
    { rank: 4, name: 'LaMasiaX', club: 'Barcelona', division: 'World Class', rating: 1690 },
    { rank: 5, name: 'BlueTiger11', club: 'India', division: 'World Class', rating: 1595 },
    { rank: 6, name: 'ZizouMagic', club: 'Ultimate XI', division: 'Elite', rating: 1410 },
    { rank: 7, name: 'You', club: state.teamName, division: div, rating: state.rivalsRating, isYou: true },
  ];
  return rows
    .sort((a, b) => b.rating - a.rating)
    .map((r, i) => ({ ...r, rank: i + 1 }));
}

export function createWorldTournament(playerTeamId: string): WorldTournamentState {
  const pool = NATIONAL_TEAMS.filter((t) => t.id !== playerTeamId);
  const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, 15);
  const teams16 = [playerTeamId, ...shuffled.map((t) => t.id)];

  const r16: TournamentMatch[] = [];
  for (let i = 0; i < 8; i++) {
    r16.push({
      id: `R16-${i}`,
      round: 'R16',
      teamAId: teams16[i * 2],
      teamBId: teams16[i * 2 + 1],
      scoreA: null,
      scoreB: null,
      winnerId: null,
    });
  }
  return {
    playerTeamId,
    matches: r16,
    championId: null,
    eliminated: false,
  };
}

function simulateTournamentMatchScore(teamAId: string, teamBId: string): { scoreA: number; scoreB: number; winnerId: string } {
  const a = NATIONAL_TEAMS.find((t) => t.id === teamAId);
  const b = NATIONAL_TEAMS.find((t) => t.id === teamBId);
  const diff = ((a?.prestige ?? 3) - (b?.prestige ?? 3)) * 0.45;
  let scoreA = Math.max(0, Math.round(Math.random() * 2.6 + Math.max(0, diff)));
  let scoreB = Math.max(0, Math.round(Math.random() * 2.6 + Math.max(0, -diff)));
  if (scoreA === scoreB) {
    if (Math.random() < 0.5) scoreA++;
    else scoreB++;
  }
  return { scoreA, scoreB, winnerId: scoreA > scoreB ? teamAId : teamBId };
}

export function advanceTournamentRound(
  t: WorldTournamentState,
  playerMatchResult: { matchId: string; scoreA: number; scoreB: number },
): WorldTournamentState {
  const matches = t.matches.map((m) => ({ ...m }));
  const target = matches.find((m) => m.id === playerMatchResult.matchId);
  if (!target) return t;

  let sA = playerMatchResult.scoreA;
  let sB = playerMatchResult.scoreB;
  if (sA === sB) {
    if (target.teamAId === t.playerTeamId) sA += 1;
    else sB += 1;
  }
  target.scoreA = sA;
  target.scoreB = sB;
  target.winnerId = sA > sB ? target.teamAId : target.teamBId;

  const round = target.round;
  const sameRound = matches.filter((m) => m.round === round);
  for (const m of sameRound) {
    if (m.winnerId) continue;
    const sim = simulateTournamentMatchScore(m.teamAId, m.teamBId);
    m.scoreA = sim.scoreA;
    m.scoreB = sim.scoreB;
    m.winnerId = sim.winnerId;
  }

  const eliminated = target.winnerId !== t.playerTeamId;
  let championId = t.championId;

  if (round === 'FINAL') {
    championId = target.winnerId;
  } else {
    const nextRound: TournamentMatch['round'] = round === 'R16' ? 'QF' : round === 'QF' ? 'SF' : 'FINAL';
    const alreadyExists = matches.some((m) => m.round === nextRound);
    if (!alreadyExists) {
      for (let i = 0; i < sameRound.length; i += 2) {
        const w1 = sameRound[i].winnerId!;
        const w2 = sameRound[i + 1].winnerId!;
        matches.push({
          id: `${nextRound}-${i / 2}`,
          round: nextRound,
          teamAId: w1,
          teamBId: w2,
          scoreA: null,
          scoreB: null,
          winnerId: null,
        });
      }
    }
  }

  return { ...t, matches, eliminated, championId };
}

export function getNextPlayerTournamentMatch(t: WorldTournamentState | null): TournamentMatch | null {
  if (!t || t.eliminated || t.championId) return null;
  return t.matches.find((m) => !m.winnerId && (m.teamAId === t.playerTeamId || m.teamBId === t.playerTeamId)) ?? null;
}

export function progressQuest(quests: QuestItem[], id: string, delta = 1): QuestItem[] {
  return quests.map((q) => {
    if (q.id !== id || q.claimed) return q;
    return { ...q, progress: Math.min(q.target, q.progress + delta) };
  });
}

export function progressQuestByIds(quests: QuestItem[], deltas: Record<string, number>): QuestItem[] {
  return quests.map((q) => {
    const d = deltas[q.id];
    if (!d || d <= 0 || q.claimed) return q;
    return { ...q, progress: Math.min(q.target, q.progress + d) };
  });
}

export function progressChatQuest(state: FC27State): FC27State {
  const nextQuests = progressQuest(state.quests, 'd-chat', 1);
  if (nextQuests === state.quests) return state;
  const next: FC27State = { ...state, quests: nextQuests, updatedAtMs: Date.now() };
  saveFC27State(next);
  return next;
}

export function getClaimableQuestCount(state: FC27State): number {
  return state.quests.filter((q) => !q.claimed && q.progress >= q.target).length;
}

export function claimQuestById(state: FC27State, questId: string): FC27State | null {
  const target = state.quests.find((q) => q.id === questId);
  if (!target || target.claimed || target.progress < target.target) return null;
  const next: FC27State = {
    ...state,
    coins: state.coins + target.rewardCoins,
    credits: state.credits + (target.rewardCredits ?? 40),
    gems: state.gems + target.rewardGems,
    quests: state.quests.map((q) => (q.id === questId ? { ...q, claimed: true } : q)),
    updatedAtMs: Date.now(),
  };
  saveFC27State(next);
  return next;
}

export function claimAllReadyQuests(state: FC27State): { next: FC27State; count: number; coins: number; credits: number; gems: number } {
  let count = 0;
  let coins = 0;
  let credits = 0;
  let gems = 0;
  const quests = state.quests.map((q) => {
    if (!q.claimed && q.progress >= q.target) {
      count += 1;
      coins += q.rewardCoins;
      credits += q.rewardCredits ?? 40;
      gems += q.rewardGems;
      return { ...q, claimed: true };
    }
    return q;
  });
  if (count === 0) return { next: state, count: 0, coins: 0, credits: 0, gems: 0 };
  const next: FC27State = {
    ...state,
    coins: state.coins + coins,
    credits: state.credits + credits,
    gems: state.gems + gems,
    quests,
    updatedAtMs: Date.now(),
  };
  saveFC27State(next);
  return { next, count, coins, credits, gems };
}

export function upgradeUTCard(state: FC27State, cardId: string): FC27State | null {
  const level = state.cardLevels[cardId] ?? 1;
  const cost = 450 + level * 220;
  if (level >= 30 || state.coins < cost) return null;
  const next: FC27State = {
    ...state,
    coins: state.coins - cost,
    cardLevels: { ...state.cardLevels, [cardId]: level + 1 },
    levelUps: state.levelUps + 1,
    quests: progressQuestByIds(state.quests, { 'd-lvl': 1, 'w-lvl3': 1, 'm-lvl8': 1 }),
    updatedAtMs: Date.now(),
  };
  saveFC27State(next);
  return next;
}

export function rankUpUTCard(state: FC27State, cardId: string): { next: FC27State; costCredits: number; costCoins: number } | null {
  const curRank = getCardRank(state, cardId);
  if (curRank >= 30) return null;
  const costCredits = 45 + curRank * 4;
  const costCoins = 500 + curRank * 40;
  if (state.credits < costCredits || state.coins < costCoins) return null;
  const next: FC27State = {
    ...state,
    credits: state.credits - costCredits,
    coins: state.coins - costCoins,
    cardRanks: { ...state.cardRanks, [cardId]: Math.min(30, curRank + 5) },
    levelUps: state.levelUps + 1,
    quests: progressQuestByIds(state.quests, { 'd-lvl': 1, 'w-lvl3': 1, 'm-lvl8': 1 }),
    updatedAtMs: Date.now(),
  };
  saveFC27State(next);
  return { next, costCredits, costCoins };
}

export function assignLineupSlot(state: FC27State, slotIdx: number, cardId: string): FC27State {
  const lineup = [...state.lineupCardIds];
  while (lineup.length < 11) {
    const spare = state.ownedCardIds.find((id) => !lineup.includes(id));
    if (!spare) break;
    lineup.push(spare);
  }
  const existingIdx = lineup.indexOf(cardId);
  const currentInSlot = lineup[slotIdx];
  if (existingIdx !== -1 && existingIdx !== slotIdx) {
    lineup[slotIdx] = cardId;
    lineup[existingIdx] = currentInSlot;
  } else {
    lineup[slotIdx] = cardId;
  }
  const next: FC27State = { ...state, lineupCardIds: lineup.slice(0, 11), updatedAtMs: Date.now() };
  saveFC27State(next);
  return next;
}

export function setUTFormation(state: FC27State, formation: UTFormationId): FC27State {
  const next: FC27State = { ...state, formation, updatedAtMs: Date.now() };
  saveFC27State(next);
  return next;
}

export function rollPackCards(state: FC27State, packType: 'starter' | 'gold' | 'credits' | 'icon'): UTCard[] {
  const pool = INITIAL_UT_CARDS.filter((c) => !state.ownedCardIds.includes(c.id));
  const fallbackPool = INITIAL_UT_CARDS;
  const pickFrom = (candidates: UTCard[], count: number): UTCard[] => {
    const src = candidates.length > 0 ? candidates : fallbackPool;
    const shuffled = [...src].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, count);
  };

  if (packType === 'icon') {
    const icons = pool.filter((c) => c.tier === 'icon');
    const stars = pool.filter((c) => c.tier === 'totw' || c.tier === 'gold');
    return [
      ...pickFrom(icons.length ? icons : INITIAL_UT_CARDS.filter((c) => c.tier === 'icon'), 1),
      ...pickFrom(stars, 1),
    ];
  }
  if (packType === 'credits') {
    const elites = pool.filter((c) => c.tier === 'icon' || c.tier === 'totw' || c.tier === 'gold');
    return pickFrom(elites.length ? elites : INITIAL_UT_CARDS.filter((c) => c.tier !== 'bronze'), 3);
  }
  if (packType === 'gold') {
    const elites = pool.filter((c) => c.tier === 'gold' || c.tier === 'totw' || c.tier === 'icon');
    return pickFrom(elites.length ? elites : INITIAL_UT_CARDS, 2);
  }
  const commons = pool.filter((c) => c.tier === 'isl-legend' || c.tier === 'silver' || c.tier === 'gold');
  return pickFrom(commons.length ? commons : INITIAL_UT_CARDS, 2);
}

export function applyMatchRewardsToFC27(
  state: FC27State,
  opts: {
    userScored: number;
    oppScored: number;
    mode: 'quick' | 'rivals' | 'vs-attack' | 'manager' | 'tournament' | 'online' | 'training' | 'event';
    tournamentMatchId?: string;
    isUserHome?: boolean;
  },
): { next: FC27State; coinsEarned: number; creditsEarned: number; ratingDelta: number } {
  const won = opts.userScored > opts.oppScored;
  const drew = opts.userScored === opts.oppScored;
  const coinsEarned =
    opts.mode === 'training'
      ? 150 + opts.userScored * 50
      : won
        ? 650 + opts.userScored * 90
        : drew
          ? 350 + opts.userScored * 60
          : 200 + opts.userScored * 40;
  const creditsEarned =
    opts.mode === 'training'
      ? 15 + opts.userScored * 5
      : won
        ? 60 + opts.userScored * 12
        : drew
          ? 30 + opts.userScored * 6
          : 15 + opts.userScored * 4;
  let ratingDelta = 0;

  let rivalsWins = state.rivalsWins;
  let rivalsDraws = state.rivalsDraws;
  let rivalsLosses = state.rivalsLosses;
  let vsAttackWins = state.vsAttackWins;
  let managerModeWins = state.managerModeWins;

  if (opts.mode === 'rivals' || opts.mode === 'vs-attack' || opts.mode === 'manager' || opts.mode === 'online') {
    ratingDelta = won ? 28 : drew ? 4 : -16;
    if (won) {
      rivalsWins++;
      if (opts.mode === 'vs-attack') vsAttackWins++;
      if (opts.mode === 'manager') managerModeWins++;
    } else if (drew) rivalsDraws++;
    else rivalsLosses++;
  }

  const deltas: Record<string, number> = {
    'd-train': 1,
    'd-matches2': 1,
    'w-matches5': 1,
    'm-matches20': 1,
    'd-goals': opts.userScored,
    'w-goals12': opts.userScored,
    'm-goals40': opts.userScored,
    'a-goals10': opts.userScored,
    'a-goals50': opts.userScored,
  };
  if (won) {
    deltas['d-win'] = 1;
    deltas['w-wins3'] = 1;
    deltas['m-wins10'] = 1;
    if (opts.mode === 'rivals' || opts.mode === 'vs-attack' || opts.mode === 'manager' || opts.mode === 'online') {
      deltas['q-rivals'] = 1;
    }
  }
  let quests = progressQuestByIds(state.quests, deltas);

  let tournament = state.tournament;
  if (opts.mode === 'tournament' && tournament && opts.tournamentMatchId) {
    tournament = advanceTournamentRound(tournament, {
      matchId: opts.tournamentMatchId,
      scoreA: opts.isUserHome ? opts.userScored : opts.oppScored,
      scoreB: opts.isUserHome ? opts.oppScored : opts.userScored,
    });
    if (tournament.matches.some((m) => m.round === 'SF')) {
      quests = progressQuest(quests, 'q-tourney', 1);
    }
  }

  const next: FC27State = {
    ...state,
    coins: state.coins + coinsEarned,
    credits: state.credits + creditsEarned,
    rivalsRating: Math.max(800, state.rivalsRating + ratingDelta),
    rivalsWins,
    rivalsDraws,
    rivalsLosses,
    vsAttackWins,
    managerModeWins,
    leagueContribution: state.leagueContribution + (won ? 60 : 25),
    tournament,
    quests,
    totalGoals: state.totalGoals + opts.userScored,
    totalMatches: state.totalMatches + 1,
    updatedAtMs: Date.now(),
  };
  saveFC27State(next);
  return { next, coinsEarned, creditsEarned, ratingDelta };
}

export function getNationalTeamById(id: string): WorldClub | undefined {
  return NATIONAL_TEAMS.find((n) => n.id === id);
}

export interface PromoRedeemResult {
  ok: boolean;
  message: string;
  next?: FC27State;
  coinsAdded?: number;
  creditsAdded?: number;
  gemsAdded?: number;
  unlockedCards?: UTCard[];
}

interface PromoCodeDef {
  coins: number;
  credits: number;
  gems: number;
  cards: string[];
  rankBoost?: number;
  label: string;
}

const PROMO_CODES: Record<string, PromoCodeDef> = {
  ARYA: { coins: 25000, credits: 1000, gems: 250, cards: ['ut-mbappe', 'ut-icon-ronaldinho'], rankBoost: 25, label: 'Mbappé + Ronaldinho' },
  WELCOME2027: { coins: 15000, credits: 600, gems: 180, cards: ['ut-bellingham', 'ut-yamal'], rankBoost: 15, label: 'Starter Season Bundle' },
  MESSI10: { coins: 20000, credits: 750, gems: 200, cards: ['ut-messi', 'ut-dimaria'], rankBoost: 25, label: 'GOAT Argentina Drop' },
  RONALDO7: { coins: 20000, credits: 750, gems: 200, cards: ['ut-ronaldo', 'ut-icon-figo'], rankBoost: 25, label: 'CR7 Portugal Drop' },
  PELE99: { coins: 30000, credits: 1200, gems: 300, cards: ['ut-icon-pele', 'ut-icon-r9'], rankBoost: 30, label: 'Brazil Legends Duo' },
  BRAZIL: { coins: 18000, credits: 650, gems: 175, cards: ['ut-neymar', 'ut-vinicius', 'ut-alisson'], rankBoost: 20, label: 'Seleção Trio' },
  INDIAXI: { coins: 15000, credits: 700, gems: 200, cards: ['ut-isl-chhetri', 'ut-isl-thapa', 'ut-isl-gurpreet'], rankBoost: 25, label: 'Blue Tigers Pack' },
  ICONS: { coins: 22000, credits: 900, gems: 240, cards: ['ut-icon-zidane', 'ut-icon-maldini', 'ut-icon-cruyff'], rankBoost: 25, label: 'All-Time ICONs Trio' },
  FREEPACK: { coins: 12000, credits: 450, gems: 150, cards: ['ut-haaland', 'ut-salah'], rankBoost: 15, label: 'Premier League Scorers' },
  COINS50K: { coins: 50000, credits: 300, gems: 100, cards: [], label: '50K Coin Vault' },
  GEMS500: { coins: 8000, credits: 350, gems: 500, cards: [], label: '500 Gems Chest' },
  CREDITS1K: { coins: 10000, credits: 1000, gems: 150, cards: [], label: '1,000 Credits Drop' },
  WORLDCUP: { coins: 24000, credits: 800, gems: 220, cards: ['ut-icon-maradona', 'ut-icon-beckenbauer'], rankBoost: 25, label: 'World Cup Captains' },
  CHAMPION: { coins: 18000, credits: 700, gems: 200, cards: ['ut-kdb', 'ut-vandijk', 'ut-rodri'], rankBoost: 20, label: 'Champions Spine' },
  LEGENDARY: { coins: 35000, credits: 1500, gems: 400, cards: ['ut-icon-henry', 'ut-icon-buffon', 'ut-icon-puskas'], rankBoost: 30, label: 'Legendary Mega Vault' },
};

export const PROMO_CODE_HINTS: Array<{ code: string; label: string }> = Object.entries(PROMO_CODES).map(
  ([code, def]) => ({ code, label: def.label }),
);

export function redeemPromoCode(state: FC27State, rawCode: string): PromoRedeemResult {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    return { ok: false, message: 'Enter a promo code first.' };
  }
  const today = getDailyKey();
  if (state.lastPromoRedeemDay === today) {
    return {
      ok: false,
      message: 'Daily limit reached: You can only redeem 1 promo code per day. Come back tomorrow!',
    };
  }
  const redeemed = state.redeemedPromoCodes ?? [];
  if (redeemed.includes(code)) {
    return { ok: false, message: `Promo code ${code} has already been redeemed.` };
  }

  const def = PROMO_CODES[code];
  if (!def) {
    return { ok: false, message: `Invalid promo code "${code}". Catch a Surprise Code Drop while playing!` };
  }

  const ownedSet = new Set(state.ownedCardIds);
  const nextRanks = { ...state.cardRanks };
  const unlockedCards: UTCard[] = [];
  for (const gid of def.cards) {
    const card = INITIAL_UT_CARDS.find((c) => c.id === gid);
    if (card) {
      ownedSet.add(gid);
      if (def.rankBoost) {
        nextRanks[gid] = Math.max(nextRanks[gid] ?? 5, def.rankBoost);
      }
      unlockedCards.push(card);
    }
  }

  const nextRedeemed = [...redeemed, code];
  const nextOwned = [...ownedSet];
  const quests = progressQuestByIds(state.quests, {
    'm-promo': 1,
    'a-promo3': 1,
    ...(unlockedCards.length > 0 ? { 'm-sign3': unlockedCards.length } : {}),
  }).map((q) => (q.id === 'a-squad20' ? { ...q, progress: Math.min(q.target, Math.max(q.progress, nextOwned.length)) } : q));

  const next: FC27State = {
    ...state,
    coins: state.coins + def.coins,
    credits: state.credits + def.credits,
    gems: state.gems + def.gems,
    ownedCardIds: nextOwned,
    cardRanks: nextRanks,
    redeemedPromoCodes: nextRedeemed,
    lastPromoRedeemDay: today,
    quests,
    updatedAtMs: Date.now(),
  };
  saveFC27State(next);

  const cardText = unlockedCards.length > 0 ? ` + ${unlockedCards.map((c) => c.player.shortName).join(', ')}` : '';
  return {
    ok: true,
    message: `Code ${code} redeemed! +${def.coins.toLocaleString()} Coins, +${def.credits.toLocaleString()} Cr, +${def.gems} Gems${cardText}!`,
    next,
    coinsAdded: def.coins,
    creditsAdded: def.credits,
    gemsAdded: def.gems,
    unlockedCards,
  };
}

export function getCardShopPrices(card: UTCard): { coins: number; credits: number } {
  const coins = card.packCost ?? 2500;
  const credits = Math.max(40, Math.round(coins / 18));
  return { coins, credits };
}

export function buyUTCardWithCurrency(
  state: FC27State,
  card: UTCard,
  payWith: 'coins' | 'credits',
): { ok: boolean; message: string; next?: FC27State } {
  if (state.ownedCardIds.includes(card.id)) {
    return { ok: false, message: `${card.player.shortName} is already in your squad.` };
  }
  const { coins, credits } = getCardShopPrices(card);
  const nextOwned = [...state.ownedCardIds, card.id];
  const quests = progressQuestByIds(state.quests, {
    'q-pack': 1,
    'm-sign3': 1,
  }).map((q) => (q.id === 'a-squad20' ? { ...q, progress: Math.min(q.target, Math.max(q.progress, nextOwned.length)) } : q));

  if (payWith === 'coins') {
    if (state.coins < coins) {
      return { ok: false, message: `Need ${coins.toLocaleString()} Coins to sign ${card.player.shortName}.` };
    }
    const next: FC27State = {
      ...state,
      coins: state.coins - coins,
      ownedCardIds: nextOwned,
      quests,
      updatedAtMs: Date.now(),
    };
    saveFC27State(next);
    return { ok: true, message: `Signed ${card.player.name} for ${coins.toLocaleString()} Coins!`, next };
  }
  if (state.credits < credits) {
    return { ok: false, message: `Need ${credits.toLocaleString()} Credits to sign ${card.player.shortName}.` };
  }
  const next: FC27State = {
    ...state,
    credits: state.credits - credits,
    ownedCardIds: nextOwned,
    quests,
    updatedAtMs: Date.now(),
  };
  saveFC27State(next);
  return { ok: true, message: `Signed ${card.player.name} for ${credits.toLocaleString()} Credits!`, next };
}
