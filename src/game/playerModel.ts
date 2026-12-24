import * as THREE from 'three';
import { createJerseyTexture } from './textures';
import type { Club, FootballPlayer } from './types';

export interface PlayerRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Mesh;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  cursorRing: THREE.Mesh;
  cursorArrow: THREE.Mesh;
  overheadMarker: THREE.Mesh;
  passRing: THREE.Mesh;
  shadowDisc: THREE.Mesh;
  dispose: () => void;
}

export function createPlayerRig(
  player: FootballPlayer,
  club: Club,
  shadowTex: THREE.CanvasTexture,
  maxAnisotropy: number,
  isUserSide: boolean,
): PlayerRig {
  const isGk = player.position === 'GK';
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const jerseyTex = createJerseyTexture(club, player.number, isGk, maxAnisotropy);

  const skinMat = new THREE.MeshPhysicalMaterial({
    color: player.skinTone,
    roughness: 0.48,
    metalness: 0.02,
    clearcoat: 0.14,
    clearcoatRoughness: 0.62,
  });
  const jerseyMat = new THREE.MeshPhysicalMaterial({
    map: jerseyTex,
    roughness: 0.78,
    metalness: 0.02,
    sheen: 0.65,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(isGk ? '#ffffff' : club.accentColor),
  });
  const shortsMat = new THREE.MeshPhysicalMaterial({
    color: isGk ? '#11161d' : club.shortsColor,
    roughness: 0.8,
    metalness: 0.02,
    sheen: 0.45,
    sheenRoughness: 0.76,
  });
  const sockMat = new THREE.MeshStandardMaterial({
    color: isGk ? club.gkColor : club.socksColor,
    roughness: 0.84,
  });
  const bootMat = new THREE.MeshPhysicalMaterial({
    color: isGk ? '#f8fafc' : (player.number % 2 === 0 ? '#12151c' : '#e11d48'),
    roughness: 0.18,
    metalness: 0.34,
    clearcoat: 0.85,
    clearcoatRoughness: 0.18,
  });
  const gloveMat = new THREE.MeshStandardMaterial({ color: '#eef3f7', roughness: 0.42 });
  const hairMat = new THREE.MeshStandardMaterial({ color: player.hairColor, roughness: 0.82, metalness: 0.05 });

  // Ground contact shadow disc (prevents floating look)
  const shadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(1.55, 1.55),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.7, depthWrite: false }),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.025;
  root.add(shadowDisc);

  // Active controlled player cursor ring (crisp white/emerald eFootball style) + forward arrow
  const cursorRing = new THREE.Mesh(
    new THREE.RingGeometry(0.68, 0.84, 32),
    new THREE.MeshBasicMaterial({
      color: isUserSide ? 0xe8faf2 : 0xef4444,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  cursorRing.rotation.x = -Math.PI / 2;
  cursorRing.position.y = 0.036;
  cursorRing.visible = false;
  root.add(cursorRing);

  const cursorArrow = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 0.34, 3),
    new THREE.MeshBasicMaterial({
      color: isUserSide ? 0x2df5a8 : 0xef4444,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    }),
  );
  cursorArrow.rotation.x = Math.PI / 2;
  cursorArrow.position.set(0, 0.055, 1.05);
  cursorArrow.visible = false;
  root.add(cursorArrow);

  // Iconic bright cyan overhead downward triangle marker above controlled player
  const overheadMarker = new THREE.Mesh(
    new THREE.ConeGeometry(0.22, 0.38, 3),
    new THREE.MeshBasicMaterial({
      color: isUserSide ? 0x22e8ff : 0xf43f5e,
      depthWrite: false,
    }),
  );
  overheadMarker.rotation.x = Math.PI;
  overheadMarker.position.set(0, 2.48, 0);
  overheadMarker.visible = false;
  root.add(overheadMarker);

  // Faint pass target indicator ring
  const passRing = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.64, 24),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  passRing.rotation.x = -Math.PI / 2;
  passRing.position.y = 0.032;
  passRing.visible = false;
  root.add(passRing);

  // 1. Shorts / Sculpted Pelvis
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.22, 0.25, 12), shortsMat);
  pelvis.scale.set(1.06, 1, 0.72);
  pelvis.position.y = 0.98;
  pelvis.castShadow = true;
  bodyPivot.add(pelvis);

  // 2. Tapered Athletic Torso (jersey with subtle chest taper & waist)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.19, 0.58, 14), jerseyMat);
  torso.scale.set(1.08, 1, 0.69);
  torso.position.y = 1.37;
  torso.castShadow = true;
  bodyPivot.add(torso);

  // Rounded Deltoid Shoulder Caps (natural human silhouette instead of flat box)
  const shoulderBar = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.44, 10), jerseyMat);
  shoulderBar.rotation.z = Math.PI / 2;
  shoulderBar.position.y = 1.59;
  shoulderBar.castShadow = true;
  bodyPivot.add(shoulderBar);
  [-1, 1].forEach((side) => {
    const delt = new THREE.Mesh(new THREE.SphereGeometry(0.098, 10, 8), jerseyMat);
    delt.scale.set(1.0, 0.95, 0.88);
    delt.position.set(side * 0.255, 1.57, 0);
    delt.castShadow = true;
    bodyPivot.add(delt);
  });

  // 3. Neck & Sculpted Head (subtle ears & nose silhouette)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.66, 0);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.078, 0.13, 10), skinMat);
  neck.position.y = 0.055;
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.112, 0.018, 6, 16),
    new THREE.MeshStandardMaterial({ color: isGk ? '#f8fafc' : club.accentColor, roughness: 0.6 }),
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.0;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.142, 18, 16), skinMat);
  head.scale.set(0.9, 1.1, 0.96);
  head.position.y = 0.21;
  head.castShadow = true;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.058, 6), skinMat);
  nose.rotation.x = Math.PI * 0.48;
  nose.position.set(0, 0.205, 0.138);
  const earL = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 6), skinMat);
  earL.scale.set(0.5, 1.0, 0.72);
  earL.position.set(-0.128, 0.205, 0);
  const earR = earL.clone();
  earR.position.x = 0.128;
  headGroup.add(neck, collar, head, nose, earL, earR);

  if (player.hairStyle === 'afro') {
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.168, 12, 10), hairMat);
    hair.position.set(0, 0.27, -0.02);
    headGroup.add(hair);
  } else if (player.hairStyle === 'curly') {
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.155, 10, 8), hairMat);
    hair.scale.set(1, 0.72, 1.02);
    hair.position.set(0, 0.285, -0.015);
    headGroup.add(hair);
  } else if (player.hairStyle === 'headband') {
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), hairMat);
    hair.scale.set(0.95, 0.65, 1.04);
    hair.position.set(0, 0.275, -0.01);
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.142, 0.016, 6, 18),
      new THREE.MeshStandardMaterial({ color: club.accentColor, roughness: 0.6 }),
    );
    band.rotation.x = Math.PI / 2 - 0.12;
    band.position.set(0, 0.27, 0);
    headGroup.add(hair, band);
  } else {
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.149, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
    hair.scale.set(0.95, 1.05, 1.0);
    hair.position.set(0, 0.225, -0.012);
    headGroup.add(hair);
  }
  bodyPivot.add(headGroup);

  // 4. Articulated Arms
  function makeArm(sideSign: -1 | 1) {
    const arm = new THREE.Group();
    arm.position.set(sideSign * 0.29, 1.56, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.06, 0.24, 8), jerseyMat);
    sleeve.position.y = -0.11;
    sleeve.castShadow = true;
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.34, 8), skinMat);
    forearm.position.y = -0.36;
    forearm.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(isGk ? 0.068 : 0.048, 8, 8), isGk ? gloveMat : skinMat);
    hand.position.y = -0.54;
    arm.add(sleeve, forearm, hand);
    if (sideSign === -1 && !isGk && player.number === 4) {
      const armband = new THREE.Mesh(
        new THREE.CylinderGeometry(0.066, 0.064, 0.055, 10),
        new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.45 }),
      );
      armband.position.y = -0.15;
      arm.add(armband);
    }
    return arm;
  }
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  bodyPivot.add(leftArm, rightArm);

  // 5. Articulated Legs (thigh -> knee -> shin/sock -> sculpted football boot)
  function makeLeg(sideSign: -1 | 1) {
    const hip = new THREE.Group();
    hip.position.set(sideSign * 0.135, 0.92, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.074, 0.44, 8), shortsMat);
    thigh.position.y = -0.18;
    thigh.castShadow = true;
    const bareKnee = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.062, 0.14, 8), skinMat);
    bareKnee.position.y = -0.38;

    const knee = new THREE.Group();
    knee.position.y = -0.44;
    // Sculpted calf/sock with subtle accent ring band near top
    const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.069, 0.05, 0.39, 10), sockMat);
    sock.position.y = -0.2;
    sock.castShadow = true;
    const sockBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.071, 0.07, 0.045, 10),
      new THREE.MeshStandardMaterial({ color: isGk ? '#111827' : club.accentColor, roughness: 0.72 }),
    );
    sockBand.position.y = -0.055;

    // Rounded sculpted football boot + glossy cleat toe box
    const bootUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.14, 6, 10), bootMat);
    bootUpper.rotation.x = Math.PI / 2;
    bootUpper.scale.set(1.06, 1.0, 0.84);
    bootUpper.position.set(0, -0.425, 0.068);
    bootUpper.castShadow = true;

    knee.add(sock, sockBand, bootUpper);
    hip.add(thigh, bareKnee, knee);
    return { hip, knee };
  }
  const legL = makeLeg(-1);
  const legR = makeLeg(1);
  bodyPivot.add(legL.hip, legR.hip);

  const dispose = () => {
    jerseyTex.dispose();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  };

  return {
    root,
    bodyPivot,
    torso,
    headGroup,
    leftArm,
    rightArm,
    leftLeg: legL.hip,
    rightLeg: legR.hip,
    leftKnee: legL.knee,
    rightKnee: legR.knee,
    cursorRing,
    cursorArrow,
    overheadMarker,
    passRing,
    shadowDisc,
    dispose,
  };
}

export function animatePlayerRig(
  rig: PlayerRig,
  speed: number,
  stridePhase: number,
  kickTimer: number,
  tackleTimer: number,
  celebrateTimer: number,
  diveDir: number,
  time: number,
) {
  if (diveDir !== 0) {
    // Goalkeeper full-extension dive
    rig.bodyPivot.rotation.z = diveDir * 1.15;
    rig.bodyPivot.rotation.x = 0.1;
    rig.bodyPivot.position.y = 0.35;
    rig.leftArm.rotation.z = -0.35;
    rig.rightArm.rotation.z = 0.35;
    rig.leftArm.rotation.x = -2.4;
    rig.rightArm.rotation.x = -2.4;
    return;
  }

  if (tackleTimer > 0) {
    // Slide tackle lunge pose
    const p = Math.min(1, tackleTimer / 0.38);
    rig.bodyPivot.rotation.x = -1.12 * p;
    rig.bodyPivot.rotation.z = 0;
    rig.bodyPivot.position.y = -0.45 * p;
    rig.leftLeg.rotation.x = 0.35;
    rig.rightLeg.rotation.x = -1.25;
    rig.rightKnee.rotation.x = 0.25;
    rig.leftKnee.rotation.x = 0.9;
    rig.leftArm.rotation.x = -0.6;
    rig.rightArm.rotation.x = 0.5;
    return;
  }

  if (celebrateTimer > 0) {
    // Ecstatic arms-raised jumping goal celebration
    rig.bodyPivot.rotation.x = -0.1;
    rig.bodyPivot.rotation.z = 0;
    rig.bodyPivot.position.y = Math.abs(Math.sin(time * 9)) * 0.42;
    rig.leftArm.rotation.x = -2.55 + Math.sin(time * 12) * 0.18;
    rig.rightArm.rotation.x = -2.55 - Math.sin(time * 12) * 0.18;
    rig.leftArm.rotation.z = -0.3;
    rig.rightArm.rotation.z = 0.3;
    rig.leftLeg.rotation.x = Math.sin(time * 9) * 0.2;
    rig.rightLeg.rotation.x = -Math.sin(time * 9) * 0.2;
    rig.leftKnee.rotation.x = 0.2;
    rig.rightKnee.rotation.x = 0.2;
    return;
  }

  const moveAmt = Math.min(1, speed / 9.2);
  const swing = Math.sin(stridePhase) * 0.85 * moveAmt;
  const oppSwing = -swing;

  rig.bodyPivot.position.y = Math.abs(Math.cos(stridePhase)) * 0.08 * moveAmt;
  rig.bodyPivot.rotation.x = moveAmt * 0.16;
  rig.bodyPivot.rotation.z = 0;

  if (kickTimer > 0) {
    const k = Math.sin((1 - kickTimer / 0.28) * Math.PI);
    rig.rightLeg.rotation.x = -1.25 * k + 0.35 * (1 - k);
    rig.rightKnee.rotation.x = 0.25 + 0.45 * (1 - k);
    rig.leftLeg.rotation.x = 0.28 * k;
    rig.leftArm.rotation.x = -0.7 * k;
    rig.rightArm.rotation.x = 0.65 * k;
    rig.bodyPivot.rotation.x = -0.14 * k + 0.18 * (1 - k);
  } else {
    rig.leftLeg.rotation.x = swing;
    rig.rightLeg.rotation.x = oppSwing;
    rig.leftKnee.rotation.x = Math.max(0, -swing * 0.88 + 0.08);
    rig.rightKnee.rotation.x = Math.max(0, -oppSwing * 0.88 + 0.08);
    rig.leftArm.rotation.x = oppSwing * 0.72;
    rig.rightArm.rotation.x = swing * 0.72;
    rig.leftArm.rotation.z = -0.12 - moveAmt * 0.08;
    rig.rightArm.rotation.z = 0.12 + moveAmt * 0.08;
  }

  // Natural shoulder counter-twist & subtle breathing / fabric sway when running
  const twist = Math.sin(stridePhase) * 0.08 * moveAmt;
  rig.torso.rotation.y = twist;
  rig.torso.scale.z = 0.69 + Math.sin(time * 2.8) * 0.016 + moveAmt * Math.sin(stridePhase * 2) * 0.01;
  rig.headGroup.rotation.y = -twist * 0.65;
}
