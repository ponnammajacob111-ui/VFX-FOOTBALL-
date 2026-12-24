import type {
  Club,
  Fixture,
  FootballPlayer,
  FormationId,
  KitPattern,
  PlayStyleId,
  Position,
  StandingRow,
  WeatherMode,
} from './types';

export const FORMATION_SLOTS: Record<FormationId, Array<{ pos: Position; x: number; z: number }>> = {
  '2-2-2': [
    { pos: 'GK', x: 0, z: 0.94 },
    { pos: 'DEF', x: -0.34, z: 0.62 },
    { pos: 'DEF', x: 0.34, z: 0.62 },
    { pos: 'MID', x: -0.38, z: 0.3 },
    { pos: 'MID', x: 0.38, z: 0.3 },
    { pos: 'FWD', x: -0.26, z: 0.08 },
    { pos: 'FWD', x: 0.26, z: 0.08 },
  ],
  '2-3-1': [
    { pos: 'GK', x: 0, z: 0.94 },
    { pos: 'DEF', x: -0.32, z: 0.64 },
    { pos: 'DEF', x: 0.32, z: 0.64 },
    { pos: 'MID', x: -0.48, z: 0.34 },
    { pos: 'MID', x: 0, z: 0.36 },
    { pos: 'MID', x: 0.48, z: 0.34 },
    { pos: 'FWD', x: 0, z: 0.08 },
  ],
  '3-2-1': [
    { pos: 'GK', x: 0, z: 0.94 },
    { pos: 'DEF', x: -0.46, z: 0.62 },
    { pos: 'DEF', x: 0, z: 0.68 },
    { pos: 'DEF', x: 0.46, z: 0.62 },
    { pos: 'MID', x: -0.28, z: 0.34 },
    { pos: 'MID', x: 0.28, z: 0.34 },
    { pos: 'FWD', x: 0, z: 0.08 },
  ],
  '1-3-2': [
    { pos: 'GK', x: 0, z: 0.94 },
    { pos: 'DEF', x: 0, z: 0.66 },
    { pos: 'MID', x: -0.46, z: 0.38 },
    { pos: 'MID', x: 0, z: 0.4 },
    { pos: 'MID', x: 0.46, z: 0.38 },
    { pos: 'FWD', x: -0.25, z: 0.09 },
    { pos: 'FWD', x: 0.25, z: 0.09 },
  ],
  '4-3-3': [
    { pos: 'GK', x: 0, z: 0.94 },
    { pos: 'DEF', x: -0.72, z: 0.66 }, // LB
    { pos: 'DEF', x: -0.24, z: 0.72 }, // LCB
    { pos: 'DEF', x: 0.24, z: 0.72 },  // RCB
    { pos: 'DEF', x: 0.72, z: 0.66 },  // RB
    { pos: 'MID', x: -0.44, z: 0.36 }, // LCM
    { pos: 'MID', x: 0, z: 0.46 },     // CDM
    { pos: 'MID', x: 0.44, z: 0.36 },  // RCM
    { pos: 'FWD', x: -0.68, z: 0.1 },  // LW
    { pos: 'FWD', x: 0, z: 0.06 },     // ST
    { pos: 'FWD', x: 0.68, z: 0.1 },   // RW
  ],
};

const FIRST_NAMES = [
  'Mateo', 'Lucas', 'Julian', 'Kai', 'Soren', 'Rafael', 'Noah', 'Marcus',
  'Luka', 'Enzo', 'Tomas', 'Callum', 'Dario', 'Milo', 'Viktor', 'Nico',
  'Adrian', 'Leo', 'Samir', 'Gabriel', 'Daniel', 'Oscar', 'Hugo', 'Felix',
  'Bruno', 'Liam', 'Ivan', 'Henrik', 'Diego', 'Yusuf', 'Rami', 'Tariq',
  'Arjun', 'Kenji', 'Thiago', 'Sébastien', 'Marco', 'Caleb', 'Jonah', 'Stefan',
];

const LAST_NAMES = [
  'Valdez', 'Kovac', 'Lindholm', 'Sterling', 'Mendes', 'Bauer', 'Santoro', 'Okafor',
  'Moreau', 'Richter', 'Vargas', 'Ashford', 'Petrov', 'Navarro', 'Keller', 'Sato',
  'Delgado', 'Haldor', 'Bianchi', 'Ferreira', 'Almeida', 'Novak', 'Bennett', 'Solis',
  'Haddad', 'Zimmer', 'Marchetti', 'Silva', 'Costa', 'Berg', 'Kowalski', 'Vidal',
  'Osei', 'Carvalho', 'Fischer', 'Reyes', 'Amato', 'Hansen', 'Borges', 'Jovic',
];

const NATIONALITIES = [
  'Spain', 'England', 'Brazil', 'Germany', 'France', 'Portugal', 'Italy', 'Netherlands',
  'Argentina', 'Croatia', 'Sweden', 'Japan', 'Nigeria', 'Morocco', 'Belgium', 'Norway',
];

const SKIN_TONES = ['#f2cbb0', '#e5b895', '#d49d75', '#b97f57', '#8f5a38', '#683f26'];
const HAIR_COLORS = ['#181310', '#2b1f16', '#4a3320', '#705032', '#9c7848', '#332e2c'];
const HAIR_STYLES: FootballPlayer['hairStyle'][] = ['short', 'fade', 'curly', 'afro', 'headband'];

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function makeRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function clampAttr(v: number): number {
  return Math.max(45, Math.min(96, Math.round(v)));
}

export function computeOverall(pos: Position, a: FootballPlayer['attrs']): number {
  if (pos === 'GK') {
    return Math.round((a.gk ?? 72) * 0.72 + a.physical * 0.14 + a.passing * 0.14);
  }
  if (pos === 'DEF') {
    return Math.round(a.defending * 0.4 + a.physical * 0.22 + a.pace * 0.16 + a.passing * 0.14 + a.dribbling * 0.08);
  }
  if (pos === 'MID') {
    return Math.round(a.passing * 0.3 + a.dribbling * 0.24 + a.pace * 0.14 + a.defending * 0.14 + a.shooting * 0.1 + a.physical * 0.08);
  }
  return Math.round(a.shooting * 0.34 + a.pace * 0.24 + a.dribbling * 0.24 + a.passing * 0.1 + a.physical * 0.08);
}

export function generatePlayer(
  id: string,
  pos: Position,
  baseOvr: number,
  number: number,
  seedKey: string,
  isYouth = false,
): FootballPlayer {
  const rng = makeRng(hashSeed(seedKey + id));
  const first = FIRST_NAMES[Math.floor(rng() * FIRST_NAMES.length)];
  const last = LAST_NAMES[Math.floor(rng() * LAST_NAMES.length)];
  const spread = () => (rng() - 0.5) * 14;
  const age = isYouth ? 17 + Math.floor(rng() * 3) : 19 + Math.floor(rng() * 14);

  const attrs: FootballPlayer['attrs'] = {
    pace: clampAttr(baseOvr + (pos === 'FWD' ? 6 : pos === 'GK' ? -18 : 2) + spread()),
    shooting: clampAttr(baseOvr + (pos === 'FWD' ? 8 : pos === 'MID' ? 0 : pos === 'DEF' ? -14 : -26) + spread()),
    passing: clampAttr(baseOvr + (pos === 'MID' ? 7 : pos === 'DEF' ? -2 : pos === 'GK' ? -8 : 0) + spread()),
    dribbling: clampAttr(baseOvr + (pos === 'FWD' || pos === 'MID' ? 5 : pos === 'GK' ? -20 : -6) + spread()),
    defending: clampAttr(baseOvr + (pos === 'DEF' ? 9 : pos === 'MID' ? -2 : pos === 'FWD' ? -20 : -28) + spread()),
    physical: clampAttr(baseOvr + (pos === 'DEF' || pos === 'GK' ? 4 : -1) + spread()),
    gk: pos === 'GK' ? clampAttr(baseOvr + 3 + (rng() - 0.5) * 8) : undefined,
  };

  const overall = computeOverall(pos, attrs);
  const potential = Math.min(95, overall + (age < 22 ? 6 + Math.floor(rng() * 10) : age < 26 ? 2 + Math.floor(rng() * 5) : 0));
  const value = Math.max(
    1.2,
    Math.round((Math.pow(Math.max(0.5, (overall - 54) / 20), 2.55) * 14 + (potential - overall) * 0.65) * 10) / 10,
  );
  const wage = Math.max(8, Math.round(value * 2.4 + (overall - 60) * 1.4));

  return {
    id,
    name: `${first} ${last}`,
    shortName: last.toUpperCase(),
    number,
    position: pos,
    age,
    nationality: NATIONALITIES[Math.floor(rng() * NATIONALITIES.length)],
    overall,
    potential,
    fitness: 96,
    morale: 76 + Math.floor(rng() * 16),
    value,
    wage,
    goals: 0,
    assists: 0,
    appearances: 0,
    yellowCards: 0,
    redCards: 0,
    skinTone: SKIN_TONES[Math.floor(rng() * SKIN_TONES.length)],
    hairColor: HAIR_COLORS[Math.floor(rng() * HAIR_COLORS.length)],
    hairStyle: HAIR_STYLES[Math.floor(rng() * HAIR_STYLES.length)],
    attrs,
    isYouth,
  };
}

interface ClubBlueprint {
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
  budget: number;
  objective: string;
  formation: FormationId;
  style: PlayStyleId;
}

const CLUB_BLUEPRINTS: ClubBlueprint[] = [
  {
    id: 'albion-city',
    name: 'Albion City FC',
    shortName: 'Albion City',
    code: 'ALB',
    city: 'Manchester',
    stadium: 'Crown Park Arena',
    capacity: 64500,
    primaryColor: '#1e6fb8',
    secondaryColor: '#e8f1fb',
    accentColor: '#38bdf8',
    gkColor: '#eab308',
    shortsColor: '#f3f6fa',
    socksColor: '#1e6fb8',
    pattern: 'solid',
    prestige: 5,
    baseOvr: 84,
    budget: 95,
    objective: 'Win the league title',
    formation: '2-3-1',
    style: 'possession',
  },
  {
    id: 'real-valencia',
    name: 'Real Solis',
    shortName: 'Real Solis',
    code: 'RSL',
    city: 'Madrid',
    stadium: 'Estadio Nuevo Sol',
    capacity: 78200,
    primaryColor: '#f4f6f8',
    secondaryColor: '#1c2430',
    accentColor: '#d4af37',
    gkColor: '#10b981',
    shortsColor: '#f4f6f8',
    socksColor: '#d4af37',
    pattern: 'sash',
    prestige: 5,
    baseOvr: 85,
    budget: 110,
    objective: 'Win the league title',
    formation: '2-2-2',
    style: 'counter',
  },
  {
    id: 'fc-nordstern',
    name: 'FC Nordstern',
    shortName: 'Nordstern',
    code: 'NSN',
    city: 'Munich',
    stadium: 'Allianz Dome',
    capacity: 71000,
    primaryColor: '#b91c28',
    secondaryColor: '#f5f7f8',
    accentColor: '#0e141c',
    gkColor: '#22c55e',
    shortsColor: '#b91c28',
    socksColor: '#b91c28',
    pattern: 'stripes',
    prestige: 5,
    baseOvr: 83,
    budget: 88,
    objective: 'Finish in top 2',
    formation: '2-2-2',
    style: 'press',
  },
  {
    id: 'as-lumiere',
    name: 'AS Lumière',
    shortName: 'Lumière',
    code: 'LUM',
    city: 'Paris',
    stadium: 'Parc des Lumières',
    capacity: 52400,
    primaryColor: '#111d3a',
    secondaryColor: '#dc2626',
    accentColor: '#f8fafc',
    gkColor: '#f97316',
    shortsColor: '#111d3a',
    socksColor: '#111d3a',
    pattern: 'halves',
    prestige: 4,
    baseOvr: 81,
    budget: 76,
    objective: 'Finish in top 3',
    formation: '1-3-2',
    style: 'possession',
  },
  {
    id: 'inter-lombardia',
    name: 'Inter Lombardia',
    shortName: 'Lombardia',
    code: 'LMB',
    city: 'Milan',
    stadium: 'Stadio Scala',
    capacity: 68800,
    primaryColor: '#0f2d6b',
    secondaryColor: '#0d1117',
    accentColor: '#94a3b8',
    gkColor: '#a855f7',
    shortsColor: '#0d1117',
    socksColor: '#0f2d6b',
    pattern: 'stripes',
    prestige: 4,
    baseOvr: 80,
    budget: 62,
    objective: 'Finish in top 4',
    formation: '3-2-1',
    style: 'balanced',
  },
  {
    id: 'athletic-porto',
    name: 'Atlético Ribera',
    shortName: 'Ribera',
    code: 'RIB',
    city: 'Porto',
    stadium: 'Arena do Rio',
    capacity: 48600,
    primaryColor: '#0f766e',
    secondaryColor: '#f0fdfa',
    accentColor: '#fbbf24',
    gkColor: '#f43f5e',
    shortsColor: '#111827',
    socksColor: '#0f766e',
    pattern: 'hoops',
    prestige: 4,
    baseOvr: 78,
    budget: 48,
    objective: 'Finish in top 4',
    formation: '2-3-1',
    style: 'press',
  },
  {
    id: 'riverside-united',
    name: 'Riverside United',
    shortName: 'Riverside',
    code: 'RIV',
    city: 'London',
    stadium: 'Thames Gateway',
    capacity: 46200,
    primaryColor: '#dc2626',
    secondaryColor: '#ffffff',
    accentColor: '#111827',
    gkColor: '#06b6d4',
    shortsColor: '#ffffff',
    socksColor: '#dc2626',
    pattern: 'solid',
    prestige: 4,
    baseOvr: 77,
    budget: 44,
    objective: 'Finish in top 5',
    formation: '2-2-2',
    style: 'balanced',
  },
  {
    id: 'borussia-rhein',
    name: 'SC Rhein',
    shortName: 'SC Rhein',
    code: 'RHN',
    city: 'Dortmund',
    stadium: 'Rheinwerk Stadion',
    capacity: 58000,
    primaryColor: '#eab308',
    secondaryColor: '#111318',
    accentColor: '#f8fafc',
    gkColor: '#3b82f6',
    shortsColor: '#111318',
    socksColor: '#eab308',
    pattern: 'sash',
    prestige: 3,
    baseOvr: 76,
    budget: 38,
    objective: 'Finish in top 6',
    formation: '2-2-2',
    style: 'press',
  },
  {
    id: 'celtic-harbor',
    name: 'Harbor Athletic',
    shortName: 'Harbor',
    code: 'HRB',
    city: 'Glasgow',
    stadium: 'Clyde Park',
    capacity: 42000,
    primaryColor: '#059669',
    secondaryColor: '#f8fafc',
    accentColor: '#064e3b',
    gkColor: '#f59e0b',
    shortsColor: '#f8fafc',
    socksColor: '#059669',
    pattern: 'hoops',
    prestige: 3,
    baseOvr: 74,
    budget: 30,
    objective: 'Finish mid-table',
    formation: '3-2-1',
    style: 'counter',
  },
  {
    id: 'ajax-amstel',
    name: 'Amstel SC',
    shortName: 'Amstel SC',
    code: 'AMS',
    city: 'Amsterdam',
    stadium: 'Johan Ring',
    capacity: 44000,
    primaryColor: '#f8fafc',
    secondaryColor: '#c81e2c',
    accentColor: '#1e293b',
    gkColor: '#22d3ee',
    shortsColor: '#f8fafc',
    socksColor: '#f8fafc',
    pattern: 'halves',
    prestige: 3,
    baseOvr: 75,
    budget: 35,
    objective: 'Finish mid-table',
    formation: '1-3-2',
    style: 'possession',
  },
  {
    id: 'valk-goteborg',
    name: 'Valkyrie IF',
    shortName: 'Valkyrie',
    code: 'VLK',
    city: 'Gothenburg',
    stadium: 'Fjord Bowl',
    capacity: 31500,
    primaryColor: '#1d4ed8',
    secondaryColor: '#111827',
    accentColor: '#facc15',
    gkColor: '#f43f5e',
    shortsColor: '#111827',
    socksColor: '#1d4ed8',
    pattern: 'stripes',
    prestige: 2,
    baseOvr: 72,
    budget: 24,
    objective: 'Avoid relegation',
    formation: '3-2-1',
    style: 'counter',
  },
  {
    id: 'metro-aurora',
    name: 'Metro Aurora',
    shortName: 'Aurora',
    code: 'AUR',
    city: 'Lisbon',
    stadium: 'Aurora Terrace',
    capacity: 29800,
    primaryColor: '#7c2d12',
    secondaryColor: '#fed7aa',
    accentColor: '#f59e0b',
    gkColor: '#10b981',
    shortsColor: '#1c1917',
    socksColor: '#7c2d12',
    pattern: 'solid',
    prestige: 2,
    baseOvr: 70,
    budget: 22,
    objective: 'Avoid relegation',
    formation: '2-3-1',
    style: 'balanced',
  },
];

export function createLeagueClubs(): Club[] {
  const rosterShape: Array<{ pos: Position; num: number; delta: number }> = [
    { pos: 'GK', num: 1, delta: 0 },
    { pos: 'DEF', num: 4, delta: 1 },
    { pos: 'DEF', num: 5, delta: 0 },
    { pos: 'MID', num: 8, delta: 2 },
    { pos: 'MID', num: 6, delta: 0 },
    { pos: 'FWD', num: 9, delta: 3 },
    { pos: 'FWD', num: 10, delta: 2 },
    // Subs & squad depth (9 players = 16 total)
    { pos: 'GK', num: 13, delta: -6 },
    { pos: 'DEF', num: 2, delta: -2 },
    { pos: 'DEF', num: 3, delta: -4 },
    { pos: 'MID', num: 14, delta: -1 },
    { pos: 'MID', num: 16, delta: -3 },
    { pos: 'MID', num: 18, delta: -5 },
    { pos: 'FWD', num: 11, delta: -1 },
    { pos: 'FWD', num: 7, delta: -3 },
    { pos: 'FWD', num: 19, delta: -6 },
  ];

  return CLUB_BLUEPRINTS.map((bp) => {
    const roster = rosterShape.map((slot, idx) =>
      generatePlayer(`${bp.id}-p${idx + 1}`, slot.pos, bp.baseOvr + slot.delta, slot.num, `${bp.id}-${idx}`),
    );
    const startingIds = roster.slice(0, 7).map((p) => p.id);
    return {
      id: bp.id,
      name: bp.name,
      shortName: bp.shortName,
      code: bp.code,
      city: bp.city,
      stadium: bp.stadium,
      capacity: bp.capacity,
      primaryColor: bp.primaryColor,
      secondaryColor: bp.secondaryColor,
      accentColor: bp.accentColor,
      gkColor: bp.gkColor,
      shortsColor: bp.shortsColor,
      socksColor: bp.socksColor,
      pattern: bp.pattern,
      prestige: bp.prestige,
      budget: bp.budget,
      objective: bp.objective,
      formation: bp.formation,
      style: bp.style,
      roster,
      startingIds,
    };
  });
}

export function generateFixtures(clubIds: string[], season: number): Fixture[] {
  const n = clubIds.length; // 12 (even)
  const list = [...clubIds];
  const fixtures: Fixture[] = [];
  const weathers: WeatherMode[] = ['night', 'night', 'golden', 'rain'];

  // First half (11 rounds)
  for (let r = 0; r < n - 1; r++) {
    for (let i = 0; i < n / 2; i++) {
      const a = list[i];
      const b = list[n - 1 - i];
      const swap = (r + i) % 2 === 1;
      fixtures.push({
        id: `s${season}-r${r + 1}-m${i + 1}`,
        round: r + 1,
        homeId: swap ? b : a,
        awayId: swap ? a : b,
        played: false,
        homeGoals: 0,
        awayGoals: 0,
        weather: weathers[(r * 3 + i + season) % weathers.length],
      });
    }
    // Rotate keeping index 0 fixed
    const last = list.pop()!;
    list.splice(1, 0, last);
  }

  // Second half reverse fixtures (rounds 12..22)
  const firstHalf = [...fixtures];
  for (const f of firstHalf) {
    fixtures.push({
      id: `s${season}-r${f.round + n - 1}-${f.awayId}-${f.homeId}`,
      round: f.round + n - 1,
      homeId: f.awayId,
      awayId: f.homeId,
      played: false,
      homeGoals: 0,
      awayGoals: 0,
      weather: weathers[(f.round + season + 1) % weathers.length],
    });
  }

  return fixtures;
}

export function createInitialStandings(clubs: Club[]): StandingRow[] {
  return clubs.map((c) => ({
    clubId: c.id,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    gf: 0,
    ga: 0,
    pts: 0,
    form: [],
  }));
}

export function generateYouthPool(seed: string): FootballPlayer[] {
  const positions: Position[] = ['FWD', 'MID', 'MID', 'DEF', 'GK', 'FWD'];
  return positions.map((pos, i) =>
    generatePlayer(`youth-${seed}-${i}`, pos, 64 + (i % 4) * 2, 24 + i, `youth-${seed}-${i}`, true),
  );
}

export function getClubRating(club: Club): number {
  const starters = club.startingIds
    .map((id) => club.roster.find((p) => p.id === id))
    .filter((p): p is FootballPlayer => Boolean(p));
  if (starters.length === 0) return 70;
  return Math.round(starters.reduce((sum, p) => sum + p.overall, 0) / starters.length);
}

export function sortStandings(standings: StandingRow[], clubs: Club[]): StandingRow[] {
  const nameMap = new Map(clubs.map((c) => [c.id, c.name]));
  return [...standings].sort((a, b) => {
    if (b.pts !== a.pts) return b.pts - a.pts;
    const gdA = a.gf - a.ga;
    const gdB = b.gf - b.ga;
    if (gdB !== gdA) return gdB - gdA;
    if (b.gf !== a.gf) return b.gf - a.gf;
    return (nameMap.get(a.clubId) ?? '').localeCompare(nameMap.get(b.clubId) ?? '');
  });
}
