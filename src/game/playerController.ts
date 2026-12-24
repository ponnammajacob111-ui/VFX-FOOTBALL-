import * as THREE from 'three';

export interface MoveInput {
  x: number;
  z: number;
  sprint: boolean;
}

export interface PlayerMoveKinematics {
  vx: number;
  vz: number;
  facing: number;
  stamina: number;
  sharpTurnRatio: number; // 0 = straight run, 1 = 180-deg pivot (for turf dust/inertia)
}

/**
 * 8-directional momentum-based player dribbling controller with:
 * - Smooth acceleration & deceleration curves
 * - Sprint boost with stamina drain/recovery
 * - Authentic turn inertia when cutting sharply (>65°)
 */
export function stepPlayerMovement(
  state: PlayerMoveKinematics,
  input: MoveInput,
  maxSpeedBase: number,
  hasBall: boolean,
  dt: number,
): PlayerMoveKinematics {
  // Snap tiny stick noise and normalize diagonal inputs cleanly
  let ix = Math.abs(input.x) < 0.08 ? 0 : input.x;
  let iz = Math.abs(input.z) < 0.08 ? 0 : input.z;
  const rawMag = Math.hypot(ix, iz);
  const mag = Math.min(1, rawMag);

  if (rawMag > 0.001) {
    // 8-directional quantization hint while preserving analog micro-steering on virtual joystick
    ix /= rawMag;
    iz /= rawMag;
  }

  const fatigueMul = 0.72 + 0.28 * (state.stamina / 100);
  const isSprinting = input.sprint && state.stamina > 8 && mag > 0.2;
  const dribblePenalty = hasBall ? 0.92 : 1.0;

  // Measure sharp turn angle relative to current velocity vector
  const curSpd = Math.hypot(state.vx, state.vz);
  let turnRatio = 0;
  if (mag > 0.2 && curSpd > 2.2) {
    const curDx = state.vx / curSpd;
    const curDz = state.vz / curSpd;
    const dot = Math.max(-1, Math.min(1, curDx * ix + curDz * iz));
    turnRatio = (1 - dot) * 0.5; // 0 same dir .. 1 opposite dir
  }

  // Slow slightly when pivoting sharply so players carry authentic momentum & inertia
  const turnInertiaPenalty = 1 - turnRatio * (hasBall ? 0.42 : 0.3);
  const targetSpd = maxSpeedBase * fatigueMul * mag * (isSprinting ? 1.32 : 1.0) * dribblePenalty * turnInertiaPenalty;

  const targetVx = ix * targetSpd;
  const targetVz = iz * targetSpd;

  // Heavier inertia on sharp cuts or high-speed decelerations
  const accelRate = mag < 0.1
    ? 6.8 // momentum coasting deceleration
    : turnRatio > 0.45
      ? 5.4 // heavy plant-and-turn inertia
      : isSprinting
        ? 8.5
        : 10.5;

  const vx = THREE.MathUtils.damp(state.vx, targetVx, accelRate, dt);
  const vz = THREE.MathUtils.damp(state.vz, targetVz, accelRate, dt);

  // Smooth facing update toward movement direction
  let facing = state.facing;
  const newSpd = Math.hypot(vx, vz);
  if (newSpd > 0.35) {
    const desired = Math.atan2(vx, vz);
    let diff = desired - facing;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    facing += diff * Math.min(1, dt * (hasBall ? 10.5 : 13.0));
  }

  // Stamina drain while dashing, steady recovery when jogging/standing
  const stamina = isSprinting
    ? Math.max(5, state.stamina - dt * 5.2)
    : Math.min(100, state.stamina + dt * (mag < 0.15 ? 2.4 : 1.25));

  return {
    vx,
    vz,
    facing,
    stamina,
    sharpTurnRatio: turnRatio,
  };
}
