import {
  computeOverall,
  createInitialStandings,
  createLeagueClubs,
  generateFixtures,
  generateYouthPool,
  getClubRating,
  sortStandings,
} from '../game/data';
import type {
  CareerState,
  Club,
  DifficultyLevel,
  Fixture,
  FootballPlayer,
  FormationId,
  MatchStats,
  NewsItem,
  PlayStyleId,
} from '../game/types';

const STORAGE_KEY = 'vfx_football_career_v1';

export function loadCareer(): CareerState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CareerState;
    if (!parsed || !parsed.clubs || !parsed.standings || !parsed.fixtures) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveCareer(state: CareerState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function clearCareer() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function createNewCareer(
  managerName: string,
  clubId: string,
  difficulty: DifficultyLevel,
  matchLengthMins = 6,
): CareerState {
  const clubs = createLeagueClubs();
  const club = clubs.find((c) => c.id === clubId) ?? clubs[0];
  const fixtures = generateFixtures(clubs.map((c) => c.id), 1);
  const standings = createInitialStandings(clubs);

  const state: CareerState = {
    version: 1,
    managerName: managerName.trim() || 'Alex Mercer',
    clubId: club.id,
    season: 1,
    currentRound: 1,
    totalRounds: 22,
    boardConfidence: 76,
    fanMorale: 74,
    trainingPoints: 3,
    difficulty,
    matchLengthMins,
    clubs,
    standings,
    fixtures,
    youthPool: generateYouthPool('s1'),
    trophies: [],
    seasonFinished: false,
    news: [
      {
        id: 'welcome-1',
        round: 1,
        category: 'Board',
        headline: `${managerName.trim() || 'Alex Mercer'} takes charge at ${club.name}`,
        body: `The board has set a clear target for Season 1: ${club.objective}. Transfer budget stands at €${club.budget.toFixed(1)}M.`,
      },
      {
        id: 'welcome-2',
        round: 1,
        category: 'Milestone',
        headline: 'Premier Crown League kickoff approaches',
        body: `All 12 clubs are prepared for a 22-round campaign culminating at ${club.stadium}.`,
      },
    ],
  };

  saveCareer(state);
  return state;
}

export function getUserClub(state: CareerState): Club {
  return state.clubs.find((c) => c.id === state.clubId) ?? state.clubs[0];
}

export function getNextFixture(state: CareerState): Fixture | null {
  return (
    state.fixtures.find(
      (f) => !f.played && (f.homeId === state.clubId || f.awayId === state.clubId),
    ) ?? null
  );
}

function recordResultInStandings(
  state: CareerState,
  homeId: string,
  awayId: string,
  homeGoals: number,
  awayGoals: number,
) {
  const h = state.standings.find((s) => s.clubId === homeId);
  const a = state.standings.find((s) => s.clubId === awayId);
  if (!h || !a) return;

  h.played++;
  a.played++;
  h.gf += homeGoals;
  h.ga += awayGoals;
  a.gf += awayGoals;
  a.ga += homeGoals;

  if (homeGoals > awayGoals) {
    h.won++;
    h.pts += 3;
    h.form = [...h.form.slice(-4), 'W'];
    a.lost++;
    a.form = [...a.form.slice(-4), 'L'];
  } else if (awayGoals > homeGoals) {
    a.won++;
    a.pts += 3;
    a.form = [...a.form.slice(-4), 'W'];
    h.lost++;
    h.form = [...h.form.slice(-4), 'L'];
  } else {
    h.drawn++;
    a.drawn++;
    h.pts += 1;
    a.pts += 1;
    h.form = [...h.form.slice(-4), 'D'];
    a.form = [...a.form.slice(-4), 'D'];
  }
}

function simulateSingleMatchScore(home: Club, away: Club): { hg: number; ag: number } {
  const hr = getClubRating(home) + 2.4; // home advantage
  const ar = getClubRating(away);
  const diff = (hr - ar) * 0.08;
  const lambdaH = Math.max(0.45, 1.55 + diff);
  const lambdaA = Math.max(0.35, 1.25 - diff);

  const sampleGoals = (lam: number) => {
    let g = 0;
    for (let i = 0; i < 6; i++) {
      if (Math.random() < lam / 6) g++;
    }
    return g;
  };
  return { hg: sampleGoals(lambdaH), ag: sampleGoals(lambdaA) };
}

function addNews(state: CareerState, item: Omit<NewsItem, 'id' | 'round'>) {
  state.news.unshift({
    ...item,
    id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    round: state.currentRound,
  });
  state.news = state.news.slice(0, 14);
}

export function applyRoundResults(
  prevState: CareerState,
  fixtureId: string,
  playedStats?: MatchStats,
): CareerState {
  const state: CareerState = structuredClone(prevState);
  const userFixture = state.fixtures.find((f) => f.id === fixtureId);
  if (!userFixture || userFixture.played) return state;

  const round = userFixture.round;
  const homeClub = state.clubs.find((c) => c.id === userFixture.homeId)!;
  const awayClub = state.clubs.find((c) => c.id === userFixture.awayId)!;

  // Apply user's match result (played or quick-simulated)
  let hg = 0;
  let ag = 0;
  if (playedStats) {
    hg = playedStats.homeScore;
    ag = playedStats.awayScore;
    userFixture.scorers = playedStats.scorers.map((sc) => ({
      clubId: sc.side === 'home' ? homeClub.id : awayClub.id,
      playerId: sc.playerId,
      playerName: sc.playerName,
      minute: sc.minute,
    }));

    // Update individual player stats & stamina recovery
    const applyClubStats = (club: Club) => {
      club.roster.forEach((p) => {
        if (club.startingIds.includes(p.id)) {
          p.appearances += 1;
          const endStam = playedStats.playerStaminaEnd[p.id];
          p.fitness = Math.max(58, Math.min(100, (endStam ?? p.fitness - 16) + 14));
        } else {
          p.fitness = Math.min(100, p.fitness + 12);
        }
      });
    };
    applyClubStats(homeClub);
    applyClubStats(awayClub);

    for (const sc of playedStats.scorers) {
      const club = sc.side === 'home' ? homeClub : awayClub;
      const p = club.roster.find((pl) => pl.id === sc.playerId);
      if (p) p.goals += 1;
    }
  } else {
    const sim = simulateSingleMatchScore(homeClub, awayClub);
    hg = sim.hg;
    ag = sim.ag;
    // Attribute random scorers
    const pickScorers = (club: Club, count: number) => {
      const outfield = club.roster.filter((p) => club.startingIds.includes(p.id) && p.position !== 'GK');
      const arr: NonNullable<Fixture['scorers']> = [];
      for (let i = 0; i < count; i++) {
        const p = outfield[Math.floor(Math.random() * outfield.length)] ?? club.roster[0];
        p.goals += 1;
        arr.push({ clubId: club.id, playerId: p.id, playerName: p.name, minute: 8 + Math.floor(Math.random() * 80) });
      }
      return arr;
    };
    userFixture.scorers = [...pickScorers(homeClub, hg), ...pickScorers(awayClub, ag)];
    [homeClub, awayClub].forEach((c) => {
      c.roster.forEach((p) => {
        if (c.startingIds.includes(p.id)) {
          p.appearances += 1;
          p.fitness = Math.max(66, p.fitness - 9 + 10);
        } else {
          p.fitness = Math.min(100, p.fitness + 12);
        }
      });
    });
  }

  userFixture.played = true;
  userFixture.homeGoals = hg;
  userFixture.awayGoals = ag;
  state.lastPlayedFixtureId = userFixture.id;
  recordResultInStandings(state, homeClub.id, awayClub.id, hg, ag);

  // Update board confidence, fan morale, matchday revenue
  const userIsHome = homeClub.id === state.clubId;
  const userGoals = userIsHome ? hg : ag;
  const oppGoals = userIsHome ? ag : hg;
  const userClub = userIsHome ? homeClub : awayClub;
  const oppClub = userIsHome ? awayClub : homeClub;

  if (userGoals > oppGoals) {
    state.boardConfidence = Math.min(100, state.boardConfidence + 4);
    state.fanMorale = Math.min(100, state.fanMorale + 6);
    userClub.budget = Math.round((userClub.budget + 1.8) * 10) / 10;
    addNews(state, {
      category: 'Result',
      headline: `${userClub.shortName} defeat ${oppClub.shortName} ${userGoals}–${oppGoals}`,
      body: `Three huge points secured in Round ${round}. Matchday prize revenue of €1.8M added to the club budget.`,
    });
  } else if (userGoals === oppGoals) {
    state.boardConfidence = Math.max(20, state.boardConfidence + 1);
    state.fanMorale = Math.max(20, state.fanMorale + 1);
    userClub.budget = Math.round((userClub.budget + 0.9) * 10) / 10;
    addNews(state, {
      category: 'Result',
      headline: `Points shared: ${userClub.shortName} ${userGoals}–${oppGoals} ${oppClub.shortName}`,
      body: `A tight contest in Round ${round} keeps the table closely packed.`,
    });
  } else {
    state.boardConfidence = Math.max(15, state.boardConfidence - 5);
    state.fanMorale = Math.max(15, state.fanMorale - 6);
    addNews(state, {
      category: 'Result',
      headline: `${oppClub.shortName} edge ${userClub.shortName} ${oppGoals}–${userGoals}`,
      body: `Disappointment in Round ${round}. Squad recovery and tactical adjustments are needed ahead of the next fixture.`,
    });
  }

  // Simulate all other fixtures in the same round
  state.fixtures
    .filter((f) => f.round === round && !f.played)
    .forEach((f) => {
      const h = state.clubs.find((c) => c.id === f.homeId)!;
      const a = state.clubs.find((c) => c.id === f.awayId)!;
      const sim = simulateSingleMatchScore(h, a);
      f.played = true;
      f.homeGoals = sim.hg;
      f.awayGoals = sim.ag;
      recordResultInStandings(state, h.id, a.id, sim.hg, sim.ag);
      const bump = (c: Club, g: number) => {
        const outfield = c.roster.filter((p) => c.startingIds.includes(p.id) && p.position !== 'GK');
        for (let i = 0; i < g; i++) {
          const p = outfield[Math.floor(Math.random() * outfield.length)];
          if (p) p.goals += 1;
        }
        c.roster.forEach((p) => {
          if (c.startingIds.includes(p.id)) p.appearances += 1;
        });
      };
      bump(h, sim.hg);
      bump(a, sim.ag);
    });

  // Grant weekly training points
  state.trainingPoints = Math.min(8, state.trainingPoints + 2);

  if (round >= state.totalRounds) {
    state.seasonFinished = true;
    const table = sortStandings(state.standings, state.clubs);
    const pos = table.findIndex((r) => r.clubId === state.clubId) + 1;
    const row = table[pos - 1];
    if (pos === 1) {
      state.trophies.push({
        season: state.season,
        clubName: userClub.name,
        title: 'Premier Crown League Champion',
        position: 1,
        points: row.pts,
        goalsScored: row.gf,
      });
      userClub.budget = Math.round((userClub.budget + 28) * 10) / 10;
      addNews(state, {
        category: 'Milestone',
        headline: `${userClub.name} lift the Premier Crown League trophy!`,
        body: `An unforgettable campaign ending with ${row.pts} points and ${row.gf} goals scored. €28M champion bonus awarded.`,
      });
    } else if (pos <= 3) {
      state.trophies.push({
        season: state.season,
        clubName: userClub.name,
        title: `Top ${pos} League Finish`,
        position: pos,
        points: row.pts,
        goalsScored: row.gf,
      });
      userClub.budget = Math.round((userClub.budget + 14) * 10) / 10;
    }
  } else {
    state.currentRound = round + 1;
  }

  saveCareer(state);
  return state;
}

export function startNextSeason(prevState: CareerState): CareerState {
  const state: CareerState = structuredClone(prevState);
  state.season += 1;
  state.currentRound = 1;
  state.seasonFinished = false;
  state.trainingPoints = 4;

  // Age players & evolve ratings slightly based on potential
  state.clubs.forEach((c) => {
    c.budget = Math.round((c.budget + 18) * 10) / 10;
    c.roster.forEach((p) => {
      p.age += 1;
      p.goals = 0;
      p.assists = 0;
      p.appearances = 0;
      p.yellowCards = 0;
      p.redCards = 0;
      p.fitness = 98;
      if (p.age <= 24 && p.overall < p.potential) {
        p.attrs.pace = Math.min(96, p.attrs.pace + 1);
        p.attrs.passing = Math.min(96, p.attrs.passing + 1);
        p.attrs.shooting = Math.min(96, p.attrs.shooting + (p.position === 'FWD' ? 2 : 1));
        p.attrs.defending = Math.min(96, p.attrs.defending + (p.position === 'DEF' ? 2 : 0));
        p.overall = computeOverall(p.position, p.attrs);
      } else if (p.age >= 32) {
        p.attrs.pace = Math.max(50, p.attrs.pace - 2);
        p.overall = computeOverall(p.position, p.attrs);
      }
    });
  });

  state.fixtures = generateFixtures(state.clubs.map((c) => c.id), state.season);
  state.standings = createInitialStandings(state.clubs);
  state.youthPool = generateYouthPool(`s${state.season}`);
  addNews(state, {
    category: 'Board',
    headline: `Season ${state.season} begins`,
    body: `An €18M annual budget allocation has been approved. Fresh academy prospects have joined the training ground.`,
  });
  saveCareer(state);
  return state;
}

export function updateTactics(
  prevState: CareerState,
  formation: FormationId,
  style: PlayStyleId,
): CareerState {
  const state = structuredClone(prevState);
  const club = getUserClub(state);
  club.formation = formation;
  club.style = style;
  saveCareer(state);
  return state;
}

export function swapStarter(prevState: CareerState, starterId: string, subId: string): CareerState {
  const state = structuredClone(prevState);
  const club = getUserClub(state);
  const idx = club.startingIds.indexOf(starterId);
  if (idx === -1) return state;
  if (club.startingIds.includes(subId)) return state;
  club.startingIds[idx] = subId;
  saveCareer(state);
  return state;
}

export function trainPlayer(
  prevState: CareerState,
  playerId: string,
  focus: 'shooting' | 'pace' | 'passing' | 'defending' | 'recovery',
): CareerState {
  const state = structuredClone(prevState);
  if (state.trainingPoints <= 0) return state;
  const club = getUserClub(state);
  const p = club.roster.find((pl) => pl.id === playerId);
  if (!p) return state;

  state.trainingPoints -= 1;
  if (focus === 'recovery') {
    club.roster.forEach((pl) => {
      pl.fitness = Math.min(100, pl.fitness + 15);
    });
    addNews(state, {
      category: 'Training',
      headline: 'Full squad recovery session completed',
      body: 'Every player recovered +15% match fitness after light tactical drills.',
    });
  } else {
    p.attrs[focus] = Math.min(97, p.attrs[focus] + 2);
    if (p.position === 'GK' && focus === 'defending') {
      p.attrs.gk = Math.min(97, (p.attrs.gk ?? 72) + 2);
    }
    p.overall = computeOverall(p.position, p.attrs);
    p.morale = Math.min(100, p.morale + 5);
    addNews(state, {
      category: 'Training',
      headline: `${p.name} excels in ${focus} drill`,
      body: `${focus.toUpperCase()} improved to ${p.attrs[focus]} (Overall ${p.overall}).`,
    });
  }
  saveCareer(state);
  return state;
}

export function signPlayer(
  prevState: CareerState,
  fromClubId: string,
  playerId: string,
): { state: CareerState; ok: boolean; reason?: string } {
  const state = structuredClone(prevState);
  const buyer = getUserClub(state);
  const seller = state.clubs.find((c) => c.id === fromClubId);
  if (!seller) return { state: prevState, ok: false, reason: 'Seller club not found' };
  const pIdx = seller.roster.findIndex((p) => p.id === playerId);
  if (pIdx === -1) return { state: prevState, ok: false, reason: 'Player unavailable' };
  const player = seller.roster[pIdx];
  const fee = player.value;

  if (buyer.budget < fee) {
    return { state: prevState, ok: false, reason: `Insufficient budget (need €${fee.toFixed(1)}M)` };
  }
  if (seller.roster.length <= 10) {
    return { state: prevState, ok: false, reason: `${seller.shortName} will not sell below minimum squad size` };
  }

  buyer.budget = Math.round((buyer.budget - fee) * 10) / 10;
  seller.budget = Math.round((seller.budget + fee) * 10) / 10;
  seller.roster.splice(pIdx, 1);
  seller.startingIds = seller.startingIds.filter((id) => id !== player.id);
  if (seller.startingIds.length < 7) {
    const replacement = seller.roster.find((p) => !seller.startingIds.includes(p.id));
    if (replacement) seller.startingIds.push(replacement.id);
  }

  buyer.roster.push({ ...player, morale: 90, fitness: Math.max(88, player.fitness) });
  addNews(state, {
    category: 'Transfer',
    headline: `OFFICIAL: ${buyer.shortName} sign ${player.name}`,
    body: `Transferred from ${seller.name} for €${fee.toFixed(1)}M. Now available for selection in Squad & Tactics.`,
  });
  saveCareer(state);
  return { state, ok: true };
}

export function sellPlayer(
  prevState: CareerState,
  playerId: string,
): { state: CareerState; ok: boolean; reason?: string } {
  const state = structuredClone(prevState);
  const club = getUserClub(state);
  if (club.roster.length <= 10) {
    return { state: prevState, ok: false, reason: 'Cannot sell below 10 squad players' };
  }
  const pIdx = club.roster.findIndex((p) => p.id === playerId);
  if (pIdx === -1) return { state: prevState, ok: false, reason: 'Player not found' };
  const player = club.roster[pIdx];
  const fee = Math.round(player.value * 0.92 * 10) / 10;

  club.roster.splice(pIdx, 1);
  club.startingIds = club.startingIds.filter((id) => id !== playerId);
  if (club.startingIds.length < 7) {
    const rep = club.roster.find((p) => !club.startingIds.includes(p.id));
    if (rep) club.startingIds.push(rep.id);
  }
  club.budget = Math.round((club.budget + fee) * 10) / 10;

  // Place on a rival club
  const target = state.clubs.find((c) => c.id !== club.id);
  target?.roster.push(player);

  addNews(state, {
    category: 'Transfer',
    headline: `${player.name} sold for €${fee.toFixed(1)}M`,
    body: `Funds added immediately to ${club.shortName}'s transfer budget.`,
  });
  saveCareer(state);
  return { state, ok: true };
}

export function promoteYouth(prevState: CareerState, youthId: string): CareerState {
  const state = structuredClone(prevState);
  const idx = state.youthPool.findIndex((p) => p.id === youthId);
  if (idx === -1) return state;
  const [prospect] = state.youthPool.splice(idx, 1);
  const club = getUserClub(state);
  club.roster.push({ ...prospect, morale: 92 });
  addNews(state, {
    category: 'Milestone',
    headline: `Academy prospect ${prospect.name} promoted`,
    body: `Age ${prospect.age} · OVR ${prospect.overall} · Potential ${prospect.potential}. Ready for first-team action.`,
  });
  saveCareer(state);
  return state;
}

export function getTopScorers(state: CareerState): Array<{ player: FootballPlayer; club: Club }> {
  const rows: Array<{ player: FootballPlayer; club: Club }> = [];
  for (const club of state.clubs) {
    for (const player of club.roster) {
      if (player.goals > 0) rows.push({ player, club });
    }
  }
  return rows.sort((a, b) => b.player.goals - a.player.goals || b.player.overall - a.player.overall).slice(0, 10);
}
