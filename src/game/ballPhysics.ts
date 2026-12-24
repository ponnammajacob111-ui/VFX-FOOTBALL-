import * as THREE from 'three';
import { BALL_RADIUS, GOAL_DEPTH, GOAL_HEIGHT, GOAL_WIDTH, PITCH_LENGTH, PITCH_WIDTH } from './textures';

export interface BallState {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  spin: THREE.Vector3; // rad/s (spin.y = side curl / Magnus spin, spin.x = topspin/backspin)
  isWet: boolean;
}

export interface BallStepResult {
  bounced: boolean;
  bounceSpeed: number;
  postHit: { x: number; z: number } | null;
  crossbarHit: boolean;
  goalEnd: -1 | 1 | null;
  outByline: boolean;
  touchedSideline: boolean;
}

/**
 * Independent 3D football physics simulation with:
 * - Rolling turf friction & aerodynamic air drag
 * - Gravity & realistic wet/dry restitution bounce
 * - Magnus effect curve force (spin cross velocity)
 * - Goal post, crossbar, net containment, and boundary handling
 */
export function stepBallPhysics(
  state: BallState,
  dt: number,
  isLive: boolean,
  isGoalCelebration: boolean,
): BallStepResult {
  const result: BallStepResult = {
    bounced: false,
    bounceSpeed: 0,
    postHit: null,
    crossbarHit: false,
    goalEnd: null,
    outByline: false,
    touchedSideline: false,
  };

  const speed = state.vel.length();
  const inAir = state.pos.y > BALL_RADIUS + 0.04;

  // 1. Magnus effect: F_magnus ∝ (spin × velocity)
  // Lateral curl from sidespin (spin.y) + slight dip/lift from topspin/backspin
  const magnusCoeff = 0.058;
  const magnusX = state.spin.y * state.vel.z * magnusCoeff;
  const magnusZ = -state.spin.y * state.vel.x * magnusCoeff;
  const magnusY = (state.spin.x * Math.hypot(state.vel.x, state.vel.z)) * 0.014;
  state.vel.x += magnusX * dt;
  state.vel.z += magnusZ * dt;
  state.vel.y += magnusY * dt;

  // 2. Gravity
  const gravity = 17.5;
  state.vel.y -= gravity * dt;

  // 3. Quadratic aerodynamic drag in air vs turf rolling friction on ground
  if (inAir) {
    const airFactor = Math.pow(0.68, dt) * Math.max(0.86, 1 - speed * 0.0022 * dt);
    state.vel.x *= airFactor;
    state.vel.z *= airFactor;
    state.spin.multiplyScalar(Math.pow(0.48, dt));
  } else {
    // Wet grass skids faster with less rolling friction
    const rollBase = state.isWet ? 0.44 : 0.28;
    const rollFactor = Math.pow(rollBase, dt);
    state.vel.x *= rollFactor;
    state.vel.z *= rollFactor;
    state.spin.multiplyScalar(Math.pow(0.32, dt));
    // Stop micro-jitter cleanly
    if (Math.hypot(state.vel.x, state.vel.z) < 0.09) {
      state.vel.x = 0;
      state.vel.z = 0;
    }
  }

  // 4. Integrate position
  state.pos.addScaledVector(state.vel, dt);

  // 5. Turf bounce & spin transfer
  if (state.pos.y < BALL_RADIUS) {
    state.pos.y = BALL_RADIUS;
    const impactVy = Math.abs(state.vel.y);
    if (impactVy > 1.8) {
      const restitution = state.isWet ? 0.57 : 0.52;
      state.vel.y = impactVy * restitution;
      // Wet turf gives subtle forward skid on bounce
      if (state.isWet) {
        state.vel.x *= 1.03;
        state.vel.z *= 1.03;
      }
      result.bounced = true;
      result.bounceSpeed = impactVy;
    } else {
      state.vel.y = 0;
    }
  }

  // 6. Goal frame collisions, scoring & pitch bounds
  const halfL = PITCH_LENGTH / 2;
  if (isLive) {
    for (const endSign of [-1, 1] as const) {
      const zGoal = endSign * halfL;
      const nearLine = Math.abs(state.pos.z - zGoal) < BALL_RADIUS + 0.14;

      if (nearLine && state.pos.y < GOAL_HEIGHT + 0.16) {
        for (const px of [-GOAL_WIDTH / 2, GOAL_WIDTH / 2]) {
          if (Math.abs(state.pos.x - px) < BALL_RADIUS + 0.14) {
            state.vel.z = -state.vel.z * 0.72;
            state.vel.x += Math.sign(state.pos.x - px) * 3.5;
            state.pos.z = zGoal - endSign * (BALL_RADIUS + 0.2);
            result.postHit = { x: px, z: zGoal };
            return result;
          }
        }
      }

      if (
        nearLine &&
        Math.abs(state.pos.x) < GOAL_WIDTH / 2 &&
        Math.abs(state.pos.y - GOAL_HEIGHT) < BALL_RADIUS + 0.14
      ) {
        state.vel.z = -state.vel.z * 0.72;
        state.vel.y = Math.abs(state.vel.y) * 0.55 + 1.8;
        state.pos.z = zGoal - endSign * (BALL_RADIUS + 0.2);
        result.crossbarHit = true;
        return result;
      }
    }

    // Complete goal mouth crossing
    if (Math.abs(state.pos.z) > halfL + BALL_RADIUS * 0.5) {
      if (Math.abs(state.pos.x) < GOAL_WIDTH / 2 - 0.1 && state.pos.y < GOAL_HEIGHT) {
        result.goalEnd = state.pos.z < 0 ? -1 : 1;
        return result;
      }
      state.pos.z = Math.sign(state.pos.z) * (halfL - 2.2);
      state.vel.set(0, 0, -Math.sign(state.pos.z) * 5);
      result.outByline = true;
    }

    // Soft sideline rebound to maintain fluid arcade-sim flow
    if (Math.abs(state.pos.x) > PITCH_WIDTH / 2) {
      state.pos.x = Math.sign(state.pos.x) * (PITCH_WIDTH / 2 - 0.5);
      state.vel.x = -state.vel.x * 0.55;
      result.touchedSideline = true;
    }
  } else if (isGoalCelebration) {
    const maxZ = halfL + GOAL_DEPTH - BALL_RADIUS;
    if (Math.abs(state.pos.z) > maxZ) {
      state.pos.z = Math.sign(state.pos.z) * maxZ;
      state.vel.z *= -0.18;
    }
  }

  return result;
}

/**
 * Applies a realistic independent dribble tap impulse ahead of the player's running line
 * instead of rigidly teleporting/locking the ball to the boot center.
 */
export function applyDribbleTouch(
  ball: BallState,
  playerX: number,
  playerZ: number,
  playerVx: number,
  playerVz: number,
  facing: number,
  isSprinting: boolean,
  dt: number,
) {
  const leadDist = isSprinting ? 1.18 : 0.78;
  const targetX = playerX + Math.sin(facing) * leadDist + playerVx * 0.045;
  const targetZ = playerZ + Math.cos(facing) * leadDist + playerVz * 0.045;

  const dx = targetX - ball.pos.x;
  const dz = targetZ - ball.pos.z;

  // Spring-like boot tap velocity so the ball visibly rolls ahead and retains inertia on sharp turns
  const responsiveness = isSprinting ? 14 : 18;
  ball.vel.x = THREE.MathUtils.damp(ball.vel.x, playerVx + dx * responsiveness, 16, dt);
  ball.vel.z = THREE.MathUtils.damp(ball.vel.z, playerVz + dz * responsiveness, 16, dt);

  ball.pos.x += ball.vel.x * dt;
  ball.pos.z += ball.vel.z * dt;
  ball.pos.y = THREE.MathUtils.damp(ball.pos.y, BALL_RADIUS, 20, dt);
}

/**
 * Launches the ball with a velocity vector and Magnus spin.
 */
export function kickBall(
  ball: BallState,
  vx: number,
  vy: number,
  vz: number,
  spinY = 0,
  spinX = 0,
) {
  ball.vel.set(vx, vy, vz);
  ball.spin.set(spinX, spinY, 0);
}
