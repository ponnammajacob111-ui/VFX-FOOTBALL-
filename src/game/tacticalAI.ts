import { GOAL_WIDTH, PITCH_LENGTH, PITCH_WIDTH } from './textures';
import type { PlayStyleId, Position } from './types';

export interface TacticalActorRef {
  id: string;
  side: 'home' | 'away';
  isGk: boolean;
  sentOff: boolean;
  position: Position;
  slotIndex: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  homeX: number;
  homeZ: number;
}

/**
 * Computes shortest distance from point (px, pz) to segment (ax, az) -> (bx, bz).
 */
export function pointToSegmentDistance(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  if (lenSq < 0.001) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq));
  return Math.hypot(px - (ax + abx * t), pz - (az + abz * t));
}

/**
 * Active Player Switching (eFootball-inspired):
 * Picks either the defender closest to the ball OR the defender standing best inside
 * the passing lane from the ball carrier to their nearest dangerous forward.
 */
export function selectBestSwitchCandidate<T extends TacticalActorRef>(
  candidates: T[],
  ballX: number,
  ballZ: number,
  currentId: string | null,
  opponentCarrier: TacticalActorRef | null,
  attackers: TacticalActorRef[],
): T | null {
  const pool = candidates.filter((c) => !c.isGk && !c.sentOff && c.id !== currentId);
  if (pool.length === 0) return null;

  // Identify most threatening forward passing lane if opponent holds possession
  let laneTarget: TacticalActorRef | null = null;
  if (opponentCarrier) {
    const threatCandidates = attackers
      .filter((a) => !a.isGk && !a.sentOff && a.id !== opponentCarrier.id)
      .sort((a, b) => Math.hypot(a.x - ballX, a.z - ballZ) - Math.hypot(b.x - ballX, b.z - ballZ));
    laneTarget = threatCandidates[0] ?? null;
  }

  let best: T | null = null;
  let bestScore = Infinity;

  for (const cand of pool) {
    const distBall = Math.hypot(cand.x - ballX, cand.z - ballZ);
    let score = distBall;

    // Bonus for standing directly inside the primary passing lane
    if (opponentCarrier && laneTarget) {
      const laneDist = pointToSegmentDistance(
        cand.x,
        cand.z,
        opponentCarrier.x,
        opponentCarrier.z,
        laneTarget.x,
        laneTarget.z,
      );
      if (laneDist < 3.6) {
        score -= (3.6 - laneDist) * 1.45;
      }
    }

    if (score < bestScore) {
      bestScore = score;
      best = cand;
    }
  }

  return best;
}

/**
 * Off-the-ball 4-3-3 & dynamic formation positioning:
 * - Attacking: wingers/strikers dart into open diagonal channels, midfield builds triangles.
 * - Defending: compact 4-3-3 defensive block drops back and marks nearest attacker.
 */
export function computeOffBallTarget(
  actor: TacticalActorRef,
  hasTeamBall: boolean,
  ballX: number,
  ballZ: number,
  attackGoalZ: number,
  style: PlayStyleId,
  opponents: TacticalActorRef[],
  elapsed: number,
): { tx: number; tz: number; paceMul: number } {
  const zDir = Math.sign(attackGoalZ);
  const ownGoalZ = -attackGoalZ;

  if (hasTeamBall) {
    const pushDepth = style === 'counter' ? 19 : style === 'press' ? 16 : style === 'possession' ? 10 : 14;
    if (actor.position === 'FWD') {
      // Wide wingers & central striker make angled runs into open channels behind defenders
      const isLeft = actor.homeX < -6;
      const isRight = actor.homeX > 6;
      const laneX = isLeft
        ? -PITCH_WIDTH * 0.34
        : isRight
          ? PITCH_WIDTH * 0.34
          : Math.sin(elapsed * 0.8 + actor.slotIndex) * 4.5;
      return {
        tx: clamp(laneX + ballX * 0.2, -PITCH_WIDTH * 0.43, PITCH_WIDTH * 0.43),
        tz: clamp(ballZ + zDir * (13 + pushDepth * 0.35), -PITCH_LENGTH * 0.44, PITCH_LENGTH * 0.44),
        paceMul: 0.94,
      };
    }

    if (actor.position === 'MID') {
      // Midfield triad forms tight passing triangles supporting the ball carrier
      const sideBias = Math.sign(actor.homeX) * 10.5;
      return {
        tx: clamp(ballX * 0.65 + sideBias * 0.72, -PITCH_WIDTH * 0.42, PITCH_WIDTH * 0.42),
        tz: clamp(ballZ + zDir * (Math.abs(actor.homeX) < 4 ? 2.5 : 7.5), -PITCH_LENGTH * 0.4, PITCH_LENGTH * 0.4),
        paceMul: 0.86,
      };
    }

    // Back line holds compact rest-defense shape
    return {
      tx: actor.homeX * 0.78 + ballX * 0.22,
      tz: clamp(ballZ - zDir * 15, -PITCH_LENGTH * 0.43, PITCH_LENGTH * 0.43),
      paceMul: 0.74,
    };
  }

  // DEFENDING: maintain compact formation block & mark nearby dangerous attacker
  const lineDrop = style === 'press' ? -1.5 : -6.5;
  let tx = actor.homeX * 0.6 + ballX * 0.4;
  let tz = clamp(actor.homeZ * 0.5 + ballZ * 0.5 + zDir * lineDrop, -PITCH_LENGTH * 0.44, PITCH_LENGTH * 0.44);

  if (actor.position === 'DEF' || actor.position === 'MID') {
    const dangerOpps = opponents
      .filter((o) => !o.isGk && !o.sentOff)
      .map((o) => ({ o, d: Math.hypot(o.x - tx, o.z - tz) }))
      .sort((a, b) => a.d - b.d);
    const mark = dangerOpps[0]?.o;
    if (mark && dangerOpps[0].d < 9.5) {
      // Tuck goal-side between attacker and own goal
      tx = mark.x * 0.78 + 0 * 0.22;
      tz = mark.z * 0.78 + ownGoalZ * 0.22;
    }
  }

  return { tx, tz, paceMul: actor.position === 'DEF' ? 0.84 : 0.78 };
}

/**
 * Goalkeeper positioning along the angle bisector between ball and goal center,
 * with dive-reaction trigger whenever a fast shot enters the penalty box.
 */
export function computeGoalkeeperTarget(
  ballX: number,
  ballZ: number,
  ballVx: number,
  ballVz: number,
  ownGoalZ: number,
  hasOwner: boolean,
): { targetX: number; targetZ: number; sweepOut: boolean; shouldDive: number } {
  const distBallGoal = Math.hypot(ballX, ballZ - ownGoalZ);
  const ballInBox = Math.abs(ballX) < 15.5 && Math.abs(ballZ - ownGoalZ) < 15.5;
  const ballMovingToGoal = Math.sign(ballVz) === Math.sign(ownGoalZ) && Math.abs(ballVz) > 10.5;

  // Trigger instinctive dive reaction when a shot enters the penalty area
  let shouldDive = 0;
  if (!hasOwner && ballInBox && ballMovingToGoal) {
    const tToLine = Math.max(0, (ownGoalZ - ballZ) / (ballVz || 0.001));
    if (tToLine < 0.75) {
      const projX = ballX + ballVx * tToLine;
      if (Math.abs(projX) < GOAL_WIDTH * 0.72) {
        shouldDive = Math.sign(projX) || 1;
      }
    }
  }

  const sweepOut = !hasOwner && distBallGoal < 15.0 && Math.abs(ballX) < 13 && !ballMovingToGoal;
  const targetX = sweepOut
    ? ballX
    : clamp(ballX * 0.48, -GOAL_WIDTH * 0.46, GOAL_WIDTH * 0.46);
  const targetZ = sweepOut
    ? ballZ
    : ownGoalZ + Math.sign(-ownGoalZ) * (distBallGoal < 20 ? 3.5 : 1.75);

  return { targetX, targetZ, sweepOut, shouldDive };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
