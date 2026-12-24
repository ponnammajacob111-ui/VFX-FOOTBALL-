import type { Club, FootballPlayer, FormationId, KitPattern, PlayStyleId, Position } from './types';
import { computeOverall, generatePlayer } from './data';
import { buildExtraUTCards } from './extraStars';

export type TeamCategory = 'premier-league' | 'laliga' | 'isl' | 'national' | 'ultimate';

export interface WorldClub extends Club {
  category: TeamCategory;
  leagueLabel: string;
  flag?: string;
}

export type CardTier = 'bronze' | 'silver' | 'gold' | 'totw' | 'icon' | 'isl-legend';

export interface UTCard {
  id: string;
  player: FootballPlayer;
  tier: CardTier;
  clubLabel: string;
  nation: string;
  level: number; // 1..30
  packCost?: number;
  featured?: boolean;
}

const SKIN_TONES = ['#f2cbb0', '#e5b895', '#d49d75', '#b97f57', '#8f5a38', '#683f26'];
const HAIR_COLORS = ['#181310', '#2b1f16', '#4a3320', '#705032', '#9c7848', '#332e2c'];

function makeStarPlayer(
  id: string,
  name: string,
  shortName: string,
  number: number,
  position: Position,
  nationality: string,
  attrs: FootballPlayer['attrs'],
  skinIdx: number,
  hairIdx: number,
  hairStyle: FootballPlayer['hairStyle'],
  age = 25,
): FootballPlayer {
  const overall = computeOverall(position, attrs);
  return {
    id,
    name,
    shortName,
    number,
    position,
    age,
    nationality,
    overall,
    potential: Math.min(99, overall + 4),
    fitness: 99,
    morale: 92,
    value: Math.round(Math.pow(Math.max(0.5, (overall - 50) / 18), 2.5) * 18),
    wage: Math.round(overall * 2.2),
    goals: 0,
    assists: 0,
    appearances: 0,
    yellowCards: 0,
    redCards: 0,
    skinTone: SKIN_TONES[skinIdx % SKIN_TONES.length],
    hairColor: HAIR_COLORS[hairIdx % HAIR_COLORS.length],
    hairStyle,
    attrs,
  };
}

function buildNamedRoster(
  prefix: string,
  baseOvr: number,
  stars: FootballPlayer[],
  nationLabel: string,
): { roster: FootballPlayer[]; startingIds: string[] } {
  const positions: Position[] = ['GK', 'DEF', 'DEF', 'DEF', 'DEF', 'MID', 'MID', 'MID', 'FWD', 'FWD', 'FWD'];
  const numbers = [1, 3, 4, 5, 2, 8, 6, 10, 11, 9, 7];
  const roster: FootballPlayer[] = [];
  const used = new Set<string>();

  for (let i = 0; i < positions.length; i++) {
    const pos = positions[i];
    const star = stars.find((s) => s.position === pos && !used.has(s.id));
    if (star) {
      used.add(star.id);
      roster.push({ ...star, id: `${prefix}-${star.id}` });
    } else {
      const p = generatePlayer(`${prefix}-p${i}`, pos, baseOvr, numbers[i], `${prefix}-${i}`);
      p.nationality = nationLabel;
      roster.push(p);
    }
  }
  // Add any remaining stars as bench
  for (const s of stars) {
    if (!used.has(s.id)) {
      used.add(s.id);
      roster.push({ ...s, id: `${prefix}-${s.id}` });
    }
  }
  // Ensure bench has at least 3 extras
  for (let i = 0; i < 3; i++) {
    const pos: Position = i === 0 ? 'FWD' : i === 1 ? 'MID' : 'DEF';
    const p = generatePlayer(`${prefix}-sub${i}`, pos, baseOvr - 4, 14 + i, `${prefix}-sub-${i}`);
    p.nationality = nationLabel;
    roster.push(p);
  }
  return { roster, startingIds: roster.slice(0, 11).map((p) => p.id) };
}

interface WorldClubSpec {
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
  prestige: number;
  baseOvr: number;
  category: TeamCategory;
  leagueLabel: string;
  formation: FormationId;
  style: PlayStyleId;
  stars: FootballPlayer[];
  flag?: string;
}

function toWorldClub(s: WorldClubSpec): WorldClub {
  const { roster, startingIds } = buildNamedRoster(s.id, s.baseOvr, s.stars, s.flag ? s.shortName : s.city);
  return {
    id: s.id,
    name: s.name,
    shortName: s.shortName,
    code: s.code,
    city: s.city,
    stadium: s.stadium,
    capacity: s.capacity,
    primaryColor: s.primaryColor,
    secondaryColor: s.secondaryColor,
    accentColor: s.accentColor,
    gkColor: s.gkColor,
    shortsColor: s.shortsColor,
    socksColor: s.socksColor,
    pattern: s.pattern,
    prestige: s.prestige,
    budget: s.prestige * 40,
    objective: s.category === 'national' ? 'Win The World\'s Game' : `Win ${s.leagueLabel}`,
    formation: s.formation,
    style: s.style,
    roster,
    startingIds,
    category: s.category,
    leagueLabel: s.leagueLabel,
    flag: s.flag,
  };
}

// ==========================================
// 1. SUPERSTARS, ISL LEGENDS & ICON CARDS
// ==========================================

export const INITIAL_UT_CARDS: UTCard[] = [
  // Global Superstars
  {
    id: 'ut-mbappe',
    tier: 'totw',
    clubLabel: 'Real Madrid',
    nation: 'France',
    level: 1,
    packCost: 4200,
    featured: true,
    player: makeStarPlayer('mbappe', 'Kylian Mbappé', 'MBAPPÉ', 9, 'FWD', 'France', { pace: 97, shooting: 92, passing: 82, dribbling: 94, defending: 38, physical: 80 }, 4, 0, 'fade', 27),
  },
  {
    id: 'ut-bellingham',
    tier: 'totw',
    clubLabel: 'Real Madrid',
    nation: 'England',
    level: 1,
    packCost: 3900,
    featured: true,
    player: makeStarPlayer('bellingham', 'Jude Bellingham', 'BELLINGHAM', 5, 'MID', 'England', { pace: 84, shooting: 86, passing: 88, dribbling: 90, defending: 80, physical: 86 }, 3, 0, 'fade', 23),
  },
  {
    id: 'ut-pedri',
    tier: 'gold',
    clubLabel: 'FC Barcelona',
    nation: 'Spain',
    level: 1,
    packCost: 3400,
    featured: true,
    player: makeStarPlayer('pedri', 'Pedri González', 'PEDRI', 8, 'MID', 'Spain', { pace: 83, shooting: 76, passing: 93, dribbling: 92, defending: 70, physical: 72 }, 1, 1, 'short', 24),
  },
  {
    id: 'ut-salah',
    tier: 'totw',
    clubLabel: 'Liverpool',
    nation: 'Egypt',
    level: 1,
    packCost: 3600,
    player: makeStarPlayer('salah', 'Mohamed Salah', 'SALAH', 11, 'FWD', 'Egypt', { pace: 91, shooting: 90, passing: 84, dribbling: 91, defending: 45, physical: 77 }, 2, 0, 'curly', 33),
  },
  {
    id: 'ut-haaland',
    tier: 'gold',
    clubLabel: 'Man City',
    nation: 'Norway',
    level: 1,
    packCost: 3800,
    player: makeStarPlayer('haaland', 'Erling Haaland', 'HAALAND', 9, 'FWD', 'Norway', { pace: 89, shooting: 95, passing: 72, dribbling: 81, defending: 45, physical: 91 }, 0, 4, 'headband', 26),
  },
  {
    id: 'ut-vinicius',
    tier: 'gold',
    clubLabel: 'Real Madrid',
    nation: 'Brazil',
    level: 1,
    packCost: 3700,
    player: makeStarPlayer('vinicius', 'Vinícius Jr.', 'VINI JR', 7, 'FWD', 'Brazil', { pace: 95, shooting: 86, passing: 83, dribbling: 94, defending: 34, physical: 72 }, 4, 0, 'fade', 26),
  },
  {
    id: 'ut-yamal',
    tier: 'totw',
    clubLabel: 'FC Barcelona',
    nation: 'Spain',
    level: 1,
    packCost: 3500,
    player: makeStarPlayer('yamal', 'Lamine Yamal', 'YAMAL', 19, 'FWD', 'Spain', { pace: 91, shooting: 82, passing: 86, dribbling: 93, defending: 36, physical: 68 }, 3, 0, 'curly', 19),
  },
  {
    id: 'ut-kdb',
    tier: 'gold',
    clubLabel: 'Man City',
    nation: 'Belgium',
    level: 1,
    packCost: 3200,
    player: makeStarPlayer('kdb', 'Kevin De Bruyne', 'DE BRUYNE', 17, 'MID', 'Belgium', { pace: 76, shooting: 87, passing: 95, dribbling: 88, defending: 66, physical: 78 }, 0, 4, 'short', 34),
  },
  {
    id: 'ut-vandijk',
    tier: 'gold',
    clubLabel: 'Liverpool',
    nation: 'Netherlands',
    level: 1,
    packCost: 3300,
    player: makeStarPlayer('vandijk', 'Virgil van Dijk', 'VAN DIJK', 4, 'DEF', 'Netherlands', { pace: 81, shooting: 62, passing: 78, dribbling: 74, defending: 93, physical: 91 }, 3, 0, 'headband', 34),
  },
  {
    id: 'ut-palmer',
    tier: 'gold',
    clubLabel: 'Chelsea',
    nation: 'England',
    level: 1,
    packCost: 2900,
    player: makeStarPlayer('palmer', 'Cole Palmer', 'PALMER', 20, 'MID', 'England', { pace: 82, shooting: 86, passing: 88, dribbling: 89, defending: 56, physical: 70 }, 0, 3, 'fade', 24),
  },
  {
    id: 'ut-dias',
    tier: 'gold',
    clubLabel: 'Man City',
    nation: 'Portugal',
    level: 1,
    packCost: 2800,
    player: makeStarPlayer('dias', 'Rúben Dias', 'R. DIAS', 3, 'DEF', 'Portugal', { pace: 74, shooting: 48, passing: 74, dribbling: 70, defending: 91, physical: 89 }, 1, 1, 'short', 29),
  },
  {
    id: 'ut-saliba',
    tier: 'gold',
    clubLabel: 'Arsenal',
    nation: 'France',
    level: 1,
    packCost: 2900,
    player: makeStarPlayer('saliba', 'William Saliba', 'SALIBA', 2, 'DEF', 'France', { pace: 84, shooting: 44, passing: 76, dribbling: 75, defending: 90, physical: 87 }, 4, 0, 'fade', 25),
  },
  {
    id: 'ut-hakimi',
    tier: 'gold',
    clubLabel: 'Morocco',
    nation: 'Morocco',
    level: 1,
    packCost: 2600,
    player: makeStarPlayer('hakimi', 'Achraf Hakimi', 'HAKIMI', 2, 'DEF', 'Morocco', { pace: 93, shooting: 76, passing: 82, dribbling: 84, defending: 80, physical: 79 }, 2, 0, 'fade', 27),
  },
  {
    id: 'ut-courtois',
    tier: 'gold',
    clubLabel: 'Real Madrid',
    nation: 'Belgium',
    level: 1,
    packCost: 3000,
    player: makeStarPlayer('courtois', 'Thibaut Courtois', 'COURTOIS', 1, 'GK', 'Belgium', { pace: 50, shooting: 26, passing: 78, dribbling: 45, defending: 25, physical: 88, gk: 92 }, 0, 1, 'short', 33),
  },
  {
    id: 'ut-bruno',
    tier: 'gold',
    clubLabel: 'Man United',
    nation: 'Portugal',
    level: 1,
    packCost: 2700,
    player: makeStarPlayer('bruno', 'Bruno Fernandes', 'FERNANDES', 8, 'MID', 'Portugal', { pace: 76, shooting: 86, passing: 91, dribbling: 85, defending: 68, physical: 74 }, 1, 1, 'short', 31),
  },

  // Legendary ICONs
  {
    id: 'ut-icon-beckham',
    tier: 'icon',
    clubLabel: 'ICON',
    nation: 'England',
    level: 1,
    packCost: 5800,
    featured: true,
    player: makeStarPlayer('beckham', 'David Beckham', 'BECKHAM', 7, 'MID', 'England', { pace: 84, shooting: 90, passing: 96, dribbling: 88, defending: 74, physical: 82 }, 0, 4, 'short', 29),
  },
  {
    id: 'ut-icon-ronaldinho',
    tier: 'icon',
    clubLabel: 'ICON',
    nation: 'Brazil',
    level: 1,
    packCost: 6500,
    featured: true,
    player: makeStarPlayer('ronaldinho', 'Ronaldinho Gaúcho', 'RONALDINHO', 10, 'FWD', 'Brazil', { pace: 92, shooting: 91, passing: 93, dribbling: 98, defending: 42, physical: 78 }, 3, 0, 'headband', 27),
  },
  {
    id: 'ut-icon-zidane',
    tier: 'icon',
    clubLabel: 'ICON',
    nation: 'France',
    level: 1,
    packCost: 6600,
    featured: true,
    player: makeStarPlayer('zidane', 'Zinedine Zidane', 'ZIDANE', 5, 'MID', 'France', { pace: 85, shooting: 91, passing: 96, dribbling: 96, defending: 76, physical: 86 }, 1, 0, 'short', 30),
  },
  {
    id: 'ut-icon-zlatan',
    tier: 'icon',
    clubLabel: 'ICON',
    nation: 'Sweden',
    level: 1,
    packCost: 6100,
    featured: true,
    player: makeStarPlayer('zlatan', 'Zlatan Ibrahimović', 'IBRAHIMOVIĆ', 11, 'FWD', 'Sweden', { pace: 84, shooting: 96, passing: 85, dribbling: 90, defending: 46, physical: 94 }, 1, 1, 'headband', 31),
  },
  {
    id: 'ut-icon-maldini',
    tier: 'icon',
    clubLabel: 'ICON',
    nation: 'Italy',
    level: 1,
    packCost: 6000,
    player: makeStarPlayer('maldini', 'Paolo Maldini', 'MALDINI', 3, 'DEF', 'Italy', { pace: 86, shooting: 60, passing: 82, dribbling: 76, defending: 97, physical: 90 }, 1, 1, 'short', 29),
  },
  {
    id: 'ut-icon-rcarlos',
    tier: 'icon',
    clubLabel: 'ICON',
    nation: 'Brazil',
    level: 1,
    packCost: 5600,
    player: makeStarPlayer('rcarlos', 'Roberto Carlos', 'R. CARLOS', 6, 'DEF', 'Brazil', { pace: 94, shooting: 88, passing: 86, dribbling: 84, defending: 88, physical: 86 }, 3, 0, 'fade', 28),
  },
  {
    id: 'ut-icon-casillas',
    tier: 'icon',
    clubLabel: 'ICON',
    nation: 'Spain',
    level: 1,
    packCost: 5400,
    player: makeStarPlayer('casillas', 'Iker Casillas', 'CASILLAS', 1, 'GK', 'Spain', { pace: 56, shooting: 28, passing: 82, dribbling: 52, defending: 28, physical: 86, gk: 95 }, 1, 1, 'short', 29),
  },

  // Indian Super League (ISL) Local Legends
  {
    id: 'ut-isl-chhetri',
    tier: 'isl-legend',
    clubLabel: 'Bengaluru FC',
    nation: 'India',
    level: 1,
    packCost: 1400,
    featured: true,
    player: makeStarPlayer('chhetri', 'Sunil Chhetri', 'CHHETRI', 11, 'FWD', 'India', { pace: 82, shooting: 86, passing: 80, dribbling: 84, defending: 48, physical: 76 }, 2, 0, 'short', 38),
  },
  {
    id: 'ut-isl-chhangte',
    tier: 'isl-legend',
    clubLabel: 'Mumbai City FC',
    nation: 'India',
    level: 1,
    packCost: 1200,
    featured: true,
    player: makeStarPlayer('chhangte', 'Lallianzuala Chhangte', 'CHHANGTE', 7, 'FWD', 'India', { pace: 90, shooting: 80, passing: 78, dribbling: 84, defending: 45, physical: 72 }, 2, 0, 'fade', 28),
  },
  {
    id: 'ut-isl-singh',
    tier: 'isl-legend',
    clubLabel: 'Mumbai City FC',
    nation: 'India',
    level: 1,
    packCost: 1100,
    player: makeStarPlayer('bsingh', 'Bipin Singh', 'B. SINGH', 29, 'FWD', 'India', { pace: 87, shooting: 78, passing: 76, dribbling: 82, defending: 42, physical: 70 }, 2, 0, 'fade', 30),
  },
  {
    id: 'ut-isl-apui',
    tier: 'isl-legend',
    clubLabel: 'Mumbai City FC',
    nation: 'India',
    level: 1,
    packCost: 1150,
    player: makeStarPlayer('apuia', 'Lalengmawia Ralte', 'APUIA', 45, 'MID', 'India', { pace: 78, shooting: 74, passing: 83, dribbling: 82, defending: 79, physical: 76 }, 2, 0, 'short', 25),
  },
  {
    id: 'ut-isl-mehtab',
    tier: 'isl-legend',
    clubLabel: 'Mumbai City FC',
    nation: 'India',
    level: 1,
    packCost: 1000,
    player: makeStarPlayer('mehtab', 'Mehtab Singh', 'MEHTAB', 4, 'DEF', 'India', { pace: 76, shooting: 45, passing: 72, dribbling: 68, defending: 80, physical: 82 }, 2, 0, 'short', 27),
  },
  {
    id: 'ut-isl-lachenpa',
    tier: 'isl-legend',
    clubLabel: 'Mumbai City FC',
    nation: 'India',
    level: 1,
    packCost: 1000,
    player: makeStarPlayer('lachenpa', 'Phurba Lachenpa', 'LACHENPA', 1, 'GK', 'India', { pace: 48, shooting: 22, passing: 72, dribbling: 40, defending: 22, physical: 78, gk: 80 }, 2, 0, 'short', 27),
  },
  {
    id: 'ut-isl-anwar',
    tier: 'isl-legend',
    clubLabel: 'Mohun Bagan SG',
    nation: 'India',
    level: 1,
    packCost: 1100,
    player: makeStarPlayer('anwar', 'Anwar Ali', 'ANWAR', 5, 'DEF', 'India', { pace: 78, shooting: 52, passing: 76, dribbling: 70, defending: 81, physical: 82 }, 2, 0, 'short', 26),
  },
  {
    id: 'ut-isl-sandesh',
    tier: 'isl-legend',
    clubLabel: 'FC Goa',
    nation: 'India',
    level: 1,
    packCost: 1100,
    player: makeStarPlayer('jhingan', 'Sandesh Jhingan', 'JHINGAN', 21, 'DEF', 'India', { pace: 72, shooting: 48, passing: 70, dribbling: 64, defending: 82, physical: 86 }, 2, 0, 'short', 32),
  },
  {
    id: 'ut-isl-brandon',
    tier: 'isl-legend',
    clubLabel: 'FC Goa',
    nation: 'India',
    level: 1,
    packCost: 1150,
    player: makeStarPlayer('brandon', 'Brandon Fernandes', 'BRANDON', 10, 'MID', 'India', { pace: 76, shooting: 78, passing: 84, dribbling: 81, defending: 56, physical: 70 }, 2, 0, 'short', 31),
  },
  {
    id: 'ut-isl-sah',
    tier: 'isl-legend',
    clubLabel: 'Mohun Bagan SG',
    nation: 'India',
    level: 1,
    packCost: 1050,
    player: makeStarPlayer('sahal', 'Sahal Abdul Samad', 'SAHAL', 18, 'MID', 'India', { pace: 82, shooting: 75, passing: 80, dribbling: 85, defending: 58, physical: 68 }, 2, 0, 'fade', 29),
  },
  {
    id: 'ut-isl-gurpreet',
    tier: 'silver',
    clubLabel: 'Bengaluru FC',
    nation: 'India',
    level: 1,
    packCost: 900,
    player: makeStarPlayer('gurpreet', 'Gurpreet Singh Sandhu', 'GURPREET', 1, 'GK', 'India', { pace: 46, shooting: 22, passing: 70, dribbling: 38, defending: 24, physical: 84, gk: 79 }, 2, 0, 'short', 33),
  },
  ...buildExtraUTCards(makeStarPlayer),
];

// Helper to get star player copy by UT card id
function star(cardId: string): FootballPlayer {
  const c = INITIAL_UT_CARDS.find((u) => u.id === cardId)!;
  return { ...c.player };
}

// ==========================================
// 2. WORLD CLUBS (Premier League, LALIGA, ISL)
// ==========================================

const CLUB_SPECS: WorldClubSpec[] = [
  // Premier League
  {
    id: 'pl-liverpool',
    name: 'Liverpool FC',
    shortName: 'Liverpool',
    code: 'LIV',
    city: 'Liverpool',
    stadium: 'Anfield',
    capacity: 61276,
    primaryColor: '#c8102e',
    secondaryColor: '#f6eb61',
    accentColor: '#f6eb61',
    gkColor: '#10b981',
    shortsColor: '#c8102e',
    socksColor: '#c8102e',
    pattern: 'solid',
    prestige: 5,
    baseOvr: 85,
    category: 'premier-league',
    leagueLabel: 'Premier League',
    formation: '4-3-3',
    style: 'press',
    stars: [star('ut-salah'), star('ut-vandijk'), star('ut-alisson'), star('ut-macallister'), star('ut-ldiaz'), star('ut-jota')],
  },
  {
    id: 'pl-mancity',
    name: 'Manchester City',
    shortName: 'Man City',
    code: 'MCI',
    city: 'Manchester',
    stadium: 'Etihad Stadium',
    capacity: 53400,
    primaryColor: '#6cabdd',
    secondaryColor: '#ffffff',
    accentColor: '#1c2c5b',
    gkColor: '#eab308',
    shortsColor: '#ffffff',
    socksColor: '#6cabdd',
    pattern: 'solid',
    prestige: 5,
    baseOvr: 86,
    category: 'premier-league',
    leagueLabel: 'Premier League',
    formation: '4-3-3',
    style: 'possession',
    stars: [star('ut-haaland'), star('ut-kdb'), star('ut-dias'), star('ut-foden'), star('ut-rodri'), star('ut-bsilva')],
  },
  {
    id: 'pl-chelsea',
    name: 'Chelsea FC',
    shortName: 'Chelsea',
    code: 'CHE',
    city: 'London',
    stadium: 'Stamford Bridge',
    capacity: 40341,
    primaryColor: '#034694',
    secondaryColor: '#ffffff',
    accentColor: '#d1d5db',
    gkColor: '#f59e0b',
    shortsColor: '#034694',
    socksColor: '#ffffff',
    pattern: 'solid',
    prestige: 5,
    baseOvr: 83,
    category: 'premier-league',
    leagueLabel: 'Premier League',
    formation: '4-3-3',
    style: 'balanced',
    stars: [star('ut-palmer')],
  },
  {
    id: 'pl-arsenal',
    name: 'Arsenal FC',
    shortName: 'Arsenal',
    code: 'ARS',
    city: 'London',
    stadium: 'Emirates Stadium',
    capacity: 60704,
    primaryColor: '#ef0107',
    secondaryColor: '#ffffff',
    accentColor: '#d4af37',
    gkColor: '#0ea5e9',
    shortsColor: '#ffffff',
    socksColor: '#ef0107',
    pattern: 'halves',
    prestige: 5,
    baseOvr: 85,
    category: 'premier-league',
    leagueLabel: 'Premier League',
    formation: '4-3-3',
    style: 'possession',
    stars: [star('ut-saliba'), star('ut-saka'), star('ut-odegaard')],
  },
  {
    id: 'pl-manutd',
    name: 'Manchester United',
    shortName: 'Man United',
    code: 'MUN',
    city: 'Manchester',
    stadium: 'Old Trafford',
    capacity: 74310,
    primaryColor: '#da291c',
    secondaryColor: '#0f172a',
    accentColor: '#fbe122',
    gkColor: '#22c55e',
    shortsColor: '#ffffff',
    socksColor: '#0f172a',
    pattern: 'solid',
    prestige: 5,
    baseOvr: 82,
    category: 'premier-league',
    leagueLabel: 'Premier League',
    formation: '4-3-3',
    style: 'counter',
    stars: [star('ut-bruno')],
  },
  {
    id: 'pl-spurs',
    name: 'Tottenham Hotspur',
    shortName: 'Tottenham',
    code: 'TOT',
    city: 'London',
    stadium: 'Tottenham Stadium',
    capacity: 62850,
    primaryColor: '#f8fafc',
    secondaryColor: '#132257',
    accentColor: '#132257',
    gkColor: '#10b981',
    shortsColor: '#132257',
    socksColor: '#f8fafc',
    pattern: 'solid',
    prestige: 4,
    baseOvr: 82,
    category: 'premier-league',
    leagueLabel: 'Premier League',
    formation: '4-3-3',
    style: 'press',
    stars: [star('ut-son')],
  },

  // LALIGA EA SPORTS
  {
    id: 'll-realmadrid',
    name: 'Real Madrid CF',
    shortName: 'Real Madrid',
    code: 'RMA',
    city: 'Madrid',
    stadium: 'Santiago Bernabéu',
    capacity: 85000,
    primaryColor: '#f8fafc',
    secondaryColor: '#1e293b',
    accentColor: '#d4af37',
    gkColor: '#10b981',
    shortsColor: '#f8fafc',
    socksColor: '#f8fafc',
    pattern: 'sash',
    prestige: 5,
    baseOvr: 88,
    category: 'laliga',
    leagueLabel: 'LALIGA EA SPORTS',
    formation: '4-3-3',
    style: 'counter',
    stars: [star('ut-mbappe'), star('ut-bellingham'), star('ut-vinicius'), star('ut-courtois'), star('ut-rodrygo'), star('ut-valverde'), star('ut-camavinga'), star('ut-carvajal')],
  },
  {
    id: 'll-barcelona',
    name: 'FC Barcelona',
    shortName: 'Barcelona',
    code: 'BAR',
    city: 'Barcelona',
    stadium: 'Spotify Camp Nou',
    capacity: 99354,
    primaryColor: '#004d98',
    secondaryColor: '#a50044',
    accentColor: '#edbb00',
    gkColor: '#eab308',
    shortsColor: '#004d98',
    socksColor: '#a50044',
    pattern: 'stripes',
    prestige: 5,
    baseOvr: 86,
    category: 'laliga',
    leagueLabel: 'LALIGA EA SPORTS',
    formation: '4-3-3',
    style: 'possession',
    stars: [star('ut-pedri'), star('ut-yamal'), star('ut-lewandowski'), star('ut-raphinha'), star('ut-gavi'), star('ut-fdejong'), star('ut-szczesny')],
  },
  {
    id: 'll-atletico',
    name: 'Atlético Madrid',
    shortName: 'Atlético',
    code: 'ATM',
    city: 'Madrid',
    stadium: 'Metropolitano',
    capacity: 70460,
    primaryColor: '#cb3524',
    secondaryColor: '#ffffff',
    accentColor: '#272e61',
    gkColor: '#14b8a6',
    shortsColor: '#272e61',
    socksColor: '#cb3524',
    pattern: 'stripes',
    prestige: 4,
    baseOvr: 83,
    category: 'laliga',
    leagueLabel: 'LALIGA EA SPORTS',
    formation: '4-3-3',
    style: 'press',
    stars: [star('ut-griezmann'), star('ut-julian'), star('ut-sorloth')],
  },
  {
    id: 'll-athletic',
    name: 'Athletic Club',
    shortName: 'Athletic',
    code: 'ATH',
    city: 'Bilbao',
    stadium: 'San Mamés',
    capacity: 53289,
    primaryColor: '#ee2523',
    secondaryColor: '#ffffff',
    accentColor: '#111827',
    gkColor: '#22c55e',
    shortsColor: '#111827',
    socksColor: '#ee2523',
    pattern: 'stripes',
    prestige: 4,
    baseOvr: 80,
    category: 'laliga',
    leagueLabel: 'LALIGA EA SPORTS',
    formation: '4-3-3',
    style: 'counter',
    stars: [],
  },

  // Indian Super League (ISL)
  {
    id: 'isl-mumbai',
    name: 'Mumbai City FC',
    shortName: 'Mumbai City',
    code: 'MCFC',
    city: 'Mumbai',
    stadium: 'Mumbai Football Arena',
    capacity: 18000,
    primaryColor: '#00a3e0',
    secondaryColor: '#ffffff',
    accentColor: '#f59e0b',
    gkColor: '#10b981',
    shortsColor: '#0077b6',
    socksColor: '#00a3e0',
    pattern: 'solid',
    prestige: 4,
    baseOvr: 76,
    category: 'isl',
    leagueLabel: 'Indian Super League',
    formation: '4-3-3',
    style: 'possession',
    stars: [star('ut-isl-chhangte'), star('ut-isl-singh'), star('ut-isl-apui'), star('ut-isl-mehtab'), star('ut-isl-lachenpa')],
  },
  {
    id: 'isl-mbsg',
    name: 'Mohun Bagan SG',
    shortName: 'Mohun Bagan',
    code: 'MBSG',
    city: 'Kolkata',
    stadium: 'Salt Lake Stadium',
    capacity: 85000,
    primaryColor: '#7a1628',
    secondaryColor: '#0b5d3b',
    accentColor: '#eab308',
    gkColor: '#38bdf8',
    shortsColor: '#0b5d3b',
    socksColor: '#7a1628',
    pattern: 'halves',
    prestige: 4,
    baseOvr: 76,
    category: 'isl',
    leagueLabel: 'Indian Super League',
    formation: '4-3-3',
    style: 'balanced',
    stars: [star('ut-isl-anwar'), star('ut-isl-sah')],
  },
  {
    id: 'isl-goa',
    name: 'FC Goa',
    shortName: 'FC Goa',
    code: 'FCG',
    city: 'Margao',
    stadium: 'Fatorda Stadium',
    capacity: 19000,
    primaryColor: '#f97316',
    secondaryColor: '#004e98',
    accentColor: '#ffffff',
    gkColor: '#10b981',
    shortsColor: '#004e98',
    socksColor: '#f97316',
    pattern: 'sash',
    prestige: 3,
    baseOvr: 74,
    category: 'isl',
    leagueLabel: 'Indian Super League',
    formation: '4-3-3',
    style: 'possession',
    stars: [star('ut-isl-sandesh'), star('ut-isl-brandon')],
  },
  {
    id: 'isl-bengaluru',
    name: 'Bengaluru FC',
    shortName: 'Bengaluru',
    code: 'BFC',
    city: 'Bengaluru',
    stadium: 'Kanteerava Stadium',
    capacity: 25810,
    primaryColor: '#1d4ed8',
    secondaryColor: '#dc2626',
    accentColor: '#ffffff',
    gkColor: '#eab308',
    shortsColor: '#1d4ed8',
    socksColor: '#dc2626',
    pattern: 'solid',
    prestige: 3,
    baseOvr: 74,
    category: 'isl',
    leagueLabel: 'Indian Super League',
    formation: '4-3-3',
    style: 'counter',
    stars: [star('ut-isl-chhetri'), star('ut-isl-gurpreet')],
  },
];

// ==========================================
// 3. 44 NATIONAL TEAMS (The World's Game!)
// ==========================================

const NATION_DEFS: Array<[string, string, string, string, string, string, number, KitPattern, FootballPlayer[]]> = [
  ['por', 'Portugal', 'POR', '#da291c', '#006600', '#f59e0b', 87, 'solid', [star('ut-ronaldo'), star('ut-bruno'), star('ut-bsilva'), star('ut-leao'), star('ut-dias')]],
  ['esp', 'Spain', 'ESP', '#c60b1e', '#ffc400', '#ffc400', 88, 'solid', [star('ut-yamal'), star('ut-pedri'), star('ut-rodri'), star('ut-carvajal'), star('ut-icon-casillas')]],
  ['bra', 'Brazil', 'BRA', '#ffdf00', '#009c3b', '#002776', 87, 'solid', [star('ut-neymar'), star('ut-vinicius'), star('ut-raphinha'), star('ut-icon-ronaldinho'), star('ut-alisson')]],
  ['eng', 'England', 'ENG', '#f8fafc', '#1e3a8a', '#dc2626', 86, 'solid', [star('ut-kane'), star('ut-bellingham'), star('ut-saka'), star('ut-foden'), star('ut-palmer')]],
  ['fra', 'France', 'FRA', '#002654', '#ffffff', '#ed2939', 88, 'solid', [star('ut-mbappe'), star('ut-dembele'), star('ut-griezmann'), star('ut-kante'), star('ut-saliba')]],
  ['arg', 'Argentina', 'ARG', '#75aadb', '#ffffff', '#f59e0b', 88, 'stripes', [star('ut-messi'), star('ut-lautaro'), star('ut-julian'), star('ut-macallister'), star('ut-emimartinez')]],
  ['ger', 'Germany', 'GER', '#f8fafc', '#111827', '#dd0000', 85, 'solid', [star('ut-musiala'), star('ut-wirtz'), star('ut-kroos'), star('ut-tmuller'), star('ut-neuer')]],
  ['ita', 'Italy', 'ITA', '#0066cc', '#ffffff', '#10b981', 84, 'solid', [star('ut-icon-maldini'), star('ut-icon-pirlo'), star('ut-icon-totti'), star('ut-icon-cannavaro'), star('ut-donnarumma')]],
  ['ned', 'Netherlands', 'NED', '#f97316', '#111827', '#ffffff', 85, 'solid', [star('ut-vandijk'), star('ut-fdejong'), star('ut-icon-cruyff'), star('ut-icon-gullit'), star('ut-icon-robben')]],
  ['bel', 'Belgium', 'BEL', '#dc2626', '#111827', '#f59e0b', 83, 'solid', [star('ut-kdb'), star('ut-lukaku'), star('ut-icon-hazard'), star('ut-icon-kompany'), star('ut-courtois')]],
  ['cro', 'Croatia', 'CRO', '#e11d48', '#ffffff', '#1d4ed8', 82, 'halves', [star('ut-modric'), star('ut-rakitic'), star('ut-mandzukic'), star('ut-gvardiol')]],
  ['uru', 'Uruguay', 'URU', '#38bdf8', '#111827', '#ffffff', 83, 'solid', [star('ut-suarez'), star('ut-valverde'), star('ut-cavani'), star('ut-icon-forlan')]],
  ['col', 'Colombia', 'COL', '#facc15', '#1e3a8a', '#dc2626', 82, 'solid', [star('ut-ldiaz'), star('ut-james'), star('ut-falcao'), star('ut-icon-valderrama')]],
  ['ind', 'India', 'IND', '#0284c7', '#f97316', '#16a34a', 76, 'solid', [star('ut-isl-chhetri'), star('ut-isl-chhangte'), star('ut-isl-thapa'), star('ut-isl-sandesh'), star('ut-isl-gurpreet')]],
  ['jpn', 'Japan', 'JPN', '#1e40af', '#ffffff', '#dc2626', 80, 'solid', [star('ut-kubo'), star('ut-mitoma'), star('ut-kagawa'), star('ut-yoshida')]],
  ['kor', 'South Korea', 'KOR', '#dc2626', '#1e3a8a', '#ffffff', 79, 'solid', [star('ut-son'), star('ut-icon-park'), star('ut-kimminjae')]],
  ['mar', 'Morocco', 'MAR', '#b91c1c', '#15803d', '#ffffff', 81, 'solid', [star('ut-hakimi')]],
  ['sen', 'Senegal', 'SEN', '#f8fafc', '#16a34a', '#eab308', 80, 'solid', [star('ut-mane'), star('ut-koulibaly'), star('ut-emendy')]],
  ['nga', 'Nigeria', 'NGA', '#16a34a', '#ffffff', '#0f172a', 79, 'hoops', [star('ut-osimhen'), star('ut-icon-okocha'), star('ut-icon-kanu'), star('ut-icon-mikel')]],
  ['usa', 'United States', 'USA', '#f8fafc', '#1d4ed8', '#dc2626', 79, 'sash', [star('ut-pulisic'), star('ut-icon-donovan'), star('ut-icon-dempsey')]],
  ['mex', 'Mexico', 'MEX', '#15803d', '#dc2626', '#ffffff', 79, 'solid', [star('ut-icon-hsanchez'), star('ut-chicharito'), star('ut-ochoa')]],
  ['nor', 'Norway', 'NOR', '#dc2626', '#1e3a8a', '#ffffff', 80, 'solid', [star('ut-haaland'), star('ut-odegaard'), star('ut-sorloth')]],
  ['swe', 'Sweden', 'SWE', '#facc15', '#1d4ed8', '#1d4ed8', 79, 'solid', [star('ut-icon-zlatan'), star('ut-isak'), star('ut-icon-larsson')]],
  ['sui', 'Switzerland', 'SUI', '#dc2626', '#ffffff', '#ffffff', 80, 'solid', []],
  ['den', 'Denmark', 'DEN', '#dc2626', '#ffffff', '#ffffff', 79, 'solid', []],
  ['aut', 'Austria', 'AUT', '#e11d48', '#ffffff', '#ffffff', 79, 'solid', []],
  ['pol', 'Poland', 'POL', '#f8fafc', '#dc2626', '#dc2626', 78, 'halves', [star('ut-lewandowski'), star('ut-szczesny')]],
  ['srb', 'Serbia', 'SRB', '#b91c1c', '#1e3a8a', '#f59e0b', 79, 'solid', []],
  ['tur', 'Turkey', 'TUR', '#dc2626', '#ffffff', '#ffffff', 79, 'solid', []],
  ['egy', 'Egypt', 'EGY', '#dc2626', '#111827', '#ffffff', 78, 'solid', [star('ut-salah'), star('ut-marmoush')]],
  ['cmr', 'Cameroon', 'CMR', '#16a34a', '#dc2626', '#facc15', 77, 'solid', [star('ut-icon-etoo'), star('ut-icon-milla'), star('ut-onana')]],
  ['gha', 'Ghana', 'GHA', '#f8fafc', '#111827', '#facc15', 76, 'solid', []],
  ['civ', 'Ivory Coast', 'CIV', '#f97316', '#16a34a', '#ffffff', 79, 'solid', [star('ut-icon-drogba'), star('ut-icon-ytoure'), star('ut-icon-ktoure')]],
  ['aus', 'Australia', 'AUS', '#facc15', '#15803d', '#15803d', 77, 'solid', [star('ut-icon-cahill'), star('ut-icon-kewell'), star('ut-mryan')]],
  ['irn', 'Iran', 'IRN', '#f8fafc', '#16a34a', '#dc2626', 77, 'solid', []],
  ['ksa', 'Saudi Arabia', 'KSA', '#15803d', '#ffffff', '#ffffff', 75, 'solid', []],
  ['chi', 'Chile', 'CHI', '#dc2626', '#1e3a8a', '#ffffff', 78, 'solid', []],
  ['ecu', 'Ecuador', 'ECU', '#facc15', '#1e3a8a', '#dc2626', 78, 'solid', []],
  ['per', 'Peru', 'PER', '#f8fafc', '#dc2626', '#dc2626', 76, 'sash', []],
  ['can', 'Canada', 'CAN', '#dc2626', '#ffffff', '#111827', 77, 'solid', [star('ut-davies'), star('ut-jdavid')]],
  ['sco', 'Scotland', 'SCO', '#1e3a8a', '#ffffff', '#f59e0b', 77, 'solid', []],
  ['wal', 'Wales', 'WAL', '#dc2626', '#16a34a', '#ffffff', 76, 'solid', []],
  ['ukr', 'Ukraine', 'UKR', '#facc15', '#0284c7', '#0284c7', 78, 'solid', []],
  ['cze', 'Czechia', 'CZE', '#dc2626', '#1d4ed8', '#ffffff', 77, 'solid', []],
];

export const WORLD_CLUBS: WorldClub[] = CLUB_SPECS.map(toWorldClub);

export const NATIONAL_TEAMS: WorldClub[] = NATION_DEFS.map(([id, name, code, primary, secondary, accent, ovr, pattern, stars]) =>
  toWorldClub({
    id: `nat-${id}`,
    name,
    shortName: name,
    code,
    city: name,
    stadium: 'World Finals Arena',
    capacity: 82000,
    primaryColor: primary,
    secondaryColor: secondary,
    accentColor: accent,
    gkColor: '#10b981',
    shortsColor: secondary === '#f8fafc' ? '#111827' : secondary,
    socksColor: primary,
    pattern,
    prestige: ovr >= 85 ? 5 : ovr >= 80 ? 4 : 3,
    baseOvr: ovr,
    category: 'national',
    leagueLabel: 'National Teams',
    formation: '4-3-3',
    style: 'balanced',
    stars,
    flag: code,
  }),
);

export const ALL_WORLD_TEAMS: WorldClub[] = [...WORLD_CLUBS, ...NATIONAL_TEAMS];

export function getBoostedPlayer(card: UTCard): FootballPlayer {
  const boost = Math.max(0, card.level - 1);
  const bump = (v: number) => Math.min(99, v + boost);
  const attrs: FootballPlayer['attrs'] = {
    pace: bump(card.player.attrs.pace),
    shooting: bump(card.player.attrs.shooting),
    passing: bump(card.player.attrs.passing),
    dribbling: bump(card.player.attrs.dribbling),
    defending: bump(card.player.attrs.defending),
    physical: bump(card.player.attrs.physical),
    gk: card.player.attrs.gk !== undefined ? bump(card.player.attrs.gk) : undefined,
  };
  return {
    ...card.player,
    attrs,
    overall: computeOverall(card.player.position, attrs),
  };
}

export function buildUltimateTeamClub(cards: UTCard[], lineUpIds: string[], teamName = 'Ultimate XI'): WorldClub {
  const selected: FootballPlayer[] = [];
  for (const cid of lineUpIds) {
    const found = cards.find((c) => c.id === cid);
    if (found) selected.push(getBoostedPlayer(found));
  }
  const { roster, startingIds } = buildNamedRoster('ut-custom', 80, selected, 'World');
  return {
    id: 'ultimate-xi',
    name: teamName,
    shortName: teamName.slice(0, 12),
    code: 'FUT',
    city: 'Global',
    stadium: 'Ultimate Arena',
    capacity: 90000,
    primaryColor: '#111827',
    secondaryColor: '#f59e0b',
    accentColor: '#fbbf24',
    gkColor: '#10b981',
    shortsColor: '#090d12',
    socksColor: '#f59e0b',
    pattern: 'sash',
    prestige: 5,
    budget: 250,
    objective: 'Dominate Division Rivals',
    formation: '4-3-3',
    style: 'possession',
    roster,
    startingIds,
    category: 'ultimate',
    leagueLabel: 'Ultimate Team',
  };
}
