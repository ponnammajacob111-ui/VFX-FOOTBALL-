import * as THREE from 'three';
import {
  createAdBoardTexture,
  createFloodlightGridTexture,
  createGoalNetTexture,
  createPitchTextures,
  createRoofUndersideTexture,
  createSeatTierTexture,
  createSkyGradientTexture,
  createSkyboxGlassTexture,
  createStandConcreteTexture,
  GOAL_DEPTH,
  GOAL_HEIGHT,
  GOAL_WIDTH,
  PITCH_LENGTH,
  PITCH_WIDTH,
} from './textures';
import { getDefaultStadiumForClub, getStadiumById } from './stadiums';
import type { Club, WeatherMode } from './types';
import { buildWorldEnvironment } from './worldEnvironment';

export interface StadiumRig {
  group: THREE.Group;
  adTexture: THREE.CanvasTexture;
  cornerFlags: THREE.Mesh[];
  crowdMesh: THREE.InstancedMesh;
  crowdBaseY: Float32Array;
  crowdSeeds: Float32Array;
  scoreboardTex: THREE.CanvasTexture;
  scoreboardCanvas: HTMLCanvasElement;
  lightBeams: THREE.Mesh[];
  awayNetGeo: THREE.BufferGeometry;
  homeNetGeo: THREE.BufferGeometry;
  awayNetBase: Float32Array;
  homeNetBase: Float32Array;
  netRippleAway: { strength: number; x: number; y: number };
  netRippleHome: { strength: number; x: number; y: number };
  updateScoreboard: (homeCode: string, awayCode: string, homeScore: number, awayScore: number, clockMin: number) => void;
  updateVisuals: (time: number, dt: number, crowdExcitement: number) => void;
  setAtmosphereDetail: (scale: number) => void;
  setEnvironmentState: (sunDir: THREE.Vector3, skyColor: THREE.Color, horizonColor: THREE.Color, isNight: boolean, isRain: boolean) => void;
  applyWeather: (weather: WeatherMode, renderer: THREE.WebGLRenderer, scene: THREE.Scene) => void;
  dispose: () => void;
}

export function buildStadium(
  homeClub: Club,
  awayClub: Club,
  weather: WeatherMode,
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  stadiumId?: string,
): StadiumRig {
  const stadiumSpec = stadiumId ? getStadiumById(stadiumId) : getDefaultStadiumForClub(homeClub.id);
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    disposables.push(t);
    return t;
  };

  // Sky dome with stars, sun/moon scattering, clouds & atmospheric horizon glow
  const skyGeo = trackGeo(new THREE.SphereGeometry(420, 36, 22));
  const skyMat = trackMat(new THREE.MeshBasicMaterial({
    map: createSkyGradientTexture(weather),
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  }));
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyMesh);

  // Full biome-customized real-world exterior (alpine snow, arctic, desert dunes, tropical bay, historic brick, urban skyline)
  const worldEnv = buildWorldEnvironment(maxAniso, stadiumSpec.biome);
  group.add(worldEnv.group);

  // Stadium concourse apron tinted to each arena's palette (snow-dusted for winter arenas)
  const apronGeo = trackGeo(new THREE.CircleGeometry(82.5, 48));
  const apronMat = trackMat(new THREE.MeshStandardMaterial({
    color: new THREE.Color(stadiumSpec.snowCovered ? '#d8e6f2' : stadiumSpec.apronColor),
    roughness: stadiumSpec.snowCovered ? 0.72 : 0.88,
    metalness: 0.08,
  }));
  const apronMesh = new THREE.Mesh(apronGeo, apronMat);
  apronMesh.rotation.x = -Math.PI / 2;
  apronMesh.position.y = -0.14;
  apronMesh.receiveShadow = true;
  group.add(apronMesh);

  // Authentic oval athletic running track for multi-purpose bowls (Wembley, Maracanã, Salt Lake)
  if (stadiumSpec.hasTrack) {
    const trackOuterGeo = trackGeo(new THREE.RingGeometry(43, 52, 64));
    trackOuterGeo.rotateX(-Math.PI / 2);
    const runningTrackMat = trackMat(new THREE.MeshStandardMaterial({
      color: new THREE.Color(stadiumSpec.trackColor),
      roughness: 0.82,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }));
    const trackRing = new THREE.Mesh(trackOuterGeo, runningTrackMat);
    trackRing.scale.set(0.84, 1, 1.12);
    trackRing.position.y = -0.06;
    trackRing.receiveShadow = true;
    group.add(trackRing);

    const laneLineMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.45 }));
    [45.2, 47.5, 49.8].forEach((r) => {
      const lGeo = trackGeo(new THREE.RingGeometry(r - 0.08, r + 0.08, 64));
      lGeo.rotateX(-Math.PI / 2);
      const lMesh = new THREE.Mesh(lGeo, laneLineMat);
      lMesh.scale.set(0.84, 1, 1.12);
      lMesh.position.y = -0.04;
      group.add(lMesh);
    });
  }

  // Environment reflection state updated from engine (sun direction & colors for water/buildings/clouds)
  const envSunDir = new THREE.Vector3(0.45, 0.72, 0.35).normalize();
  const envSkyCol = new THREE.Color(0x0d1a2c);
  const envHorizonCol = new THREE.Color(0x1b3152);
  let envIsNight = weather === 'night';
  let envIsRain = weather === 'rain';

  // Main Pitch Surface (+ hybrid turf apron & surround)
  const pitchTotalW = PITCH_WIDTH + 16;
  const pitchTotalL = PITCH_LENGTH + 20;
  let pitchTextures = createPitchTextures(maxAniso, weather === 'rain', stadiumSpec);
  const pitchGeo = trackGeo(new THREE.PlaneGeometry(pitchTotalW, pitchTotalL, 1, 1));
  const pitchMat = trackMat(new THREE.MeshPhysicalMaterial({
    map: pitchTextures.colorMap,
    roughnessMap: pitchTextures.roughMap,
    bumpMap: pitchTextures.bumpMap,
    bumpScale: weather === 'rain' ? 0.036 : 0.056,
    roughness: weather === 'rain' ? 0.24 : 0.82,
    metalness: weather === 'rain' ? 0.2 : 0.02,
    clearcoat: weather === 'rain' ? 0.55 : 0.0,
    clearcoatRoughness: weather === 'rain' ? 0.22 : 0.8,
  }));
  const pitchMesh = new THREE.Mesh(pitchGeo, pitchMat);
  pitchMesh.rotation.x = -Math.PI / 2;
  pitchMesh.position.y = 0;
  pitchMesh.receiveShadow = true;
  group.add(pitchMesh);

  // Goals with brushed metallic posts, rear tension bar + deformable net cloth
  const netTex = trackTex(createGoalNetTexture());
  const postMat = trackMat(new THREE.MeshPhysicalMaterial({
    color: 0xf4f8fc,
    roughness: 0.16,
    metalness: 0.72,
    clearcoat: 0.5,
  }));
  const netMat = trackMat(new THREE.MeshStandardMaterial({
    map: netTex,
    color: 0xf2f6fa,
    transparent: true,
    opacity: 0.78,
    roughness: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  }));

  function buildGoal(endSign: -1 | 1) {
    const g = new THREE.Group();
    const zLine = endSign * (PITCH_LENGTH / 2);
    const zBack = zLine + endSign * GOAL_DEPTH;
    const postGeo = trackGeo(new THREE.CylinderGeometry(0.088, 0.088, GOAL_HEIGHT, 14));
    const barGeo = trackGeo(new THREE.CylinderGeometry(0.088, 0.088, GOAL_WIDTH + 0.18, 14));
    const groundBarGeo = trackGeo(new THREE.CylinderGeometry(0.052, 0.052, GOAL_WIDTH + 0.1, 10));
    const sideGroundGeo = trackGeo(new THREE.CylinderGeometry(0.048, 0.048, GOAL_DEPTH, 10));
    const stanchionGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.045, Math.hypot(GOAL_DEPTH, GOAL_HEIGHT * 0.16), 8));

    const leftPost = new THREE.Mesh(postGeo, postMat);
    leftPost.position.set(-GOAL_WIDTH / 2, GOAL_HEIGHT / 2, zLine);
    leftPost.castShadow = true;
    const rightPost = new THREE.Mesh(postGeo, postMat);
    rightPost.position.set(GOAL_WIDTH / 2, GOAL_HEIGHT / 2, zLine);
    rightPost.castShadow = true;

    const crossbar = new THREE.Mesh(barGeo, postMat);
    crossbar.rotation.z = Math.PI / 2;
    crossbar.position.set(0, GOAL_HEIGHT, zLine);
    crossbar.castShadow = true;

    // Back steel frame + bottom tension frame
    const backBar = new THREE.Mesh(barGeo, postMat);
    backBar.scale.set(0.68, 1, 0.68);
    backBar.rotation.z = Math.PI / 2;
    backBar.position.set(0, GOAL_HEIGHT - 0.18, zBack - endSign * 0.16);

    const groundBackBar = new THREE.Mesh(groundBarGeo, postMat);
    groundBackBar.rotation.z = Math.PI / 2;
    groundBackBar.position.set(0, 0.052, zBack);

    const sideGroundL = new THREE.Mesh(sideGroundGeo, postMat);
    sideGroundL.rotation.x = Math.PI / 2;
    sideGroundL.position.set(-GOAL_WIDTH / 2, 0.048, zLine + endSign * (GOAL_DEPTH / 2));
    const sideGroundR = sideGroundL.clone();
    sideGroundR.position.x = GOAL_WIDTH / 2;

    const sideStL = new THREE.Mesh(stanchionGeo, postMat);
    sideStL.position.set(-GOAL_WIDTH / 2, GOAL_HEIGHT - 0.1, zLine + endSign * (GOAL_DEPTH * 0.5));
    sideStL.rotation.x = Math.PI / 2 + endSign * 0.07;
    const sideStR = sideStL.clone();
    sideStR.position.x = GOAL_WIDTH / 2;

    const rearPostL = new THREE.Mesh(postGeo, postMat);
    rearPostL.scale.set(0.62, 0.96, 0.62);
    rearPostL.position.set(-GOAL_WIDTH / 2, GOAL_HEIGHT * 0.48, zBack);
    const rearPostR = rearPostL.clone();
    rearPostR.position.x = GOAL_WIDTH / 2;

    // Deformable back net mesh
    const backNetGeo = trackGeo(new THREE.PlaneGeometry(GOAL_WIDTH, GOAL_HEIGHT, 14, 8));
    const backNet = new THREE.Mesh(backNetGeo, netMat);
    backNet.position.set(0, GOAL_HEIGHT / 2, zBack);
    const backBase = new Float32Array(backNetGeo.attributes.position.array);

    // Roof + side nets
    const topNetGeo = trackGeo(new THREE.PlaneGeometry(GOAL_WIDTH, GOAL_DEPTH, 8, 4));
    const topNet = new THREE.Mesh(topNetGeo, netMat);
    topNet.rotation.x = -Math.PI / 2;
    topNet.position.set(0, GOAL_HEIGHT - 0.02, zLine + endSign * (GOAL_DEPTH / 2));

    const sideNetGeo = trackGeo(new THREE.PlaneGeometry(GOAL_DEPTH, GOAL_HEIGHT, 4, 6));
    const sideNetL = new THREE.Mesh(sideNetGeo, netMat);
    sideNetL.rotation.y = Math.PI / 2;
    sideNetL.position.set(-GOAL_WIDTH / 2, GOAL_HEIGHT / 2, zLine + endSign * (GOAL_DEPTH / 2));
    const sideNetR = sideNetL.clone();
    sideNetR.position.x = GOAL_WIDTH / 2;

    g.add(
      leftPost, rightPost, crossbar,
      backBar, groundBackBar, sideGroundL, sideGroundR,
      sideStL, sideStR, rearPostL, rearPostR,
      backNet, topNet, sideNetL, sideNetR,
    );
    return { g, backNetGeo, backBase };
  }

  const awayGoal = buildGoal(-1);
  const homeGoal = buildGoal(1);
  group.add(awayGoal.g, homeGoal.g);

  // Corner flags + corner pyrotechnic housings
  const cornerFlags: THREE.Mesh[] = [];
  const flagPoleGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 1.55, 8));
  const flagClothGeo = trackGeo(new THREE.PlaneGeometry(0.45, 0.3, 4, 2));
  flagClothGeo.translate(0.225, 0, 0);
  const flagMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.7, side: THREE.DoubleSide }));
  const pyroGeo = trackGeo(new THREE.BoxGeometry(0.5, 0.24, 0.5));
  const pyroMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1d2530, roughness: 0.45, metalness: 0.7 }));
  [
    [-PITCH_WIDTH / 2, -PITCH_LENGTH / 2],
    [PITCH_WIDTH / 2, -PITCH_LENGTH / 2],
    [-PITCH_WIDTH / 2, PITCH_LENGTH / 2],
    [PITCH_WIDTH / 2, PITCH_LENGTH / 2],
  ].forEach(([cx, cz]) => {
    const pole = new THREE.Mesh(flagPoleGeo, postMat);
    pole.position.set(cx, 0.775, cz);
    const cloth = new THREE.Mesh(flagClothGeo, flagMat);
    cloth.position.set(cx, 1.38, cz);
    const pyro = new THREE.Mesh(pyroGeo, pyroMat);
    pyro.position.set(cx + Math.sign(cx) * 2.1, 0.12, cz + Math.sign(cz) * 2.1);
    group.add(pole, cloth, pyro);
    cornerFlags.push(cloth);
  });

  // Broadcast camera tripods behind both goal lines
  const camBodyGeo = trackGeo(new THREE.BoxGeometry(0.48, 0.34, 0.72));
  const camLensGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 0.42, 10));
  const camLegGeo = trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 1.25, 6));
  [-1, 1].forEach((endSign) => {
    [-11.5, 11.5].forEach((cx) => {
      const rig = new THREE.Group();
      const head = new THREE.Mesh(camBodyGeo, pyroMat);
      head.position.y = 1.22;
      const lens = new THREE.Mesh(camLensGeo, postMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0, 1.22, -endSign * 0.48);
      for (let l = 0; l < 3; l++) {
        const ang = (l / 3) * Math.PI * 2;
        const leg = new THREE.Mesh(camLegGeo, pyroMat);
        leg.position.set(Math.sin(ang) * 0.22, 0.58, Math.cos(ang) * 0.22);
        leg.rotation.z = -Math.sin(ang) * 0.24;
        leg.rotation.x = Math.cos(ang) * 0.24;
        rig.add(leg);
      }
      rig.add(head, lens);
      rig.position.set(cx, 0, endSign * (PITCH_LENGTH / 2 + 3.4));
      group.add(rig);
    });
  });

  // Animated LED perimeter advertising boards
  const adTexture = trackTex(createAdBoardTexture(homeClub, awayClub, maxAniso));
  const adMat = trackMat(new THREE.MeshStandardMaterial({
    map: adTexture,
    emissiveMap: adTexture,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.58,
    roughness: 0.28,
    metalness: 0.22,
  }));
  const boardH = 1.08;
  const sideAdGeo = trackGeo(new THREE.BoxGeometry(0.35, boardH, PITCH_LENGTH + 8));
  const endAdGeo = trackGeo(new THREE.BoxGeometry(PITCH_WIDTH + 6, boardH, 0.35));

  const adLeft = new THREE.Mesh(sideAdGeo, adMat);
  adLeft.position.set(-PITCH_WIDTH / 2 - 4.2, boardH / 2, 0);
  const adRight = new THREE.Mesh(sideAdGeo, adMat);
  adRight.position.set(PITCH_WIDTH / 2 + 4.2, boardH / 2, 0);
  const adAway = new THREE.Mesh(endAdGeo, adMat);
  adAway.position.set(0, boardH / 2, -PITCH_LENGTH / 2 - 5.2);
  const adHome = new THREE.Mesh(endAdGeo, adMat);
  adHome.position.set(0, boardH / 2, PITCH_LENGTH / 2 + 5.2);
  group.add(adLeft, adRight, adAway, adHome);

  // Team Dugouts on the far sideline (X = -PITCH_WIDTH/2 - 6.6)
  const dugoutGlassMat = trackMat(new THREE.MeshPhysicalMaterial({
    color: 0xaad3f5,
    roughness: 0.12,
    metalness: 0.1,
    transparent: true,
    opacity: 0.38,
  }));
  const dugoutFrameMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1c2530, roughness: 0.38, metalness: 0.72 }));
  const dugBaseGeo = trackGeo(new THREE.BoxGeometry(2.5, 0.28, 9.6));
  const dugBackGeo = trackGeo(new THREE.BoxGeometry(0.16, 2.25, 9.6));
  const dugSideGeo = trackGeo(new THREE.BoxGeometry(2.4, 2.2, 0.14));
  const dugRoofGeo = trackGeo(new THREE.BoxGeometry(2.7, 0.14, 9.8));
  const dugSeatGeo = trackGeo(new THREE.BoxGeometry(0.68, 0.44, 8.6));
  [-11, 11].forEach((dz) => {
    const dug = new THREE.Group();
    const base = new THREE.Mesh(dugBaseGeo, dugoutFrameMat);
    base.position.y = 0.14;
    const back = new THREE.Mesh(dugBackGeo, dugoutGlassMat);
    back.position.set(-1.15, 1.25, 0);
    const sideN = new THREE.Mesh(dugSideGeo, dugoutGlassMat);
    sideN.position.set(0, 1.24, -4.73);
    const sideS = new THREE.Mesh(dugSideGeo, dugoutGlassMat);
    sideS.position.set(0, 1.24, 4.73);
    const roof = new THREE.Mesh(dugRoofGeo, dugoutFrameMat);
    roof.position.set(0.05, 2.4, 0);
    const seatMat = trackMat(new THREE.MeshStandardMaterial({
      color: dz < 0 ? homeClub.primaryColor : awayClub.primaryColor,
      roughness: 0.55,
    }));
    const seat = new THREE.Mesh(dugSeatGeo, seatMat);
    seat.position.set(-0.55, 0.5, 0);
    dug.add(base, back, sideN, sideS, roof, seat);
    dug.position.set(-PITCH_WIDTH / 2 - 6.6, 0, dz);
    group.add(dug);
  });

  // Grandstand Architectural Materials customized by selected StadiumSpec
  const concreteTex = trackTex(createStandConcreteTexture(maxAniso));
  const seatTex = trackTex(createSeatTierTexture(stadiumSpec.seatPrimary, stadiumSpec.seatSecondary, maxAniso));
  const skyboxTex = trackTex(createSkyboxGlassTexture(maxAniso));
  const roofTex = trackTex(createRoofUndersideTexture(maxAniso));

  const concreteMat = trackMat(new THREE.MeshStandardMaterial({
    map: concreteTex,
    color: new THREE.Color(stadiumSpec.concreteColor),
    roughness: 0.85,
    metalness: 0.08,
  }));
  const seatRiserMat = trackMat(new THREE.MeshStandardMaterial({
    map: seatTex,
    roughness: 0.72,
    metalness: 0.08,
  }));
  const fasciaMat = trackMat(new THREE.MeshStandardMaterial({
    color: new THREE.Color(stadiumSpec.fasciaColor),
    roughness: 0.44,
    metalness: 0.52,
  }));
  const steelTrussMat = trackMat(new THREE.MeshStandardMaterial({
    color: new THREE.Color(stadiumSpec.trussColor),
    roughness: 0.36,
    metalness: 0.78,
  }));
  const roofMat = trackMat(new THREE.MeshStandardMaterial({
    map: roofTex,
    color: new THREE.Color(stadiumSpec.roofColor),
    roughness: 0.42,
    metalness: 0.62,
    side: THREE.DoubleSide,
  }));
  const skyboxMat = trackMat(new THREE.MeshStandardMaterial({
    map: skyboxTex,
    emissiveMap: skyboxTex,
    emissive: new THREE.Color(0xffdfa8),
    emissiveIntensity: 0.55,
    roughness: 0.18,
    metalness: 0.35,
  }));
  const tunnelGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffd28a }));
  const tunnelFrameMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x161d26, roughness: 0.7 }));
  const ledRibbonMat = trackMat(new THREE.MeshStandardMaterial({
    color: new THREE.Color(stadiumSpec.ledColor),
    emissive: new THREE.Color(stadiumSpec.ledColor),
    emissiveIntensity: 0.95,
    roughness: 0.22,
  }));
  const roofLightBarMat = trackMat(new THREE.MeshBasicMaterial({ color: new THREE.Color(stadiumSpec.beamColor) }));
  const balustradeMat = trackMat(new THREE.MeshPhysicalMaterial({
    color: 0x9ec9eb,
    roughness: 0.12,
    metalness: 0.1,
    transparent: true,
    opacity: 0.34,
  }));

  const lowerRows = Math.max(4, Math.min(9, stadiumSpec.lowerTiers));
  const upperRows = Math.max(2, Math.min(9, stadiumSpec.upperTiers));
  const isSteepWall = stadiumSpec.standStyle === 'steep-wall';
  const isOpenOval = stadiumSpec.standStyle === 'open-oval';
  const isGableRoof = stadiumSpec.roofStyle === 'truss-gable' || stadiumSpec.roofStyle === 'festive-chalet';
  const isPartialRoof = stadiumSpec.roofStyle === 'partial-open';
  const isShellWrap = stadiumSpec.roofStyle === 'shell-wrap';
  const isFloatingRoof = stadiumSpec.roofStyle === 'floating-membrane';
  const isFestiveRoof = stadiumSpec.roofStyle === 'festive-chalet';

  const snowCapMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xf4f9ff,
    roughness: 0.7,
    metalness: 0.05,
  }));
  const garlandBulbMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffe082 }));
  const garlandRedMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  const shellWrapMat = trackMat(new THREE.MeshStandardMaterial({
    color: new THREE.Color(stadiumSpec.concreteColor),
    emissive: new THREE.Color(stadiumSpec.feature === 'luminous-ring' ? stadiumSpec.ledColor : '#000000'),
    emissiveIntensity: stadiumSpec.feature === 'luminous-ring' ? 0.38 : 0.0,
    roughness: 0.38,
    metalness: 0.42,
  }));

  const lowerStepY = isSteepWall ? 1.38 : 1.15;
  const lowerStepZ = isSteepWall ? 1.32 : 1.65;
  const upperBaseY = isSteepWall ? 2.0 + lowerRows * lowerStepY + 0.55 : 2.0 + lowerRows * lowerStepY + 2.55;
  const upperBaseZ = isSteepWall ? -(lowerRows * lowerStepZ + 0.5) : -(lowerRows * lowerStepZ + 1.05);
  const upperStepY = isSteepWall ? 1.48 : 1.28;
  const upperStepZ = isSteepWall ? 1.42 : 1.8;
  const standTopY = upperBaseY + upperRows * upperStepY + 2.2;
  const rearZ = Math.min(-21, upperBaseZ - upperRows * upperStepZ - 2.4);

  function addStand(w: number, d: number, px: number, pz: number, rotY: number, isCorner = false, isEndWall = false) {
    const sg = new THREE.Group();
    sg.position.set(px, 0, pz);
    sg.rotation.y = rotY;

    // Front wall plinth + glass safety balustrade
    const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 1.8, 1.25)), fasciaMat);
    plinth.position.set(0, 0.9, 0.4);
    sg.add(plinth);

    const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.65, 0.12)), balustradeMat);
    rail.position.set(0, 2.1, 0.85);
    sg.add(rail);

    // Lower tier stepped risers (variable tier count & steepness per stadium!)
    for (let t = 0; t < lowerRows; t++) {
      const riser = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, isSteepWall ? 1.56 : 1.32, isSteepWall ? 1.55 : 1.9)), seatRiserMat);
      riser.position.set(0, 2.0 + t * lowerStepY, -t * lowerStepZ);
      sg.add(riser);
    }

    // Vomitory entrance tunnels
    if (!isCorner && !(isSteepWall && isEndWall)) {
      const tunCount = Math.max(2, Math.floor(w / 24));
      for (let k = 0; k < tunCount; k++) {
        const tx = -w * 0.34 + (k / Math.max(1, tunCount - 1)) * (w * 0.68);
        const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.6, 2.35, 1.6)), tunnelFrameMat);
        frame.position.set(tx, 5.2, -3.9);
        const glow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.8, 1.75)), tunnelGlowMat);
        glow.position.set(tx, 5.05, -3.05);
        sg.add(frame, glow);
      }
    }

    // Mid-tier LED ribbon + skyboxes (skipped on steep unbroken Yellow Wall terrace!)
    const wallUnbroken = isSteepWall && isEndWall;
    const ribbonY = 2.0 + lowerRows * lowerStepY + 0.15;
    const ribbonZ = -(lowerRows * lowerStepZ) + 0.75;
    const ribbon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, wallUnbroken ? 0.42 : 0.68, 0.45)), ledRibbonMat);
    ribbon.position.set(0, wallUnbroken ? ribbonY - 0.15 : ribbonY, ribbonZ);
    sg.add(ribbon);

    if (!wallUnbroken) {
      const skybox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w - 0.6, 1.95, 1.8)), skyboxMat);
      skybox.position.set(0, ribbonY + 1.25, ribbonZ - 1.0);
      sg.add(skybox);
    }

    // Upper tier stepped risers (variable tier count!)
    for (let t = 0; t < upperRows; t++) {
      const riser = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, isSteepWall ? 1.62 : 1.48, isSteepWall ? 1.65 : 2.1)), seatRiserMat);
      riser.position.set(0, upperBaseY + t * upperStepY, upperBaseZ - t * upperStepZ);
      sg.add(riser);
    }

    // Exterior rear facade shell (custom material for Allianz cushion wrap / historic brick / chalet timber)
    const rearWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, standTopY, isShellWrap ? 2.4 : 1.8)), isShellWrap ? shellWrapMat : concreteMat);
    rearWall.position.set(0, standTopY / 2, rearZ);
    sg.add(rearWall);

    // Roof architecture tailored per RoofStyle!
    const roofDepth = isPartialRoof ? d * 0.64 : isOpenOval ? d * 0.72 : d + 4.5;
    const roofCenterZ = rearZ + roofDepth * 0.46;
    const roofLipZ = roofCenterZ + roofDepth * 0.5;
    const roofY = standTopY + 0.6;

    if (isFestiveRoof) {
      // Pitched snow-draped alpine/North Pole roof + warm golden holiday lights!
      const pitched = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 2.6, 0.9, roofDepth * 0.96)), roofMat);
      pitched.position.set(0, roofY + 0.8, roofCenterZ);
      pitched.rotation.x = 0.24;
      sg.add(pitched);

      const snowBlanket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 2.9, 0.45, roofDepth * 0.92)), snowCapMat);
      snowBlanket.position.set(0, roofY + 1.38, roofCenterZ);
      snowBlanket.rotation.x = 0.24;
      sg.add(snowBlanket);

      // Festive string lights hanging cleanly along the front roof lip
      const bulbCount = Math.max(4, Math.floor(w / 4.2));
      for (let b = 0; b <= bulbCount; b++) {
        const bx = -w * 0.46 + (b / bulbCount) * (w * 0.92);
        const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.28, 6, 6)), b % 2 === 0 ? garlandBulbMat : garlandRedMat);
        bulb.position.set(bx, roofY - 1.55, roofLipZ - 0.6);
        sg.add(bulb);
      }
    } else if (isGableRoof) {
      // Classic angled steel-truss gable roof (Anfield, Old Trafford, San Siro, Signal Iduna)
      const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 2.4, 0.78, roofDepth)), roofMat);
      roof.position.set(0, roofY + 0.25, roofCenterZ);
      roof.rotation.x = 0.14;
      sg.add(roof);

      const trussBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 2.5, 1.35, 0.72)), steelTrussMat);
      trussBeam.position.set(0, roofY - 1.15, roofLipZ);
      sg.add(trussBeam);
    } else if (isFloatingRoof) {
      // Thin white membrane tension canopy with sleek rim
      const membrane = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 2.0, 0.36, roofDepth)), roofMat);
      membrane.position.set(0, roofY, roofCenterZ);
      membrane.rotation.x = 0.04;
      sg.add(membrane);

      const slimEdge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 2.0, 0.42, 0.42)), ledRibbonMat);
      slimEdge.position.set(0, roofY - 0.28, roofLipZ);
      sg.add(slimEdge);
    } else if (isPartialRoof && isCorner) {
      // Open-air sunlit corners on partial-open bowls!
      const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 1.0, 0.6, 2.2)), fasciaMat);
      cap.position.set(0, standTopY, rearZ + 0.8);
      sg.add(cap);
    } else {
      const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 2.2, 0.72, roofDepth)), roofMat);
      roof.position.set(0, roofY, roofCenterZ);
      roof.rotation.x = 0.085;
      sg.add(roof);

      const roofEdge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 2.2, 0.85, 0.55)), fasciaMat);
      roofEdge.position.set(0, roofY - 0.85, roofLipZ);
      sg.add(roofEdge);
    }

    // Shell wrap glowing upper ribbon louver (Bernabéu, Allianz, Parc, Lusail)
    if (isShellWrap && !isCorner) {
      const wrapCount = 3;
      for (let i = 0; i < wrapCount; i++) {
        const ly = standTopY * 0.35 + i * (standTopY * 0.26);
        const band = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.6, 0.48, 0.55)), i === 1 ? ledRibbonMat : steelTrussMat);
        band.position.set(0, ly, rearZ - 1.35);
        sg.add(band);
      }
    }

    // Roof-mounted linear stadium LED light strip underside
    if (!(isPartialRoof && isCorner)) {
      const strip = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(w * 0.92, 0.24, 0.42)),
        roofLightBarMat,
      );
      strip.position.set(0, roofY - 1.25, roofLipZ - 2.6);
      sg.add(strip);
    }

    // Vertical structural steel columns & roof trusses
    const colCount = Math.max(isCorner ? 2 : 4, Math.floor(w / 16));
    for (let c = 0; c <= colCount; c++) {
      const cx = -w / 2 + (c / colCount) * w;
      const col = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, standTopY + 0.4, 0.92)), steelTrussMat);
      col.position.set(cx, (standTopY + 0.4) / 2, rearZ + 0.9);
      sg.add(col);

      if (!(isPartialRoof && isCorner)) {
        const beam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, isGableRoof ? 1.15 : 0.78, roofDepth * 0.92)), steelTrussMat);
        beam.position.set(cx, roofY - 0.55, roofCenterZ);
        beam.rotation.x = isFestiveRoof ? 0.24 : isGableRoof ? 0.14 : 0.085;
        sg.add(beam);
      }
    }

    group.add(sg);
  }

  // Far sideline & both end grandstands (flag away end for steep-wall iconic Yellow Wall / Bombonera!)
  addStand(PITCH_LENGTH + 20, 26, -PITCH_WIDTH / 2 - 11, 0, Math.PI / 2, false, false);
  addStand(PITCH_WIDTH + 22, 26, 0, -PITCH_LENGTH / 2 - 11, 0, false, true);
  addStand(PITCH_WIDTH + 22, 26, 0, PITCH_LENGTH / 2 + 11, Math.PI, false, false);

  // Corner bowl stands
  const cornerDefs: Array<[number, number, number]> = [
    [-PITCH_WIDTH / 2 - 12.5, -PITCH_LENGTH / 2 - 12.5, Math.PI * 0.25],
    [PITCH_WIDTH / 2 + 12.5, -PITCH_LENGTH / 2 - 12.5, -Math.PI * 0.25],
    [-PITCH_WIDTH / 2 - 12.5, PITCH_LENGTH / 2 + 12.5, Math.PI * 0.75],
    [PITCH_WIDTH / 2 + 12.5, PITCH_LENGTH / 2 + 12.5, -Math.PI * 0.75],
  ];
  cornerDefs.forEach(([cx, cz, ry]) => {
    addStand(22, 26, cx, cz, ry, true, false);
  });

  // FIXED Near-side low terraced press-wall & glass balustrade (runs along the Z axis safely behind adRight)
  const nearGroup = new THREE.Group();
  const nearLen = PITCH_LENGTH + 20;
  const nearBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 1.5, nearLen)), concreteMat);
  nearBase.position.set(PITCH_WIDTH / 2 + 10.6, 0.75, 0);
  const nearCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 0.26, nearLen)), fasciaMat);
  nearCap.position.set(PITCH_WIDTH / 2 + 10.6, 1.62, 0);
  const nearTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.24, nearLen)), ledRibbonMat);
  nearTrim.position.set(PITCH_WIDTH / 2 + 8.45, 1.55, 0);
  const nearRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.65, nearLen)), balustradeMat);
  nearRail.position.set(PITCH_WIDTH / 2 + 8.6, 2.05, 0);
  nearGroup.add(nearBase, nearCap, nearTrim, nearRail);
  group.add(nearGroup);

  // Giant Jumbotron Scoreboard scaled to standTopY above Away Stand
  const sbY = Math.max(15.5, standTopY - 4.2);
  const sbCanvas = document.createElement('canvas');
  sbCanvas.width = 512;
  sbCanvas.height = 160;
  const sbTex = trackTex(new THREE.CanvasTexture(sbCanvas));
  sbTex.colorSpace = THREE.SRGBColorSpace;

  const sbFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(20.6, 6.8, 0.85)), fasciaMat);
  sbFrame.position.set(0, sbY, -PITCH_LENGTH / 2 + rearZ + 1.8);
  const sbScreen = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(19.4, 5.6)),
    trackMat(new THREE.MeshBasicMaterial({ map: sbTex })),
  );
  sbScreen.position.set(0, sbY, -PITCH_LENGTH / 2 + rearZ + 2.3);
  group.add(sbFrame, sbScreen);

  const updateScoreboard = (
    homeCode: string,
    awayCode: string,
    homeScore: number,
    awayScore: number,
    clockMin: number,
  ) => {
    const ctx = sbCanvas.getContext('2d')!;
    ctx.fillStyle = '#070b10';
    ctx.fillRect(0, 0, 512, 160);
    ctx.fillStyle = stadiumSpec.ledColor;
    ctx.fillRect(0, 0, 512, 8);
    ctx.fillRect(0, 152, 512, 8);

    ctx.font = '800 54px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e6eef5';
    ctx.fillText(homeCode, 108, 84);
    ctx.fillText(awayCode, 404, 84);

    ctx.fillStyle = stadiumSpec.ledColor;
    ctx.font = '800 72px "Barlow Condensed", sans-serif';
    ctx.fillText(`${homeScore} - ${awayScore}`, 256, 74);

    ctx.fillStyle = '#9aa8b6';
    ctx.font = '600 28px "JetBrains Mono", monospace';
    ctx.fillText(`${Math.min(90, Math.floor(clockMin))}'`, 256, 128);
    sbTex.needsUpdate = true;
  };
  updateScoreboard(homeClub.code, awayClub.code, 0, 0, 0);

  // Helper to build a festive decorated Christmas pine tree
  const addHolidayTree = (tx: number, tz: number, scale = 1.0) => {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.7, 3.0, 8)), trackMat(new THREE.MeshStandardMaterial({ color: 0x4b321d, roughness: 0.9 })));
    trunk.position.y = 1.5;
    tree.add(trunk);
    const pineMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.8 }));
    [
      { y: 5.0, r: 4.0, h: 5.4 },
      { y: 8.2, r: 3.1, h: 4.6 },
      { y: 11.0, r: 2.1, h: 4.0 },
    ].forEach((tier, idx) => {
      const cone = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(tier.r, tier.h, 8)), pineMat);
      cone.position.y = tier.y;
      tree.add(cone);
      const snowRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(tier.r * 0.76, 0.16, 6, 12)), snowCapMat);
      snowRim.rotation.x = Math.PI / 2;
      snowRim.position.y = tier.y - tier.h * 0.34;
      tree.add(snowRim);
      // Glowing baubles
      for (let b = 0; b < 6; b++) {
        const ba = (b / 6) * Math.PI * 2 + idx * 0.6;
        const orb = new THREE.Mesh(
          trackGeo(new THREE.SphereGeometry(0.28, 6, 6)),
          b % 3 === 0 ? garlandRedMat : b % 3 === 1 ? garlandBulbMat : trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 })),
        );
        orb.position.set(Math.cos(ba) * tier.r * 0.78, tier.y - tier.h * 0.25, Math.sin(ba) * tier.r * 0.78);
        tree.add(orb);
      }
    });
    const star = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.85, 0)), trackMat(new THREE.MeshBasicMaterial({ color: 0xfde047 })));
    star.position.y = 13.5;
    tree.add(star);
    tree.scale.setScalar(scale);
    tree.position.set(tx, 0, tz);
    group.add(tree);
  };

  // Signature 3D Stadium Landmark Features (big, bold, unmistakable from lobby camera!)
  if (stadiumSpec.feature === 'arch') {
    // Wembley soaring steel arch + suspension cables
    const archGeo = trackGeo(new THREE.TorusGeometry(62, 1.55, 12, 48, Math.PI));
    const archMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xdbeafe,
      emissiveIntensity: 0.55,
      metalness: 0.85,
      roughness: 0.18,
    }));
    const arch = new THREE.Mesh(archGeo, archMat);
    arch.rotation.y = Math.PI / 2;
    arch.rotation.x = 0.2;
    arch.position.set(-PITCH_WIDTH / 2 - 22, 18, 0);
    group.add(arch);

    const cableMat = trackMat(new THREE.LineBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.65 }));
    for (let i = -4; i <= 4; i++) {
      const a = Math.PI * 0.5 + i * 0.22;
      const pts = [
        new THREE.Vector3(-PITCH_WIDTH / 2 - 22 + Math.cos(a) * 62 * 0.2, 18 + Math.sin(a) * 62, Math.cos(a) * 62),
        new THREE.Vector3(-PITCH_WIDTH / 2 - 11, standTopY, i * 11),
      ];
      group.add(new THREE.Line(trackGeo(new THREE.BufferGeometry().setFromPoints(pts)), cableMat));
    }
  } else if (stadiumSpec.feature === 'luminous-ring') {
    // Allianz / Mumbai bold glowing double luminous outer halo rings
    const ringGeo = trackGeo(new THREE.TorusGeometry(70, 2.3, 12, 48));
    const ringMat = trackMat(new THREE.MeshBasicMaterial({
      color: new THREE.Color(stadiumSpec.ledColor),
      transparent: true,
      opacity: 0.72,
    }));
    const ringA = new THREE.Mesh(ringGeo, ringMat);
    ringA.rotation.x = Math.PI / 2;
    ringA.position.y = standTopY * 0.52;
    const ringB = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(68, 1.4, 10, 48)), ringMat);
    ringB.rotation.x = Math.PI / 2;
    ringB.position.y = standTopY + 1.2;
    group.add(ringA, ringB);
  } else if (stadiumSpec.feature === 'corner-towers') {
    // Monumental San Siro cylindrical towers with ribbed spiral rings + iconic crimson overhead box girders!
    const towerGeo = trackGeo(new THREE.CylinderGeometry(4.1, 4.7, standTopY + 12, 14));
    const ribGeo = trackGeo(new THREE.TorusGeometry(4.65, 0.35, 6, 16));
    const girderMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.32, metalness: 0.75 }));
    const towerCoords: Array<[number, number]> = [
      [-PITCH_WIDTH / 2 - 25, -PITCH_LENGTH / 2 - 25],
      [PITCH_WIDTH / 2 + 25, -PITCH_LENGTH / 2 - 25],
      [-PITCH_WIDTH / 2 - 25, PITCH_LENGTH / 2 + 25],
      [PITCH_WIDTH / 2 + 25, PITCH_LENGTH / 2 + 25],
    ];
    towerCoords.forEach(([tx, tz]) => {
      const tw = new THREE.Mesh(towerGeo, concreteMat);
      tw.position.set(tx, (standTopY + 12) / 2, tz);
      group.add(tw);
      for (let r = 0; r < 5; r++) {
        const rib = new THREE.Mesh(ribGeo, girderMat);
        rib.rotation.x = Math.PI / 2;
        rib.position.set(tx, 6 + r * 6.5, tz);
        group.add(rib);
      }
    });
    // Overhead iconic crimson roof truss girders bridging between the 4 corner towers
    const sideGirder = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.6, 2.2, PITCH_LENGTH + 50)), girderMat);
    sideGirder.position.set(-PITCH_WIDTH / 2 - 24, standTopY + 4.8, 0);
    const endGirderN = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(PITCH_WIDTH + 50, 2.2, 1.6)), girderMat);
    endGirderN.position.set(0, standTopY + 4.8, -PITCH_LENGTH / 2 - 24);
    const endGirderS = endGirderN.clone();
    endGirderS.position.z = PITCH_LENGTH / 2 + 24;
    group.add(sideGirder, endGirderN, endGirderS);
  } else if (stadiumSpec.feature === 'golden-crown') {
    // Lusail golden sculpted halo crown + faceted golden spire finials
    const crownMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0x92400e,
      emissiveIntensity: 0.65,
      metalness: 0.92,
      roughness: 0.2,
    }));
    const crown = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(69, 2.1, 10, 32)), crownMat);
    crown.rotation.x = Math.PI / 2;
    crown.position.y = standTopY + 1.8;
    group.add(crown);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const finial = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.8, 6.2, 4)), crownMat);
      finial.position.set(Math.cos(a) * 69, standTopY + 4.5, Math.sin(a) * 69);
      group.add(finial);
    }
  } else if (stadiumSpec.feature === 'yellow-wall') {
    // Signal Iduna / Bombonera bold vertical terrace accent towers framing the steep iconic wall!
    const pillarMat = trackMat(new THREE.MeshStandardMaterial({
      color: new THREE.Color(stadiumSpec.ledColor),
      emissive: new THREE.Color(stadiumSpec.ledColor),
      emissiveIntensity: 0.32,
      roughness: 0.35,
      metalness: 0.5,
    }));
    [-PITCH_WIDTH / 2 - 8, PITCH_WIDTH / 2 + 8].forEach((px) => {
      const pillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, standTopY + 6, 2.6)), pillarMat);
      pillar.position.set(px, (standTopY + 6) / 2, -PITCH_LENGTH / 2 - 14);
      group.add(pillar);
    });
    const banner = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(PITCH_WIDTH + 18, 2.2, 1.4)), pillarMat);
    banner.position.set(0, standTopY + 2.4, -PITCH_LENGTH / 2 - 15);
    group.add(banner);
  } else if (stadiumSpec.feature === 'roof-halo') {
    const haloGeo = trackGeo(new THREE.TorusGeometry(68, 0.9, 8, 48));
    const haloMat = trackMat(new THREE.MeshBasicMaterial({ color: new THREE.Color(stadiumSpec.ledColor) }));
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = standTopY + 1.4;
    group.add(halo);
  } else if (stadiumSpec.feature === 'christmas-wonderland') {
    // Aurora North Pole Arena: two giant lit Christmas trees + festive goal-end snowflake crown!
    addHolidayTree(-PITCH_WIDTH / 2 - 4, -PITCH_LENGTH / 2 - 8.5, 1.15);
    addHolidayTree(PITCH_WIDTH / 2 + 4, -PITCH_LENGTH / 2 - 8.5, 1.15);
    addHolidayTree(-PITCH_WIDTH / 2 - 9, 14, 0.9);
    const crownHalo = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(68, 0.9, 8, 48)), garlandBulbMat);
    crownHalo.rotation.x = Math.PI / 2;
    crownHalo.position.y = standTopY + 1.8;
    group.add(crownHalo);
    // Decorative snowdrifts along the apron corners
    const driftMat = snowCapMat;
    [
      [-PITCH_WIDTH / 2 - 7, -PITCH_LENGTH / 2 - 5],
      [PITCH_WIDTH / 2 + 7, -PITCH_LENGTH / 2 - 5],
      [-PITCH_WIDTH / 2 - 7, PITCH_LENGTH / 2 + 5],
    ].forEach(([dx, dz]) => {
      const drift = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(4.2, 10, 6)), driftMat);
      drift.scale.set(1.3, 0.35, 1.0);
      drift.position.set(dx, 0.0, dz);
      group.add(drift);
    });
  } else if (stadiumSpec.feature === 'alpine-chalet') {
    // St. Moritz Alpine Bowl: Swiss chalet lodge gables + frosted pine trees
    addHolidayTree(-PITCH_WIDTH / 2 - 5, -PITCH_LENGTH / 2 - 8.5, 1.0);
    addHolidayTree(PITCH_WIDTH / 2 + 5, -PITCH_LENGTH / 2 - 8.5, 1.0);
    const timberMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.85 }));
    const lodgeBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(24, 9, 5)), timberMat);
    lodgeBase.position.set(0, standTopY + 3.5, -PITCH_LENGTH / 2 + rearZ - 2.0);
    const lodgeRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(16, 6.5, 4)), snowCapMat);
    lodgeRoof.rotation.y = Math.PI / 4;
    lodgeRoof.scale.set(1.2, 1, 0.48);
    lodgeRoof.position.set(0, standTopY + 11.2, -PITCH_LENGTH / 2 + rearZ - 2.0);
    group.add(lodgeBase, lodgeRoof);
  }

  // Floodlight System tailored per stadiumSpec.floodlightStyle!
  const lightBeams: THREE.Mesh[] = [];
  const towerMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x354252, roughness: 0.38, metalness: 0.78 }));
  const lampGridTex = trackTex(createFloodlightGridTexture());
  const lampMat = trackMat(new THREE.MeshBasicMaterial({ map: lampGridTex }));
  const beamMat = trackMat(new THREE.MeshBasicMaterial({
    color: new THREE.Color(stadiumSpec.beamColor),
    transparent: true,
    opacity: 0.036,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  }));

  const pylonCoords: Array<[number, number]> = [
    [-PITCH_WIDTH / 2 - 26, -PITCH_LENGTH / 2 - 26],
    [PITCH_WIDTH / 2 + 26, -PITCH_LENGTH / 2 - 26],
    [-PITCH_WIDTH / 2 - 26, PITCH_LENGTH / 2 + 26],
    [PITCH_WIDTH / 2 + 26, PITCH_LENGTH / 2 + 26],
  ];

  const pylonBeamGeo = trackGeo(new THREE.ConeGeometry(11.5, 42, 14, 1, true));

  if (stadiumSpec.floodlightStyle === 'corner-pylons') {
    const pylonPoleGeo = trackGeo(new THREE.CylinderGeometry(0.55, 1.25, 38, 10));
    const pylonBaseGeo = trackGeo(new THREE.CylinderGeometry(1.8, 2.2, 2.2, 8));
    const pylonHeadGeo = trackGeo(new THREE.BoxGeometry(10.2, 4.9, 1.35));
    const pylonBankGeo = trackGeo(new THREE.PlaneGeometry(9.2, 4.1));
    pylonCoords.forEach(([tx, tz]) => {
      const pylon = new THREE.Group();
      const base = new THREE.Mesh(pylonBaseGeo, concreteMat);
      base.position.y = 1.1;
      const pole = new THREE.Mesh(pylonPoleGeo, towerMat);
      pole.position.y = 19;
      const head = new THREE.Mesh(pylonHeadGeo, towerMat);
      head.position.y = 37.5;
      const bank = new THREE.Mesh(pylonBankGeo, lampMat);
      bank.position.set(0, 37.5, 0.72);
      const beam = new THREE.Mesh(pylonBeamGeo, beamMat);
      beam.position.set(0, 18.5, 16);
      beam.rotation.x = -0.68;
      lightBeams.push(beam);
      pylon.add(base, pole, head, bank, beam);
      pylon.position.set(tx, 0, tz);
      pylon.lookAt(0, 8, 0);
      group.add(pylon);
    });
  } else if (stadiumSpec.floodlightStyle === 'cantilever-bars') {
    const armGeo = trackGeo(new THREE.BoxGeometry(1.4, 24, 1.4));
    const barGeo = trackGeo(new THREE.BoxGeometry(14.5, 2.2, 1.1));
    const bankGeo = trackGeo(new THREE.PlaneGeometry(13.6, 1.7));
    pylonCoords.forEach(([tx, tz]) => {
      const pylon = new THREE.Group();
      const arm = new THREE.Mesh(armGeo, steelTrussMat);
      arm.position.set(0, standTopY + 7.5, -2.5);
      arm.rotation.x = 0.25;
      const bar = new THREE.Mesh(barGeo, towerMat);
      bar.position.set(0, standTopY + 17.5, 1.5);
      const bank = new THREE.Mesh(bankGeo, lampMat);
      bank.position.set(0, standTopY + 17.5, 2.15);
      const beam = new THREE.Mesh(pylonBeamGeo, beamMat);
      beam.position.set(0, standTopY * 0.65, 17);
      beam.rotation.x = -0.72;
      lightBeams.push(beam);
      pylon.add(arm, bar, bank, beam);
      pylon.position.set(tx, 0, tz);
      pylon.lookAt(0, 6, 0);
      group.add(pylon);
    });
  } else {
    // Modern roof-ring stadium: continuous LED projector pods mounted around the stands (no towers!)
    const podGeo = trackGeo(new THREE.BoxGeometry(8.5, 1.3, 1.2));
    const podBankGeo = trackGeo(new THREE.PlaneGeometry(7.8, 0.9));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const px = Math.cos(a) * 44;
      const pz = Math.sin(a) * 52;
      const pod = new THREE.Group();
      const housing = new THREE.Mesh(podGeo, towerMat);
      const bank = new THREE.Mesh(podBankGeo, lampMat);
      bank.position.z = 0.68;
      pod.add(housing, bank);
      if (i % 2 === 0) {
        const beam = new THREE.Mesh(pylonBeamGeo, beamMat);
        beam.position.set(0, -14, 13);
        beam.rotation.x = -0.66;
        lightBeams.push(beam);
        pod.add(beam);
      }
      pod.position.set(px, standTopY + 0.2, pz);
      pod.lookAt(0, 4, 0);
      group.add(pod);
    }
  }

  // InstancedMesh Crowd synced exactly to each stadium's tier count & steepness!
  const totalRows = lowerRows + upperRows;
  const crowdPositions: Array<{ x: number; y: number; z: number; col: THREE.Color }> = [];
  const cHome = new THREE.Color(homeClub.primaryColor);
  const cHome2 = new THREE.Color(homeClub.secondaryColor);
  const cAway = new THREE.Color(awayClub.primaryColor);
  const cNeutral1 = new THREE.Color('#2c3948');
  const cNeutral2 = new THREE.Color('#475569');
  const cWarm = new THREE.Color('#e3c9ab');
  const cSeat = new THREE.Color(stadiumSpec.seatPrimary);

  const pushSeat = (x: number, y: number, z: number, isAwayZone: boolean) => {
    const r = Math.random();
    let col = cNeutral1;
    if (isAwayZone && r < 0.62) col = cAway;
    else if (!isAwayZone && r < 0.36) col = cSeat;
    else if (!isAwayZone && r < 0.60) col = cHome;
    else if (!isAwayZone && r < 0.72) col = cHome2;
    else if (r < 0.85) col = cWarm;
    else col = cNeutral2;
    crowdPositions.push({ x, y, z, col: col.clone().offsetHSL(0, 0, (Math.random() - 0.5) * 0.14) });
  };

  // Far sideline crowd
  for (let row = 0; row < totalRows; row++) {
    const isUpper = row >= lowerRows;
    const t = isUpper ? row - lowerRows : row;
    const y = isUpper ? upperBaseY + 1.2 + t * upperStepY : 3.2 + t * lowerStepY;
    const x = -PITCH_WIDTH / 2 - 11 - (isUpper ? -upperBaseZ + t * upperStepZ : t * lowerStepZ);
    for (let z = -PITCH_LENGTH / 2 - 7; z <= PITCH_LENGTH / 2 + 7; z += 1.75) {
      if (Math.random() > 0.16) {
        pushSeat(x + (Math.random() - 0.5) * 0.35, y, z + (Math.random() - 0.5) * 0.35, false);
      }
    }
  }

  // Both end stands
  [-1, 1].forEach((endSign) => {
    for (let row = 0; row < totalRows; row++) {
      const isUpper = row >= lowerRows;
      const t = isUpper ? row - lowerRows : row;
      const y = isUpper ? upperBaseY + 1.2 + t * upperStepY : 3.2 + t * lowerStepY;
      const z = endSign * (PITCH_LENGTH / 2 + 11 + (isUpper ? -upperBaseZ + t * upperStepZ : t * lowerStepZ));
      for (let x = -PITCH_WIDTH / 2 - 8; x <= PITCH_WIDTH / 2 + 8; x += 1.75) {
        if (Math.random() > 0.16) {
          pushSeat(x + (Math.random() - 0.5) * 0.35, y, z + (Math.random() - 0.5) * 0.35, endSign === -1 && Math.abs(x) < 16);
        }
      }
    }
  });

  // Corner bowl crowd
  cornerDefs.forEach(([cx, cz, ry], cIdx) => {
    const cosR = Math.cos(ry);
    const sinR = Math.sin(ry);
    for (let row = 0; row < totalRows; row++) {
      const isUpper = row >= lowerRows;
      const t = isUpper ? row - lowerRows : row;
      const ly = isUpper ? upperBaseY + 1.2 + t * upperStepY : 3.2 + t * lowerStepY;
      const lz = -(isUpper ? -upperBaseZ + t * upperStepZ : t * lowerStepZ);
      for (let lx = -9.5; lx <= 9.5; lx += 2.2) {
        if (Math.random() > 0.22) {
          const wx = cx + lx * cosR + lz * sinR;
          const wz = cz - lx * sinR + lz * cosR;
          pushSeat(wx, ly, wz, cIdx < 2 && Math.random() > 0.55);
        }
      }
    }
  });

  const specGeo = trackGeo(new THREE.BoxGeometry(0.62, 1.02, 0.52));
  const specMat = trackMat(new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0.04 }));
  const crowdMesh = new THREE.InstancedMesh(specGeo, specMat, crowdPositions.length);
  const crowdBaseY = new Float32Array(crowdPositions.length);
  const crowdSeeds = new Float32Array(crowdPositions.length);
  const dummy = new THREE.Object3D();

  crowdPositions.forEach((p, idx) => {
    crowdBaseY[idx] = p.y;
    crowdSeeds[idx] = Math.random() * Math.PI * 2;
    dummy.position.set(p.x, p.y, p.z);
    const sc = 0.84 + Math.random() * 0.28;
    dummy.scale.set(sc, sc, sc);
    dummy.rotation.y = Math.atan2(-p.x, -p.z);
    dummy.updateMatrix();
    crowdMesh.setMatrixAt(idx, dummy.matrix);
    crowdMesh.setColorAt(idx, p.col);
  });
  crowdMesh.instanceMatrix.needsUpdate = true;
  if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
  crowdMesh.computeBoundingSphere();
  group.add(crowdMesh);

  const netRippleAway = { strength: 0, x: 0, y: 1.2 };
  const netRippleHome = { strength: 0, x: 0, y: 1.2 };

  const _tmpMat = new THREE.Matrix4();
  const _tmpPos = new THREE.Vector3();
  const _tmpQuat = new THREE.Quaternion();
  const _tmpScale = new THREE.Vector3();

  // Dynamic weather/lighting switcher
  const applyWeather = (wMode: WeatherMode, r: THREE.WebGLRenderer, s: THREE.Scene) => {
    skyMat.map?.dispose();
    skyMat.map = createSkyGradientTexture(wMode);
    skyMat.needsUpdate = true;

    pitchTextures.colorMap.dispose();
    pitchTextures.roughMap.dispose();
    pitchTextures.bumpMap.dispose();
    pitchTextures = createPitchTextures(maxAniso, wMode === 'rain', stadiumSpec);
    pitchMat.map = pitchTextures.colorMap;
    pitchMat.roughnessMap = pitchTextures.roughMap;
    pitchMat.bumpMap = pitchTextures.bumpMap;
    pitchMat.bumpScale = wMode === 'rain' ? 0.036 : 0.056;
    pitchMat.roughness = wMode === 'rain' ? 0.24 : 0.82;
    pitchMat.metalness = wMode === 'rain' ? 0.2 : 0.02;
    pitchMat.clearcoat = wMode === 'rain' ? 0.55 : 0.0;
    pitchMat.clearcoatRoughness = wMode === 'rain' ? 0.22 : 0.8;
    pitchMat.needsUpdate = true;

    envIsNight = wMode === 'night';
    envIsRain = wMode === 'rain';

    if (wMode === 'day') {
      s.background = new THREE.Color(0x6da9e3);
      s.fog = new THREE.FogExp2(0xbfd9ef, 0.0018);
      r.toneMappingExposure = 1.06;
      beamMat.opacity = 0.0;
      skyboxMat.emissiveIntensity = 0.1;
      envSunDir.set(0.42, 0.84, 0.32).normalize();
      envSkyCol.setHex(0x3a82cc);
      envHorizonCol.setHex(0xd4e8f7);
    } else if (wMode === 'golden') {
      s.background = new THREE.Color(0x526580);
      s.fog = new THREE.FogExp2(0xc48b64, 0.0028);
      r.toneMappingExposure = 1.1;
      beamMat.opacity = 0.01;
      skyboxMat.emissiveIntensity = 0.32;
      envSunDir.set(0.75, 0.26, -0.45).normalize();
      envSkyCol.setHex(0x3d5c8a);
      envHorizonCol.setHex(0xeda46e);
    } else if (wMode === 'rain') {
      s.background = new THREE.Color(0x18232f);
      s.fog = new THREE.FogExp2(0x212f3d, 0.0026);
      r.toneMappingExposure = 1.08;
      beamMat.opacity = 0.028;
      skyboxMat.emissiveIntensity = 0.65;
      envSunDir.set(0.3, 0.7, 0.25).normalize();
      envSkyCol.setHex(0x1a2634);
      envHorizonCol.setHex(0x354659);
    } else if (wMode === 'snow') {
      s.background = new THREE.Color(0x152c44);
      s.fog = new THREE.FogExp2(0x2c4b68, 0.0024);
      r.toneMappingExposure = 1.18;
      beamMat.opacity = 0.026;
      skyboxMat.emissiveIntensity = 0.68;
      envSunDir.set(0.38, 0.66, 0.34).normalize();
      envSkyCol.setHex(0x1b3c59);
      envHorizonCol.setHex(0x7ca2c4);
    } else {
      s.background = new THREE.Color(0x0b1628);
      s.fog = new THREE.FogExp2(0x112034, 0.0017);
      r.toneMappingExposure = 1.14;
      beamMat.opacity = 0.018;
      skyboxMat.emissiveIntensity = 0.6;
      envSunDir.set(0.4, 0.72, 0.35).normalize();
      envSkyCol.setHex(0x0c1b33);
      envHorizonCol.setHex(0x243b5c);
    }
  };

  const setEnvironmentState = (
    sunDir: THREE.Vector3,
    skyColor: THREE.Color,
    horizonColor: THREE.Color,
    isNight: boolean,
    isRain: boolean,
  ) => {
    envSunDir.copy(sunDir).normalize();
    envSkyCol.copy(skyColor);
    envHorizonCol.copy(horizonColor);
    envIsNight = isNight;
    envIsRain = isRain;
    beamMat.opacity = isRain ? 0.028 : isNight ? 0.018 : 0.004;
    skyboxMat.emissiveIntensity = isNight ? 0.65 : isRain ? 0.68 : 0.14;
  };

  const setAtmosphereDetail = (scale: number) => {
    worldEnv.setDetailScale(scale);
  };

  const deformNet = (geo: THREE.BufferGeometry, base: Float32Array, ripple: { strength: number; x: number; y: number }, endSign: number, time: number, dt: number) => {
    if (ripple.strength <= 0.01) return;
    ripple.strength = Math.max(0, ripple.strength - dt * 1.4);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    for (let i = 0; i < pos.count; i++) {
      const bx = base[i * 3];
      const by = base[i * 3 + 1];
      const bz = base[i * 3 + 2];
      const edgeX = 1 - Math.pow(Math.abs(bx) / (GOAL_WIDTH / 2), 2.5);
      const edgeY = 1 - Math.pow(Math.abs(by) / (GOAL_HEIGHT / 2), 2.5);
      const pin = Math.max(0, edgeX * edgeY);
      const dist = Math.hypot(bx - ripple.x, by - (ripple.y - GOAL_HEIGHT / 2));
      const bulge = Math.exp(-dist * 0.45) * ripple.strength * 1.15 * (0.65 + 0.35 * Math.sin(time * 24 - dist * 2));
      arr[i * 3 + 2] = bz + endSign * bulge * pin;
    }
    pos.needsUpdate = true;
  };

  const updateVisuals = (time: number, dt: number, crowdExcitement: number) => {
    adTexture.offset.x = (time * 0.045) % 1;
    worldEnv.update(time, envSunDir, envSkyCol, envHorizonCol, envIsNight, envIsRain);

    cornerFlags.forEach((flag, idx) => {
      const pos = flag.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        pos.setZ(i, Math.sin(time * 7 + vx * 6 + idx) * (vx * 0.16));
      }
      pos.needsUpdate = true;
    });

    deformNet(awayGoal.backNetGeo, awayGoal.backBase, netRippleAway, -1, time, dt);
    deformNet(homeGoal.backNetGeo, homeGoal.backBase, netRippleHome, 1, time, dt);

    if (crowdExcitement > 0.15) {
      const jumpAmp = crowdExcitement * 0.56;
      for (let i = 0; i < crowdPositions.length; i += 2) {
        crowdMesh.getMatrixAt(i, _tmpMat);
        _tmpMat.decompose(_tmpPos, _tmpQuat, _tmpScale);
        _tmpPos.y = crowdBaseY[i] + Math.abs(Math.sin(time * 8 + crowdSeeds[i])) * jumpAmp;
        _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
        crowdMesh.setMatrixAt(i, _tmpMat);
      }
      crowdMesh.instanceMatrix.needsUpdate = true;
    }
  };

  const dispose = () => {
    worldEnv.dispose();
    pitchTextures.colorMap.dispose();
    pitchTextures.roughMap.dispose();
    pitchTextures.bumpMap.dispose();
    skyMat.map?.dispose();
    disposables.forEach((d) => d.dispose());
  };

  return {
    group,
    adTexture,
    cornerFlags,
    crowdMesh,
    crowdBaseY,
    crowdSeeds,
    scoreboardTex: sbTex,
    scoreboardCanvas: sbCanvas,
    lightBeams,
    awayNetGeo: awayGoal.backNetGeo,
    homeNetGeo: homeGoal.backNetGeo,
    awayNetBase: awayGoal.backBase,
    homeNetBase: homeGoal.backBase,
    netRippleAway,
    netRippleHome,
    updateScoreboard,
    updateVisuals,
    setAtmosphereDetail,
    setEnvironmentState,
    applyWeather,
    dispose,
  };
}
