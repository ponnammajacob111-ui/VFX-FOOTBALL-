import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FootballAudio } from './audio';
import { applyDribbleTouch, kickBall, stepBallPhysics, type BallState } from './ballPhysics';
import { createLeagueClubs, FORMATION_SLOTS } from './data';
import {
  loadGraphicsSettings,
  saveGraphicsSettings,
  type GraphicsSettings,
  type LivePerfStats,
} from './graphicsSettings';
import type { MultiplayerClient } from './netClient';
import type { NetMatchSnapshot, NetSoundEvent } from './netTypes';
import { stepPlayerMovement } from './playerController';
import { animatePlayerRig, createPlayerRig, type PlayerRig } from './playerModel';
import { buildStadium, type StadiumRig } from './stadium';
import {
  computeGoalkeeperTarget,
  computeOffBallTarget,
  selectBestSwitchCandidate,
} from './tacticalAI';
import {
  BALL_RADIUS,
  createBallTexture,
  createContactShadowTexture,
  GOAL_HEIGHT,
  GOAL_WIDTH,
  PITCH_LENGTH,
  PITCH_WIDTH,
} from './textures';
import { TrainingSessionManager } from './trainingDrills';
import type {
  CameraPreset,
  Club,
  DifficultyLevel,
  FootballPlayer,
  MatchConfig,
  MatchEvent,
  MatchHudSnapshot,
  MatchStats,
  PlayStyleId,
  RadarDot,
  TrainingDrillId,
  WeatherMode,
} from './types';
import { VFXSystem } from './vfx';

const CINEMATIC_GRADE_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uVignette: { value: 0.28 },
    uContrast: { value: 1.05 },
    uSaturation: { value: 1.08 },
    uSpeedBlur: { value: 0.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uVignette;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uSpeedBlur;
    varying vec2 vUv;
    void main() {
      vec2 centered = vUv - 0.5;
      float dist = length(centered);
      // Single razor-sharp sample (no RGB split / motion blur during gameplay)
      vec3 col = texture2D(tDiffuse, vUv).rgb;

      // Gentle filmic contrast & natural saturation lift
      col = (col - 0.5) * uContrast + 0.5;
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);

      // Very light cinema edge vignette
      float vig = 1.0 - smoothstep(0.55, 1.05, dist) * uVignette;
      col *= vig;
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
};

interface Actor {
  id: string;
  player: FootballPlayer;
  side: 'home' | 'away';
  isUserSide: boolean;
  isGk: boolean;
  slotIndex: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  facing: number;
  homeX: number;
  homeZ: number;
  stamina: number; // 0..100
  stridePhase: number;
  kickTimer: number;
  tackleTimer: number;
  tackleCooldown: number;
  celebrateTimer: number;
  stunTimer: number;
  diveDir: number;
  diveTimer: number;
  yellows: number;
  sentOff: boolean;
  rig: PlayerRig;
  touches: number;
  goals: number;
}

const DIFFICULTY_SCALE: Record<DifficultyLevel, { speed: number; react: number; shotAcc: number; press: number }> = {
  amateur: { speed: 0.78, react: 0.62, shotAcc: 0.55, press: 0.45 },
  'semi-pro': { speed: 0.87, react: 0.76, shotAcc: 0.68, press: 0.6 },
  professional: { speed: 0.94, react: 0.88, shotAcc: 0.8, press: 0.74 },
  'world-class': { speed: 1.0, react: 0.96, shotAcc: 0.89, press: 0.86 },
  legendary: { speed: 1.06, react: 1.05, shotAcc: 0.95, press: 0.96 },
};

const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _camPos = new THREE.Vector3();
const _camTarget = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class MatchEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private stadium: StadiumRig | null = null;
  private vfx: VFXSystem;
  private training = new TrainingSessionManager();
  private audio = new FootballAudio();
  private shadowTex: THREE.CanvasTexture;
  private ballTex: THREE.CanvasTexture;
  private ballMesh: THREE.Mesh;
  private ballShadow: THREE.Mesh;

  // Post-processing & Game Optimiser state
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private gradePass: ShaderPass | null = null;
  private gfx: GraphicsSettings = loadGraphicsSettings();
  private effectivePixelRatio = 1;
  private perfFps = 60;
  private perfFrameMs = 16.6;
  private perfAccumTime = 0;
  private perfFrames = 0;
  private lastRenderTime = 0;
  private lightningTimer = 6.5;
  private lightningFlash = 0;
  private dayNightHour = 20.0;
  private _dnSunDir = new THREE.Vector3(0.4, 0.72, 0.35);
  private _dnSkyColor = new THREE.Color(0x0c1b33);
  private _dnHorizonColor = new THREE.Color(0x243b5c);

  // Game loop handles
  private frameId = 0;
  private lastNow = 0;
  private elapsed = 0;
  private disposed = false;

  // Match mode state
  private isShowcase = true;
  private config: MatchConfig;
  private actors: Actor[] = [];
  private controlledActor: Actor | null = null;
  private passTargetActor: Actor | null = null;

  // Ball physics
  private ballPos = new THREE.Vector3(0, BALL_RADIUS, 0);
  private ballVel = new THREE.Vector3(0, 0, 0);
  private ballSpin = new THREE.Vector3(0, 0, 0);
  private ballOwner: Actor | null = null;
  private lastTouchSide: 'home' | 'away' = 'home';
  private lastKicker: Actor | null = null;
  private pickupLock = 0;

  // Match progression
  private phase: MatchHudSnapshot['phase'] = 'kickoff';
  private phaseTimer = 0;
  private matchClock = 0; // 0..90
  private half: 1 | 2 = 1;
  private stoppageTime = 2;
  private crowdExcitement = 0.1;
  private camShake = 0;
  private slowMoTimer = 0;
  private cameraPreset: CameraPreset = 'broadcast';
  private bannerTitle: string | null = null;
  private bannerSubtitle: string | null = null;
  private bannerTone: MatchHudSnapshot['bannerTone'] = null;
  private bannerTimer = 0;

  // Bot Mode tactical state
  private isBotVsBot = false;
  private botSpeed: 1 | 1.5 | 2 = 1;
  private homeStyle: PlayStyleId = 'balanced';
  private awayStyle: PlayStyleId = 'balanced';
  private botActionLabel: string | null = null;
  private botActionTimer = 0;

  // Multiplayer & Local 2P state
  private netClient: MultiplayerClient | null = null;
  private isOnline = false;
  private onlineRole: 'home' | 'away' | 'spectator' = 'home';
  private roomCode: string | null = null;
  private latestNetSnap: NetMatchSnapshot | null = null;
  private netHomePoss = 50;
  private netOwnerIdx = -1;
  private isLocal2P = false;
  private p2Actor: Actor | null = null;
  private p2ChargingShot = false;
  private p2ShotCharge = 0;

  // Stats
  private homeScore = 0;
  private awayScore = 0;
  private homePossTicks = 1;
  private awayPossTicks = 1;
  private homeShots = 0;
  private awayShots = 0;
  private homeOnTarget = 0;
  private awayOnTarget = 0;
  private homePasses = 0;
  private awayPasses = 0;
  private homeTackles = 0;
  private awayTackles = 0;
  private homeFouls = 0;
  private awayFouls = 0;
  private homeXG = 0;
  private awayXG = 0;
  private homeYellows = 0;
  private awayYellows = 0;
  private homeReds = 0;
  private awayReds = 0;
  private events: MatchEvent[] = [];
  private scorers: MatchStats['scorers'] = [];

  // Input state
  private keys = new Set<string>();
  private virtualInput = { x: 0, z: 0, sprint: false };
  private chargingShot = false;
  private shotCharge = 0;
  private chargingPass = false;
  private passCharge = 0;
  private hudEmitAccum = 0;

  private onHud: (snap: MatchHudSnapshot) => void;
  private onMatchEnd: (stats: MatchStats) => void;
  private onContextLost?: () => void;

  private keyDownBound: (e: KeyboardEvent) => void;
  private keyUpBound: (e: KeyboardEvent) => void;
  private resizeBound: () => void;
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    container: HTMLElement,
    onHud: (snap: MatchHudSnapshot) => void,
    onMatchEnd: (stats: MatchStats) => void,
    onContextLost?: () => void,
  ) {
    this.container = container;
    this.onHud = onHud;
    this.onMatchEnd = onMatchEnd;
    this.onContextLost = onContextLost;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.onContextLost?.();
    });

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a1320);
    this.scene.fog = new THREE.FogExp2(0x0e1826, 0.0046);

    // Mandatory studio environment reflection
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      46,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.5,
      520,
    );
    this.camera.position.set(44, 24, 34);
    this.camera.lookAt(0, 0, 0);

    // Balanced 3-point stadium lighting rig
    this.hemiLight = new THREE.HemisphereLight(0xaad0f7, 0x2a452e, 1.05);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff5e4, 2.5);
    this.keyLight.position.set(36, 50, 22);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 10;
    this.keyLight.shadow.camera.far = 140;
    const d = 52;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x93cbff, 1.12);
    this.rimLight.position.set(-40, 30, -34);
    this.scene.add(this.rimLight);

    // Shared procedural textures
    this.shadowTex = createContactShadowTexture();
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.ballTex = createBallTexture(maxAniso);

    // Ball & shadow
    this.ballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(BALL_RADIUS, 24, 18),
      new THREE.MeshStandardMaterial({ map: this.ballTex, roughness: 0.24, metalness: 0.08 }),
    );
    this.ballMesh.castShadow = true;
    this.ballMesh.position.copy(this.ballPos);
    this.scene.add(this.ballMesh);

    this.ballShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.95),
      new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, opacity: 0.65, depthWrite: false }),
    );
    this.ballShadow.rotation.x = -Math.PI / 2;
    this.ballShadow.position.y = 0.03;
    this.scene.add(this.ballShadow);

    // VFX system & Training Session 3D drills
    this.vfx = new VFXSystem();
    this.scene.add(this.vfx.group);
    this.scene.add(this.training.group);

    // Initialize Cinematic Post-Processing Pipeline (GPU only, toggled by Game Optimiser)
    this.initPostProcessing();

    // Default showcase config
    const defaultClubs = createLeagueClubs();
    this.config = {
      homeClub: defaultClubs[0],
      awayClub: defaultClubs[1],
      weather: 'night',
      difficulty: 'professional',
      durationSeconds: 360,
      isCareerMatch: false,
      cameraPreset: 'broadcast',
      isUserHome: true,
    };
    this.loadSceneForConfig(this.config, true);
    this.applyGraphicsSettings(this.gfx, false);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.keyDownBound = (e) => this.handleKeyDown(e);
    this.keyUpBound = (e) => this.handleKeyUp(e);
    this.resizeBound = () => this.handleResize();
    window.addEventListener('keydown', this.keyDownBound);
    window.addEventListener('keyup', this.keyUpBound);
    window.addEventListener('resize', this.resizeBound);
    window.addEventListener('orientationchange', this.resizeBound);
    document.addEventListener('fullscreenchange', this.resizeBound);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(container);
    }

    this.lastNow = performance.now();
    this.tick();
  }

  public attachNetClient(client: MultiplayerClient | null) {
    this.netClient = client;
  }

  public applyServerSnapshot(snap: NetMatchSnapshot) {
    if (!this.isOnline) return;
    this.latestNetSnap = snap;
    this.matchClock = snap.t;
    this.half = snap.half;
    this.phase = snap.phase;
    this.homeScore = snap.homeScore;
    this.awayScore = snap.awayScore;
    this.netHomePoss = snap.homePoss;
    this.netOwnerIdx = snap.ownerIdx;
    this.bannerTitle = snap.bannerTitle;
    this.bannerSubtitle = snap.bannerSubtitle;
    this.bannerTone = snap.bannerTone;
    if (snap.ownerIdx >= 0 && snap.ownerIdx < this.actors.length) {
      this.ballOwner = this.actors[snap.ownerIdx];
    } else {
      this.ballOwner = null;
    }
    if (this.onlineRole === 'spectator') {
      this.controlledActor = null;
      return;
    }
    const myCtrlIdx = this.onlineRole === 'home' ? snap.homeCtrl : snap.awayCtrl;
    if (myCtrlIdx >= 0 && myCtrlIdx < this.actors.length) {
      this.controlledActor = this.actors[myCtrlIdx];
    }
  }

  public applyServerFx(ev: NetSoundEvent) {
    if (!this.isOnline) return;
    if (ev.kind === 'kick') {
      this.audio.playKick(ev.power ?? 0.6);
      if (ev.x !== undefined && ev.z !== undefined) {
        this.vfx.spawnTurfBurst(ev.x, ev.z, ev.power && ev.power > 0.72 ? 16 : 8, this.config.weather === 'rain');
        if (ev.power && ev.power > 0.76) {
          this.vfx.spawnShockwave(ev.x, ev.z, 0x10b981);
          this.camShake = Math.max(this.camShake, 0.24);
        }
      }
    } else if (ev.kind === 'tackle') {
      this.audio.playTackle();
      if (ev.x !== undefined && ev.z !== undefined) {
        this.vfx.spawnTurfBurst(ev.x, ev.z, 14, this.config.weather === 'rain');
      }
    } else if (ev.kind === 'post') {
      this.audio.playPostHit();
      this.camShake = 0.42;
      if (ev.x !== undefined && ev.z !== undefined) {
        this.vfx.spawnShockwave(ev.x, ev.z, 0xfbbf24);
      }
    } else if (ev.kind === 'whistle') {
      this.audio.playWhistle('short');
    } else if (ev.kind === 'save') {
      this.audio.playKick(0.5);
    } else if (ev.kind === 'goal') {
      const endSign = ev.goalEnd ?? 1;
      if (this.stadium) {
        const ripple = endSign === -1 ? this.stadium.netRippleAway : this.stadium.netRippleHome;
        ripple.strength = 1.0;
        ripple.x = ev.x ?? 0;
        ripple.y = 1.1;
      }
      this.audio.playNetSwish();
      this.audio.playGoalRoar();
      this.crowdExcitement = 1.0;
      this.camShake = 0.55;
      const scorerClub = endSign === -1 ? this.config.homeClub : this.config.awayClub;
      this.vfx.spawnGoalPyro(endSign * (PITCH_LENGTH / 2 + 1.5), scorerClub.primaryColor);
      this.vfx.spawnShockwave(0, endSign * (PITCH_LENGTH / 2 - 2), 0xfbbf24);
    }
  }

  public startShowcase(weather: WeatherMode = 'night', stadiumId?: string) {
    this.isShowcase = true;
    this.isOnline = false;
    this.isLocal2P = false;
    this.latestNetSnap = null;
    this.p2Actor = null;
    const clubs = createLeagueClubs();
    this.config = {
      ...this.config,
      homeClub: clubs[0],
      awayClub: clubs[2],
      weather,
      stadiumId: stadiumId ?? this.config.stadiumId,
    };
    this.loadSceneForConfig(this.config, true);
    this.audio.setMusicMode('menu');
  }

  public setShowcaseStadium(stadiumId: string) {
    this.config = { ...this.config, stadiumId };
    if (!this.isShowcase) return;
    if (this.stadium) {
      this.scene.remove(this.stadium.group);
      this.stadium.dispose();
    }
    this.stadium = buildStadium(
      this.config.homeClub,
      this.config.awayClub,
      this.config.weather,
      this.renderer,
      this.scene,
      stadiumId,
    );
    this.scene.add(this.stadium.group);
    this.applyLightingForWeather(this.config.weather);
    this.stadium.applyWeather(this.config.weather, this.renderer, this.scene);
  }

  public startMatch(config: MatchConfig) {
    this.audio.unlock();
    this.audio.setMusicMode('match');
    this.isShowcase = false;
    this.config = config;
    this.cameraPreset = config.cameraPreset;
    this.homeScore = 0;
    this.awayScore = 0;
    this.homePossTicks = 1;
    this.awayPossTicks = 1;
    this.homeShots = 0;
    this.awayShots = 0;
    this.homeOnTarget = 0;
    this.awayOnTarget = 0;
    this.homePasses = 0;
    this.awayPasses = 0;
    this.homeTackles = 0;
    this.awayTackles = 0;
    this.homeFouls = 0;
    this.awayFouls = 0;
    this.homeXG = 0;
    this.awayXG = 0;
    this.homeYellows = 0;
    this.awayYellows = 0;
    this.homeReds = 0;
    this.awayReds = 0;
    this.events = [];
    this.scorers = [];
    this.matchClock = 0;
    this.half = 1;
    this.stoppageTime = 2;
    this.crowdExcitement = 0.25;
    this.chargingShot = false;
    this.shotCharge = 0;
    this.chargingPass = false;
    this.passCharge = 0;
    this.p2ChargingShot = false;
    this.p2ShotCharge = 0;
    this.slowMoTimer = 0;
    this.isBotVsBot = Boolean(config.isBotVsBot);
    this.isOnline = Boolean(config.isOnline);
    this.onlineRole = config.onlineRole ?? 'home';
    this.roomCode = config.roomCode ?? null;
    this.latestNetSnap = null;
    this.netHomePoss = 50;
    this.netOwnerIdx = -1;
    this.isLocal2P = Boolean(config.isLocal2P) && !this.isOnline;
    this.p2Actor = null;
    this.botSpeed = config.botSpeed ?? 1;
    this.homeStyle = config.homeBotStyle ?? config.homeClub.style;
    this.awayStyle = config.awayBotStyle ?? config.awayClub.style;
    this.botActionLabel = null;
    this.botActionTimer = 0;

    this.loadSceneForConfig(config, false);
    if (this.isOnline) {
      this.training.stop();
      this.phase = 'kickoff';
      this.showBanner('ONLINE MATCH', `ROOM ${this.roomCode ?? ''}`, 'whistle', 1.5);
      this.audio.playWhistle('short');
      this.emitHud();
      return;
    }

    if (config.isTraining) {
      const drill: TrainingDrillId = config.trainingDrill ?? 'finishing';
      this.training.startDrill(drill, true);
      this.resetTrainingBall();
      this.phase = 'live';
      this.showBanner('TRAINING SESSION', drill.toUpperCase() + ' DRILL', 'info', 1.5);
      this.emitHud();
      return;
    } else {
      this.training.stop();
    }

    this.resetPositionsForKickoff('home');
    this.phase = 'kickoff';
    this.phaseTimer = 1.65;
    this.showBanner(
      this.isBotVsBot ? 'AI MATCH LIVE' : this.isLocal2P ? 'LOCAL 2P KICKOFF' : 'KICKOFF',
      `${config.homeClub.shortName} vs ${config.awayClub.shortName}`,
      'whistle',
      1.65,
    );
    this.audio.playWhistle('short');
    this.emitHud();
  }

  public setPaused(paused: boolean) {
    if (this.isShowcase) return;
    if (this.isOnline) return;
    if (paused && this.phase !== 'paused' && this.phase !== 'fulltime') {
      this.phase = 'paused';
      this.emitHud();
    } else if (!paused && this.phase === 'paused') {
      this.phase = 'live';
      this.lastNow = performance.now();
      this.emitHud();
    }
  }

  public setWeather(weather: WeatherMode) {
    this.config.weather = weather;
    this.gfx = { ...this.gfx, autoDayNightCycle: false };
    this.dayNightHour =
      weather === 'day' ? 13.0 : weather === 'golden' ? 18.1 : weather === 'rain' ? 19.5 : weather === 'snow' ? 20.5 : 22.0;
    this.applyLightingForWeather(weather);
    this.stadium?.applyWeather(weather, this.renderer, this.scene);
    this.vfx.setRain(weather === 'rain');
    this.vfx.setSnow(weather === 'snow');
    this.emitHud();
  }

  public initPostProcessing() {
    if (this.isSoftwareGl || this.composer) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const maxDpr = Math.min(window.devicePixelRatio || 1, 2);
    const pr = Math.max(1.0, Math.min(maxDpr, this.gfx.resolutionScale));
    const composer = new EffectComposer(this.renderer);
    composer.setPixelRatio(pr);
    composer.setSize(w, h);
    composer.addPass(new RenderPass(this.scene, this.camera));

    // Strict emissive-only bloom when manually enabled in Optimiser
    const bloom = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, w), Math.max(1, h)),
      Math.min(0.14, this.gfx.bloomStrength),
      0.16,
      1.35,
    );
    bloom.enabled = this.gfx.postProcessing && this.gfx.bloomStrength > 0.02;
    composer.addPass(bloom);

    const grade = new ShaderPass(CINEMATIC_GRADE_SHADER);
    grade.enabled = this.gfx.postProcessing;
    composer.addPass(grade);
    composer.addPass(new OutputPass());

    this.composer = composer;
    this.bloomPass = bloom;
    this.gradePass = grade;
  }

  public getGraphicsSettings(): GraphicsSettings {
    return this.gfx;
  }

  public getLivePerfStats(): LivePerfStats {
    return {
      fps: Math.round(this.perfFps),
      frameMs: Math.round(this.perfFrameMs * 10) / 10,
      effectivePixelRatio: Math.round(this.effectivePixelRatio * 100) / 100,
      isSoftwareGl: this.isSoftwareGl,
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
    };
  }

  public applyGraphicsSettings(settings: GraphicsSettings, persist = true) {
    this.gfx = { ...settings };
    if (persist) saveGraphicsSettings(this.gfx);

    this.dayNightHour = this.gfx.dayNightTime;

    const maxDpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    this.effectivePixelRatio = this.isSoftwareGl ? 1 : Math.max(0.9, Math.min(maxDpr, this.gfx.resolutionScale));
    this.renderer.setPixelRatio(this.effectivePixelRatio);
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setPixelRatio(this.effectivePixelRatio);
      this.composer.setSize(w, h);
    }
    this.bloomPass?.resolution.set(Math.max(1, w), Math.max(1, h));

    if (!this.isSoftwareGl) {
      const shEnabled = this.gfx.shadowQuality !== 'off';
      this.renderer.shadowMap.enabled = shEnabled;
      this.keyLight.castShadow = shEnabled;
      if (shEnabled) {
        const res = Number(this.gfx.shadowQuality);
        if (this.keyLight.shadow.mapSize.x !== res) {
          this.keyLight.shadow.mapSize.set(res, res);
          this.keyLight.shadow.map?.dispose();
          this.keyLight.shadow.map = null;
        }
      }
      this.renderer.shadowMap.needsUpdate = true;
    }

    if (this.bloomPass) {
      this.bloomPass.enabled = this.gfx.postProcessing && this.gfx.bloomStrength > 0.01;
      this.bloomPass.strength = Math.min(0.22, this.gfx.bloomStrength);
    }
    if (this.gradePass) {
      this.gradePass.enabled = this.gfx.postProcessing;
    }

    this.vfx.setDetailScale(this.gfx.atmosphereDetail);
    this.stadium?.setAtmosphereDetail(this.gfx.atmosphereDetail);
    this.emitHud();
  }

  public setTrainingDrill(drill: TrainingDrillId) {
    if (!this.config.isTraining) return;
    this.config.trainingDrill = drill;
    this.training.startDrill(drill, false);
    this.resetTrainingBall();
    this.showBanner('DRILL SWITCHED', drill.toUpperCase(), 'info', 1.1);
    this.emitHud();
  }

  public resetTrainingBall() {
    if (!this.config.isTraining) return;
    const user = this.controlledActor ?? this.actors.find((a) => a.isUserSide && !a.isGk) ?? this.actors[0];
    if (!user) return;
    const drill = this.training.drill;
    const startZ = drill === 'slalom' ? 4 : drill === 'finishing' ? -19 : drill === 'passing' ? 2 : -6;
    user.x = 0;
    user.z = startZ;
    user.vx = 0;
    user.vz = 0;
    user.facing = Math.PI;
    this.controlledActor = user;
    this.ballOwner = user;
    this.ballPos.set(0, BALL_RADIUS, startZ - 0.9);
    this.ballVel.set(0, 0, 0);
    this.ballSpin.set(0, 0, 0);
    this.ballMesh.position.copy(this.ballPos);
    this.pickupLock = 0.15;
    this.phase = 'live';
  }

  public cycleCamera(): CameraPreset {
    const order: CameraPreset[] = ['broadcast', 'pro', 'dynamic', 'tactical'];
    const idx = order.indexOf(this.cameraPreset);
    this.cameraPreset = order[(idx + 1) % order.length];
    this.emitHud();
    return this.cameraPreset;
  }

  public toggleMute(): boolean {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.muted);
    this.emitHud();
    return this.audio.muted;
  }

  public unlockAndStartMusic() {
    this.audio.unlock();
    this.audio.startBackgroundMusic();
  }

  public playVictoryAudio() {
    this.audio.unlock();
    this.audio.playAudienceCheer(0.95, 5.5);
    this.audio.playVictorySong();
  }

  public stopVictoryAudio() {
    this.audio.stopVictorySong();
  }

  public setVirtualMove(x: number, z: number, sprint: boolean) {
    this.virtualInput.x = x;
    this.virtualInput.z = z;
    this.virtualInput.sprint = sprint;
  }

  public setVirtualStick(sx: number, sy: number) {
    if (this.cameraPreset === 'pro') {
      const zFlip = this.half === 1 ? 1 : -1;
      this.virtualInput.x = sx * zFlip;
      this.virtualInput.z = sy * zFlip;
    } else {
      // Broadcast side-view camera looks from +X toward -X:
      // Screen RIGHT = -Z (away goal), Screen LEFT = +Z, Screen UP = -X, Screen DOWN = +X
      this.virtualInput.x = sy;
      this.virtualInput.z = -sx;
    }
  }

  public setDash(active: boolean) {
    this.virtualInput.sprint = active;
  }

  public triggerPassStart() {
    this.audio.unlock();
    if ((this.phase === 'live' || this.phase === 'kickoff') && this.ballOwner && this.ballOwner.isUserSide) {
      this.chargingPass = true;
      this.passCharge = 0.2;
    } else if (this.phase === 'live') {
      if (this.isOnline) {
        if (this.onlineRole !== 'spectator') this.netClient?.sendAction('switch');
      } else this.switchControlledPlayer();
    }
  }

  public triggerPassRelease(lob = false) {
    if (this.isOnline) {
      if (this.onlineRole === 'spectator') return;
      const power = this.chargingPass ? Math.max(0.28, Math.min(1, this.passCharge)) : 0.68;
      this.chargingPass = false;
      this.passCharge = 0;
      const inp = this.getUserMoveInput();
      this.netClient?.sendAction(lob ? 'lob' : 'pass', power, inp.x, inp.z);
      return;
    }
    if (this.chargingPass) {
      const power = Math.max(0.28, Math.min(1, this.passCharge));
      this.chargingPass = false;
      this.passCharge = 0;
      this.performPass(lob, power);
    } else if (lob && (this.phase === 'live' || this.phase === 'kickoff')) {
      this.performPass(true, 0.72);
    }
  }

  public triggerPass() {
    this.audio.unlock();
    if (this.isOnline) {
      if (this.onlineRole === 'spectator') return;
      const inp = this.getUserMoveInput();
      this.netClient?.sendAction('pass', 0.62, inp.x, inp.z);
      return;
    }
    if (this.phase !== 'live' && this.phase !== 'kickoff') return;
    this.performPass(false, 0.62);
  }

  public triggerLob() {
    this.audio.unlock();
    if (this.isOnline) {
      if (this.onlineRole === 'spectator') return;
      const inp = this.getUserMoveInput();
      this.netClient?.sendAction('lob', 0.74, inp.x, inp.z);
      return;
    }
    if (this.phase !== 'live') return;
    this.performPass(true, 0.74);
  }

  public triggerThrough(lob = false) {
    this.audio.unlock();
    if (this.isOnline) {
      const inp = this.getUserMoveInput();
      this.netClient?.sendAction(lob ? 'lobThrough' : 'through', lob ? 0.86 : 0.76, inp.x, inp.z);
      return;
    }
    if (this.phase !== 'live' && this.phase !== 'kickoff') return;
    this.performPass(lob, lob ? 0.86 : 0.76, true);
  }

  public triggerClear() {
    this.audio.unlock();
    if (this.isOnline) {
      this.netClient?.sendAction('clear');
      return;
    }
    if (this.phase !== 'live') return;
    if (this.ballOwner && this.ballOwner.isUserSide) {
      // Big defensive clearance upfield
      const a = this.ballOwner;
      const goalZ = this.getAttackGoalZ(a.side);
      const zDir = Math.sign(goalZ);
      this.ballOwner = null;
      this.lastKicker = a;
      this.lastTouchSide = a.side;
      this.pickupLock = 0.3;
      this.ballVel.set((Math.random() - 0.5) * 9, 10.5, zDir * 30);
      this.ballSpin.set(0, (Math.random() - 0.5) * 2.5, 0);
      a.kickTimer = 0.3;
      this.audio.playKick(0.92);
      this.vfx.spawnTurfBurst(a.x, a.z, 14, this.config.weather === 'rain');
      this.setBotAction(`${a.player.shortName} CLEARANCE`);
    } else {
      this.performTackle();
    }
  }

  public triggerShotStart() {
    this.audio.unlock();
    if (this.isOnline) {
      if (this.onlineRole === 'spectator') return;
      if (this.phase === 'live' && this.ballOwner && this.ballOwner === this.controlledActor) {
        this.chargingShot = true;
        this.shotCharge = 0.14;
      } else if (this.phase === 'live') {
        this.netClient?.sendAction('tackle');
      }
      return;
    }
    if (this.phase === 'live' && this.ballOwner && this.ballOwner.isUserSide) {
      this.chargingShot = true;
      this.shotCharge = 0.14;
    } else if (this.phase === 'live') {
      this.performTackle();
    }
  }

  public triggerShotRelease() {
    if (this.isOnline) {
      if (this.onlineRole === 'spectator') return;
      if (this.chargingShot) {
        const power = Math.max(0.28, Math.min(1, this.shotCharge));
        const inp = this.getUserMoveInput();
        this.netClient?.sendAction('shoot', power, inp.x, inp.z);
        this.chargingShot = false;
        this.shotCharge = 0;
      }
      return;
    }
    if (this.chargingShot) {
      this.executeUserShot();
      this.chargingShot = false;
      this.shotCharge = 0;
    }
  }

  public triggerSwitch() {
    if (this.isOnline) {
      if (this.onlineRole !== 'spectator') this.netClient?.sendAction('switch');
      return;
    }
    this.switchControlledPlayer();
  }

  public triggerTackle() {
    this.audio.unlock();
    if (this.isOnline) {
      if (this.onlineRole !== 'spectator') this.netClient?.sendAction('tackle');
      return;
    }
    if (this.phase === 'live') this.performTackle();
  }

  public triggerSkillMove() {
    this.audio.unlock();
    if (this.phase !== 'live' || this.isOnline) return;
    const a = this.controlledActor;
    if (!a || this.ballOwner !== a || a.tackleCooldown > 0) return;
    // Skill move feint burst scaled by player dribbling rating (e.g., Ronaldinho, Mbappé, Zidane!)
    const dribBonus = 0.85 + (a.player.attrs.dribbling / 100) * 0.45;
    const fwdX = Math.sin(a.facing);
    const fwdZ = Math.cos(a.facing);
    const sideSign = Math.random() < 0.5 ? 1 : -1;
    const latX = fwdZ * sideSign;
    const latZ = -fwdX * sideSign;
    a.vx = (fwdX * 11.2 + latX * 5.8) * dribBonus;
    a.vz = (fwdZ * 11.2 + latZ * 5.8) * dribBonus;
    a.tackleCooldown = 0.65;
    this.vfx.spawnTurfBurst(a.x, a.z, 10, this.config.weather === 'rain');
    this.vfx.spawnShockwave(a.x, a.z, 0xfbbf24);
    this.audio.playKick(0.42);
    const skillName = a.player.attrs.dribbling >= 93 ? 'ELASTICO!' : a.player.attrs.dribbling >= 86 ? 'ROULETTE!' : 'STEP-OVER!';
    this.setBotAction(`${a.player.shortName} ${skillName}`);
  }

  public setBotSpeed(speed: 1 | 1.5 | 2) {
    this.botSpeed = speed;
    this.emitHud();
  }

  public setTeamStyle(side: 'home' | 'away', style: PlayStyleId) {
    if (side === 'home') this.homeStyle = style;
    else this.awayStyle = style;
    this.setBotAction(`${side === 'home' ? this.config.homeClub.code : this.config.awayClub.code} · ${style.toUpperCase()}`);
    this.emitHud();
  }

  public toggleTakeControl() {
    if (this.isShowcase) return;
    this.isBotVsBot = !this.isBotVsBot;
    const homeActors = this.actors.filter((a) => a.side === 'home');
    homeActors.forEach((a) => {
      a.isUserSide = !this.isBotVsBot;
    });
    if (this.isBotVsBot) {
      this.controlledActor = null;
      this.chargingShot = false;
      this.shotCharge = 0;
      this.setBotAction('BOT MANAGER ACTIVE');
    } else {
      const closest = this.findClosestOutfield('home');
      this.controlledActor = closest;
      this.setBotAction('MANUAL CONTROL');
    }
    this.emitHud();
  }

  private setBotAction(label: string) {
    this.botActionLabel = label;
    this.botActionTimer = 1.6;
  }

  private applyLightingForWeather(w: WeatherMode) {
    if (w === 'day') {
      this.keyLight.color.setHex(0xfff6e0);
      this.keyLight.intensity = 3.15;
      this.keyLight.position.set(42, 62, 34);
      this.hemiLight.color.setHex(0x9ecbf5);
      this.hemiLight.groundColor.setHex(0x3a5436);
      this.hemiLight.intensity = 1.25;
      this.rimLight.color.setHex(0xd6ebff);
      this.rimLight.intensity = 0.65;
    } else if (w === 'golden') {
      this.keyLight.color.setHex(0xffd29e);
      this.keyLight.intensity = 2.95;
      this.keyLight.position.set(58, 22, -28);
      this.hemiLight.color.setHex(0xffd4a8);
      this.hemiLight.groundColor.setHex(0x32402b);
      this.hemiLight.intensity = 0.98;
      this.rimLight.color.setHex(0x7caae0);
      this.rimLight.intensity = 0.98;
    } else if (w === 'rain') {
      this.keyLight.color.setHex(0xd8ebff);
      this.keyLight.intensity = 1.95;
      this.keyLight.position.set(24, 52, 18);
      this.hemiLight.color.setHex(0x809eb8);
      this.hemiLight.groundColor.setHex(0x1f3125);
      this.hemiLight.intensity = 1.15;
      this.rimLight.color.setHex(0xa8d0fa);
      this.rimLight.intensity = 1.22;
    } else if (w === 'snow') {
      this.keyLight.color.setHex(0xeaf6ff);
      this.keyLight.intensity = 2.55;
      this.keyLight.position.set(34, 54, 24);
      this.hemiLight.color.setHex(0xb8dcfa);
      this.hemiLight.groundColor.setHex(0x41605b);
      this.hemiLight.intensity = 1.32;
      this.rimLight.color.setHex(0xffe7c2);
      this.rimLight.intensity = 1.18;
    } else {
      this.keyLight.color.setHex(0xfff5e4);
      this.keyLight.intensity = 2.6;
      this.keyLight.position.set(36, 52, 22);
      this.hemiLight.color.setHex(0xaad0f7);
      this.hemiLight.groundColor.setHex(0x2a452e);
      this.hemiLight.intensity = 1.08;
      this.rimLight.color.setHex(0x93cbff);
      this.rimLight.intensity = 1.16;
    }
  }

  private updateAtmosphere(dt: number) {
    // Dynamic Day & Night Cycle when enabled in Game Optimiser
    if (this.gfx.autoDayNightCycle) {
      this.dayNightHour = (this.dayNightHour + dt * 0.42) % 24;
      const t = (this.dayNightHour / 24) * Math.PI * 2 - Math.PI * 0.5;
      const elev = Math.sin(t);
      const isNight = elev < 0.08;
      const sunAngleX = Math.cos(t) * 65;
      const sunAngleY = Math.max(12, Math.abs(elev) * 68);
      const sunAngleZ = Math.sin(t * 0.5) * 32;
      this.keyLight.position.set(sunAngleX, sunAngleY, sunAngleZ);
      this._dnSunDir.set(sunAngleX, sunAngleY, sunAngleZ).normalize();

      if (elev > 0.35) {
        this._dnSkyColor.setHex(0x3a82cc);
        this._dnHorizonColor.setHex(0xd4e8f7);
        this.keyLight.color.setHex(0xfff6e2);
        this.keyLight.intensity = 3.05;
        this.hemiLight.intensity = 1.22;
        this.renderer.toneMappingExposure = 1.06;
      } else if (elev > 0.02) {
        const s = (elev - 0.02) / 0.33;
        this._dnSkyColor.setHex(0x2b3e68).lerp(new THREE.Color(0x3a82cc), s);
        this._dnHorizonColor.setHex(0xee8a56).lerp(new THREE.Color(0xd4e8f7), s);
        this.keyLight.color.setHex(0xffb470).lerp(new THREE.Color(0xfff6e2), s);
        this.keyLight.intensity = 2.6 + s * 0.45;
        this.hemiLight.intensity = 0.92 + s * 0.3;
        this.renderer.toneMappingExposure = 1.1;
      } else {
        this._dnSkyColor.setHex(0x091628);
        this._dnHorizonColor.setHex(0x1f3654);
        this.keyLight.color.setHex(0xdcebff);
        this.keyLight.intensity = 2.35;
        this.hemiLight.intensity = 1.0;
        this.renderer.toneMappingExposure = 1.15;
      }
      this.scene.background = this._dnHorizonColor.clone().lerp(this._dnSkyColor, 0.55);
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.copy(this._dnHorizonColor);
        this.scene.fog.density = isNight ? 0.0028 : 0.002;
      }
      this.stadium?.setEnvironmentState(
        this._dnSunDir,
        this._dnSkyColor,
        this._dnHorizonColor,
        isNight,
        this.config.weather === 'rain',
      );
    }

    // Subtle atmospheric distant lightning flashes during storms
    if (this.config.weather === 'rain') {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningFlash = 1.0;
        this.lightningTimer = 7 + Math.random() * 11;
      }
      if (this.lightningFlash > 0) {
        this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);
        this.hemiLight.intensity = 1.15 + this.lightningFlash * 2.2;
      }
    } else {
      this.lightningFlash = 0;
    }
  }

  private loadSceneForConfig(config: MatchConfig, isShowcase: boolean) {
    // Cleanup previous actors
    this.actors.forEach((a) => {
      this.scene.remove(a.rig.root);
      a.rig.dispose();
    });
    this.actors = [];
    this.controlledActor = null;
    this.ballOwner = null;

    if (this.stadium) {
      this.scene.remove(this.stadium.group);
      this.stadium.dispose();
    }
    this.stadium = buildStadium(config.homeClub, config.awayClub, config.weather, this.renderer, this.scene, config.stadiumId);
    this.scene.add(this.stadium.group);
    this.applyLightingForWeather(config.weather);
    this.stadium.applyWeather(config.weather, this.renderer, this.scene);
    this.vfx.setRain(config.weather === 'rain');
    this.vfx.setSnow(config.weather === 'snow');

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    const spawnTeam = (club: Club, side: 'home' | 'away', isUserSide: boolean) => {
      const slots = FORMATION_SLOTS[club.formation];
      const targetCount = slots.length; // 11 for 4-3-3, 7 for compact Career formations
      const starters = club.startingIds
        .map((id) => club.roster.find((p) => p.id === id))
        .filter((p): p is FootballPlayer => Boolean(p));
      while (starters.length < targetCount) {
        const next = club.roster.find((p) => !starters.includes(p));
        if (!next) break;
        starters.push(next);
      }

      // Sort so GK takes slot 0
      const gkIdx = starters.findIndex((p) => p.position === 'GK');
      if (gkIdx > 0) {
        const [gk] = starters.splice(gkIdx, 1);
        starters.unshift(gk);
      }

      starters.slice(0, targetCount).forEach((player, i) => {
        const slot = slots[i];
        const zSign = side === 'home' ? 1 : -1;
        const xSign = side === 'home' ? 1 : -1;
        const homeX = slot.x * (PITCH_WIDTH * 0.44) * xSign;
        const homeZ = slot.z * (PITCH_LENGTH * 0.46) * zSign;

        const rig = createPlayerRig(player, club, this.shadowTex, maxAniso, isUserSide);
        rig.root.position.set(homeX, 0, homeZ);
        this.scene.add(rig.root);

        this.actors.push({
          id: `${side}-${player.id}`,
          player,
          side,
          isUserSide: isShowcase ? false : isUserSide,
          isGk: i === 0,
          slotIndex: i,
          x: homeX,
          z: homeZ,
          vx: 0,
          vz: 0,
          facing: side === 'home' ? Math.PI : 0,
          homeX,
          homeZ,
          stamina: Math.max(55, player.fitness),
          stridePhase: Math.random() * Math.PI * 2,
          kickTimer: 0,
          tackleTimer: 0,
          tackleCooldown: 0,
          celebrateTimer: 0,
          stunTimer: 0,
          diveDir: 0,
          diveTimer: 0,
          yellows: 0,
          sentOff: false,
          rig,
          touches: 0,
          goals: 0,
        });
      });
    };

    const homeIsUser = this.isOnline ? this.onlineRole === 'home' : (!this.isBotVsBot && (this.isLocal2P ? true : config.isUserHome));
    const awayIsUser = this.isOnline ? this.onlineRole === 'away' : (!this.isBotVsBot && !this.isLocal2P && !config.isUserHome);
    spawnTeam(config.homeClub, 'home', homeIsUser);
    spawnTeam(config.awayClub, 'away', awayIsUser);

    if (!isShowcase && !this.isBotVsBot) {
      const userOutfield = this.actors.filter((a) => a.isUserSide && !a.isGk);
      this.controlledActor = userOutfield[userOutfield.length - 1] ?? null;
      if (this.isLocal2P) {
        const awayOutfield = this.actors.filter((a) => a.side === 'away' && !a.isGk);
        this.p2Actor = awayOutfield[awayOutfield.length - 1] ?? null;
      } else {
        this.p2Actor = null;
      }
    } else {
      this.controlledActor = null;
      this.p2Actor = null;
    }
    this.ballPos.set(0, BALL_RADIUS, 0);
    this.ballVel.set(0, 0, 0);
    this.ballSpin.set(0, 0, 0);
    this.ballMesh.position.copy(this.ballPos);
  }

  private resetPositionsForKickoff(kickoffSide: 'home' | 'away') {
    this.ballOwner = null;
    this.ballPos.set(0, BALL_RADIUS, 0);
    this.ballVel.set(0, 0, 0);
    this.ballSpin.set(0, 0, 0);
    this.pickupLock = 0.25;

    const zFlip = this.half === 1 ? 1 : -1;
    this.actors.forEach((a) => {
      if (a.sentOff) {
        a.rig.root.visible = false;
        return;
      }
      const sideSign = a.side === 'home' ? 1 * zFlip : -1 * zFlip;
      const slot = FORMATION_SLOTS[(a.side === 'home' ? this.config.homeClub : this.config.awayClub).formation][a.slotIndex];
      a.x = slot.x * (PITCH_WIDTH * 0.44) * sideSign;
      // Pull slightly back behind halfway line at kickoff
      a.z = Math.max(2.2, slot.z * (PITCH_LENGTH * 0.45)) * sideSign;
      a.homeX = a.x;
      a.homeZ = a.z;
      a.vx = 0;
      a.vz = 0;
      a.tackleTimer = 0;
      a.celebrateTimer = 0;
      a.diveDir = 0;
      a.diveTimer = 0;
      a.stunTimer = 0;
      a.facing = sideSign > 0 ? Math.PI : 0;
    });

    // Place striker of kickoff side near center ball
    const kicker = this.actors.find((a) => a.side === kickoffSide && !a.isGk && !a.sentOff && a.slotIndex === 6)
      ?? this.actors.find((a) => a.side === kickoffSide && !a.isGk && !a.sentOff);
    if (kicker) {
      const sideSign = kickoffSide === 'home' ? 1 * zFlip : -1 * zFlip;
      kicker.x = 0;
      kicker.z = sideSign * 1.15;
      if (kicker.isUserSide) this.controlledActor = kicker;
    }
  }

  private resetForGoalPostRestart(restartSide: 'home' | 'away') {
    const zFlip = this.half === 1 ? 1 : -1;
    const ownGoalZ = -this.getAttackGoalZ(restartSide);
    const inward = Math.sign(-ownGoalZ) || 1;
    const restartZ = ownGoalZ + inward * 2.4;

    this.actors.forEach((a) => {
      if (a.sentOff) {
        a.rig.root.visible = false;
        return;
      }
      const sideSign = a.side === 'home' ? 1 * zFlip : -1 * zFlip;
      const slot = FORMATION_SLOTS[(a.side === 'home' ? this.config.homeClub : this.config.awayClub).formation][a.slotIndex];
      a.x = slot.x * (PITCH_WIDTH * 0.44) * sideSign;
      a.z = Math.max(2.2, slot.z * (PITCH_LENGTH * 0.45)) * sideSign;
      a.homeX = a.x;
      a.homeZ = a.z;
      a.vx = 0;
      a.vz = 0;
      a.tackleTimer = 0;
      a.celebrateTimer = 0;
      a.diveDir = 0;
      a.diveTimer = 0;
      a.stunTimer = 0;
      a.facing = sideSign > 0 ? Math.PI : 0;
    });

    const gk = this.actors.find((a) => a.side === restartSide && a.isGk && !a.sentOff);
    if (gk) {
      gk.x = 0;
      gk.z = restartZ;
      gk.facing = inward > 0 ? 0 : Math.PI;
      this.ballOwner = gk;
      this.ballPos.set(0, BALL_RADIUS, restartZ + inward * 0.9);
      this.lastTouchSide = restartSide;
    } else {
      this.ballOwner = null;
      this.ballPos.set(0, BALL_RADIUS, restartZ);
    }

    this.ballVel.set(0, 0, 0);
    this.ballSpin.set(0, 0, 0);
    this.ballMesh.position.copy(this.ballPos);
    this.ballShadow.position.set(this.ballPos.x, 0.03, this.ballPos.z);
    this.pickupLock = 0.25;

    if (!this.isBotVsBot) {
      const defTarget = this.actors.find((a) => a.isUserSide && !a.isGk && !a.sentOff && a.player.position === 'DEF')
        ?? this.actors.find((a) => a.isUserSide && !a.isGk && !a.sentOff);
      if (defTarget) this.controlledActor = defTarget;
    }
  }

  private getAttackGoalZ(side: 'home' | 'away'): number {
    // Half 1: home attacks -Z, away attacks +Z. Half 2 swaps ends.
    const base = side === 'home' ? -1 : 1;
    return base * (this.half === 1 ? 1 : -1) * (PITCH_LENGTH / 2);
  }

  private showBanner(title: string, subtitle: string, tone: MatchHudSnapshot['bannerTone'], duration: number) {
    this.bannerTitle = title;
    this.bannerSubtitle = subtitle;
    this.bannerTone = tone;
    this.bannerTimer = duration;
  }

  private handleKeyDown(e: KeyboardEvent) {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      if (!this.isShowcase && this.phase !== 'paused') e.preventDefault();
    }
    this.keys.add(code);
    this.audio.unlock();

    if (this.isShowcase) return;

    if ((code === 'KeyP' || code === 'Escape') && !this.isOnline) {
      this.setPaused(this.phase !== 'paused');
      return;
    }
    if (code === 'KeyC') {
      this.cycleCamera();
      return;
    }
    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (this.phase === 'paused' || this.phase === 'fulltime') return;

    if (this.isOnline) {
      if ((code === 'Space' || code === 'KeyJ') && !e.repeat) {
        if (this.ballOwner && this.ballOwner === this.controlledActor) {
          this.chargingShot = true;
          this.shotCharge = 0.08;
        } else {
          this.netClient?.sendAction('tackle');
        }
      }
      if ((code === 'KeyK' || code === 'KeyE') && !e.repeat) {
        const inp = this.getUserMoveInput();
        this.netClient?.sendAction('pass', 0.68, inp.x, inp.z);
      }
      if ((code === 'KeyL' || code === 'KeyU') && !e.repeat) {
        const inp = this.getUserMoveInput();
        this.netClient?.sendAction('lob', 0.78, inp.x, inp.z);
      }
      if (code === 'KeyQ' && !e.repeat) {
        this.netClient?.sendAction('switch');
      }
      if (code === 'KeyF' && !e.repeat) {
        this.netClient?.sendAction('tackle');
      }
      return;
    }

    // Player 1 controls
    if ((code === 'Space' || code === 'KeyJ') && !e.repeat) {
      if (this.ballOwner && this.ballOwner.isUserSide) {
        this.chargingShot = true;
        this.shotCharge = 0.08;
      } else {
        this.performTackle();
      }
    }
    if ((code === 'KeyK' || code === 'KeyE') && !e.repeat) {
      this.performPass(false);
    }
    if ((code === 'KeyL' || code === 'KeyU') && !e.repeat) {
      this.performPass(true);
    }
    if (code === 'KeyQ' && !e.repeat) {
      this.switchControlledPlayer();
    }
    if (code === 'KeyF' && !e.repeat) {
      this.performTackle();
    }
    if (code === 'KeyV' && !e.repeat) {
      this.triggerSkillMove();
    }
    if (code === 'KeyR' && !e.repeat && this.config.isTraining) {
      this.resetTrainingBall();
      this.setBotAction('BALL RESET');
    }
    // Live Mid-Match Game Plans (1: Balanced, 2: Possession, 3: Counter, 4: High Press)
    if (!e.repeat) {
      const userSide = this.config.isUserHome ? 'home' : 'away';
      if (code === 'Digit1') this.setTeamStyle(userSide, 'balanced');
      if (code === 'Digit2') this.setTeamStyle(userSide, 'possession');
      if (code === 'Digit3') this.setTeamStyle(userSide, 'counter');
      if (code === 'Digit4') this.setTeamStyle(userSide, 'press');
    }

    // Player 2 controls (Local 2-Player mode)
    if (this.isLocal2P && !e.repeat) {
      if (code === 'Enter' || code === 'Numpad0') {
        if (this.p2Actor && this.ballOwner === this.p2Actor) {
          this.p2ChargingShot = true;
          this.p2ShotCharge = 0.08;
        } else if (this.p2Actor) {
          this.performTackleFor(this.p2Actor);
        }
      }
      if (code === 'Slash') {
        if (this.p2Actor) this.performPassFor(this.p2Actor, this.getP2MoveInput(), false, 0.65, false);
      }
      if (code === 'Period') {
        if (this.p2Actor) this.performPassFor(this.p2Actor, this.getP2MoveInput(), true, 0.78, false);
      }
      if (code === 'Comma') {
        this.switchP2Player();
      }
    }
  }

  private handleKeyUp(e: KeyboardEvent) {
    const code = e.code;
    this.keys.delete(code);
    if ((code === 'Space' || code === 'KeyJ') && this.chargingShot) {
      if (this.isOnline) {
        const power = Math.max(0.28, Math.min(1, this.shotCharge));
        const inp = this.getUserMoveInput();
        this.netClient?.sendAction('shoot', power, inp.x, inp.z);
      } else {
        this.executeUserShot();
      }
      this.chargingShot = false;
      this.shotCharge = 0;
    }
    if (this.isLocal2P && (code === 'Enter' || code === 'Numpad0') && this.p2ChargingShot) {
      if (this.p2Actor) {
        this.executeShotFor(this.p2Actor, this.getP2MoveInput(), this.p2ShotCharge);
      }
      this.p2ChargingShot = false;
      this.p2ShotCharge = 0;
    }
  }

  private handleResize() {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.effectivePixelRatio);
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setPixelRatio(this.effectivePixelRatio);
      this.composer.setSize(w, h);
    }
    this.bloomPass?.resolution.set(Math.max(1, w), Math.max(1, h));
  }

  private getUserMoveInput(): { x: number; z: number; sprint: boolean } {
    let x = this.virtualInput.x;
    let z = this.virtualInput.z;
    if (this.keys.has('KeyA') || (!this.isLocal2P && this.keys.has('ArrowLeft'))) x -= 1;
    if (this.keys.has('KeyD') || (!this.isLocal2P && this.keys.has('ArrowRight'))) x += 1;
    if (this.keys.has('KeyW') || (!this.isLocal2P && this.keys.has('ArrowUp'))) z -= 1;
    if (this.keys.has('KeyS') || (!this.isLocal2P && this.keys.has('ArrowDown'))) z += 1;
    const len = Math.hypot(x, z);
    if (len > 1) {
      x /= len;
      z /= len;
    }
    const sprint = this.virtualInput.sprint || this.keys.has('ShiftLeft') || (!this.isLocal2P && this.keys.has('ShiftRight'));
    return { x, z, sprint };
  }

  private getP2MoveInput(): { x: number; z: number; sprint: boolean } {
    let x = 0;
    let z = 0;
    if (this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('ArrowUp')) z -= 1;
    if (this.keys.has('ArrowDown')) z += 1;
    const len = Math.hypot(x, z);
    if (len > 1) {
      x /= len;
      z /= len;
    }
    return { x, z, sprint: this.keys.has('ShiftRight') };
  }

  private switchP2Player() {
    const candidates = this.actors
      .filter((a) => a.side === 'away' && !a.sentOff && !a.isGk)
      .map((a) => ({ ...a, position: a.player.position, ref: a }));
    const opps = this.actors
      .filter((a) => a.side === 'home' && !a.sentOff)
      .map((a) => ({ ...a, position: a.player.position }));
    const carrierRef = this.ballOwner && this.ballOwner.side === 'home'
      ? { ...this.ballOwner, position: this.ballOwner.player.position }
      : null;

    const best = selectBestSwitchCandidate(
      candidates,
      this.ballPos.x,
      this.ballPos.z,
      this.p2Actor?.id ?? null,
      carrierRef,
      opps,
    );
    if (best) {
      this.p2Actor = best.ref;
    }
  }

  private switchControlledPlayer() {
    const userSide = this.config.isUserHome ? 'home' : 'away';
    const candidates = this.actors
      .filter((a) => a.isUserSide && !a.sentOff && !a.isGk)
      .map((a) => ({ ...a, position: a.player.position, ref: a }));
    const opps = this.actors
      .filter((a) => a.side !== userSide && !a.sentOff)
      .map((a) => ({ ...a, position: a.player.position }));
    const carrierRef = this.ballOwner && this.ballOwner.side !== userSide
      ? { ...this.ballOwner, position: this.ballOwner.player.position }
      : null;

    const best = selectBestSwitchCandidate(
      candidates,
      this.ballPos.x,
      this.ballPos.z,
      this.controlledActor?.id ?? null,
      carrierRef,
      opps,
    );
    if (best) {
      this.controlledActor = best.ref;
      this.setBotAction(`SWITCH · #${best.ref.player.number} ${best.ref.player.shortName}`);
    }
  }

  private findBestPassTarget(from: Actor, dirX: number, dirZ: number): Actor | null {
    const teammates = this.actors.filter((a) => a.side === from.side && a !== from && !a.sentOff);
    let best: Actor | null = null;
    let bestScore = -999;
    const fLen = Math.hypot(dirX, dirZ) || 1;
    const fx = dirX / fLen;
    const fz = dirZ / fLen;

    for (const tm of teammates) {
      const dx = tm.x - from.x;
      const dz = tm.z - from.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 3.5 || dist > 54) continue;
      const align = (dx * fx + dz * fz) / dist;
      const score = align * 1.9 - Math.abs(dist - 16) * 0.03 + (tm.isGk ? -0.9 : 0.25);
      if (score > bestScore) {
        bestScore = score;
        best = tm;
      }
    }
    return best;
  }

  private performPass(lob: boolean, power = 0.62, isThrough = false) {
    const a = this.controlledActor;
    if (!a || this.ballOwner !== a) return;
    this.performPassFor(a, this.getUserMoveInput(), lob, power, isThrough);
  }

  private performPassFor(
    a: Actor,
    inp: { x: number; z: number },
    lob: boolean,
    power = 0.62,
    isThrough = false,
  ) {
    if (this.ballOwner !== a) return;
    const dx = Math.hypot(inp.x, inp.z) > 0.2 ? inp.x : Math.sin(a.facing);
    const dz = Math.hypot(inp.x, inp.z) > 0.2 ? inp.z : Math.cos(a.facing);
    const target = this.findBestPassTarget(a, dx, dz);
    const zDir = Math.sign(this.getAttackGoalZ(a.side));

    let tx = a.x + dx * (isThrough ? 24 : lob ? 22 : 14);
    let tz = a.z + dz * (isThrough ? 24 : lob ? 22 : 14);
    if (target) {
      const leadTime = isThrough ? (lob ? 0.85 : 0.68) : (lob ? 0.55 : 0.34);
      tx = target.x + target.vx * leadTime;
      tz = target.z + target.vz * leadTime + (isThrough ? zDir * 4.5 : 0);
      if (!target.isGk) {
        if (a === this.controlledActor) this.controlledActor = target;
        else if (a === this.p2Actor) this.p2Actor = target;
      }
    }

    const vxRaw = tx - this.ballPos.x;
    const vzRaw = tz - this.ballPos.z;
    const dist = Math.hypot(vxRaw, vzRaw) || 1;
    const powerMul = 0.78 + power * 0.42;
    // Enhanced Passing System: high-passing stars (Pedri, Zidane, Beckham, De Bruyne) zip passes with crisp precision
    const passAssistBoost = 0.94 + Math.max(0, (a.player.attrs.passing - 68) / 160);
    const speed = lob
      ? Math.min(29, Math.max(15, dist * 0.92 * powerMul * passAssistBoost))
      : Math.min(31.5, Math.max(13, dist * 1.28 * powerMul * passAssistBoost));

    this.ballOwner = null;
    this.lastKicker = a;
    this.lastTouchSide = a.side;
    this.pickupLock = 0.24;
    const ballState: BallState = {
      pos: this.ballPos,
      vel: this.ballVel,
      spin: this.ballSpin,
      isWet: this.config.weather === 'rain',
    };
    kickBall(
      ballState,
      (vxRaw / dist) * speed,
      lob ? 7.6 + dist * 0.14 : 0.55,
      (vzRaw / dist) * speed,
      lob ? 2.4 : 0.5,
      lob ? -1.4 : 0,
    );
    a.kickTimer = 0.28;
    a.facing = Math.atan2(vxRaw, vzRaw);
    if (a.side === 'home') this.homePasses++;
    else this.awayPasses++;
    this.audio.playKick(lob ? 0.68 : 0.4 + power * 0.18);
    this.vfx.spawnTurfBurst(a.x, a.z, 8, this.config.weather === 'rain');
    if (isThrough) this.setBotAction(lob ? 'LOFTED THROUGH BALL' : 'THROUGH BALL');
    else if (lob) this.setBotAction('LOFTED PASS');
  }

  private executeUserShot() {
    const a = this.controlledActor;
    if (!a || this.ballOwner !== a) return;
    this.executeShotFor(a, this.getUserMoveInput(), this.shotCharge);
  }

  private executeShotFor(a: Actor, inp: { x: number; z: number }, rawCharge: number) {
    if (this.ballOwner !== a) return;
    const power = Math.max(0.28, Math.min(1, rawCharge));
    const goalZ = this.getAttackGoalZ(a.side);

    // Aim toward goal corner bias based on lateral input
    const aimX = THREE.MathUtils.clamp(inp.x * 3.45 + (a.x * 0.08), -GOAL_WIDTH * 0.52, GOAL_WIDTH * 0.52);
    const dx = aimX - this.ballPos.x;
    const dz = goalZ - this.ballPos.z;
    const dist = Math.hypot(dx, dz) || 1;

    const shootStat = a.player.attrs.shooting / 100;
    const speed = 22 + power * 18 + shootStat * 4.5;
    const vy = 1.6 + power * 6.8 + (Math.random() - 0.5) * 0.9;
    const spinY = -inp.x * (6.5 + power * 5.0); // Satisfying Magnus curl!

    this.ballOwner = null;
    this.lastKicker = a;
    this.lastTouchSide = a.side;
    this.pickupLock = 0.28;
    this.ballVel.set((dx / dist) * speed, vy, (dz / dist) * speed);
    this.ballSpin.set(0, spinY, 0);
    a.kickTimer = 0.28;
    a.facing = Math.atan2(dx, dz);

    // Record shot & xG
    const xg = Math.max(0.03, Math.min(0.65, 1.0 - dist / 46));
    if (a.side === 'home') {
      this.homeShots++;
      this.homeXG += xg;
      if (Math.abs(aimX) < GOAL_WIDTH * 0.54) this.homeOnTarget++;
    } else {
      this.awayShots++;
      this.awayXG += xg;
      if (Math.abs(aimX) < GOAL_WIDTH * 0.54) this.awayOnTarget++;
    }

    this.audio.playKick(0.8 + power * 0.2);
    this.vfx.spawnTurfBurst(a.x, a.z, 18, this.config.weather === 'rain');
    if (power > 0.72) {
      this.vfx.spawnShockwave(a.x, a.z, 0x10b981);
      this.camShake = Math.max(this.camShake, 0.28);
    }
  }

  private performTackle() {
    const a = this.controlledActor;
    if (!a) return;
    this.performTackleFor(a);
  }

  private performTackleFor(a: Actor) {
    if (a.tackleCooldown > 0 || a.tackleTimer > 0) return;
    a.tackleTimer = 0.38;
    a.tackleCooldown = 1.05;
    const lunge = 14.5;
    a.vx = Math.sin(a.facing) * lunge;
    a.vz = Math.cos(a.facing) * lunge;
    this.audio.playTackle();
    this.vfx.spawnTurfBurst(a.x, a.z, 16, this.config.weather === 'rain');

    // Check immediate steal or foul
    if (this.ballOwner && this.ballOwner.side !== a.side) {
      const dist = Math.hypot(a.x - this.ballOwner.x, a.z - this.ballOwner.z);
      if (dist < 2.6) {
        const opp = this.ballOwner;
        const cleanChance = 0.72 + (a.player.attrs.defending - 70) * 0.006;
        if (Math.random() < cleanChance) {
          this.ballOwner = a;
          this.lastTouchSide = a.side;
          opp.stunTimer = 0.7;
          if (a.side === 'home') this.homeTackles++;
          else this.awayTackles++;
        } else {
          // Tactical foul & caution card
          if (a.side === 'home') this.homeFouls++;
          else this.awayFouls++;
          this.issueCard(a, opp);
        }
      }
    }
  }

  private issueCard(offender: Actor, victim: Actor) {
    this.audio.playWhistle('short');
    offender.yellows += 1;
    const isRed = offender.yellows >= 2;
    if (isRed) {
      offender.sentOff = true;
      offender.rig.root.visible = false;
      if (offender.side === 'home') this.homeReds++;
      else this.awayReds++;
      if (this.controlledActor === offender) this.switchControlledPlayer();
      this.events.push({
        minute: Math.min(90, Math.floor(this.matchClock) + 1),
        type: 'red',
        side: offender.side,
        playerName: offender.player.shortName,
      });
      this.showBanner('RED CARD', `${offender.player.shortName} sent off`, 'card', 2.2);
    } else {
      if (offender.side === 'home') this.homeYellows++;
      else this.awayYellows++;
      this.events.push({
        minute: Math.min(90, Math.floor(this.matchClock) + 1),
        type: 'yellow',
        side: offender.side,
        playerName: offender.player.shortName,
      });
      this.showBanner('YELLOW CARD', `${offender.player.shortName} booked`, 'card', 1.8);
    }

    // Award free kick or penalty if inside penalty box
    const ownGoalZ = this.getAttackGoalZ(victim.side);
    const inBox = Math.abs(victim.x) < 15 && Math.abs(victim.z - ownGoalZ) < 14.5;
    if (inBox) {
      this.ballOwner = victim;
      this.ballPos.set(0, BALL_RADIUS, Math.sign(ownGoalZ) * (PITCH_LENGTH / 2 - 10.2));
      this.ballVel.set(0, 0, 0);
      victim.x = this.ballPos.x;
      victim.z = this.ballPos.z + (ownGoalZ < 0 ? 1.2 : -1.2);
      this.showBanner('PENALTY!', `Foul on ${victim.player.shortName}`, 'whistle', 1.9);
      this.events.push({
        minute: Math.min(90, Math.floor(this.matchClock) + 1),
        type: 'penalty',
        side: victim.side,
        playerName: victim.player.shortName,
      });
    } else {
      this.ballOwner = victim;
      this.ballVel.set(0, 0, 0);
    }
  }

  private tick() {
    if (this.disposed) return;
    const now = performance.now();

    // Respect FPS cap on real GPUs when user selects 30/60 FPS battery mode
    if (!this.isSoftwareGl && this.gfx.targetFps < 120) {
      const minInterval = 1000 / this.gfx.targetFps - 1.5;
      if (now - this.lastRenderTime < minInterval) {
        this.frameId = requestAnimationFrame(() => this.tick());
        return;
      }
    }
    this.lastRenderTime = now;

    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastNow) / 1000));
    this.lastNow = now;

    // Live FPS & Adaptive Resolution Scaling
    this.perfAccumTime += rawDt;
    this.perfFrames++;
    if (this.perfAccumTime >= 0.75) {
      this.perfFps = this.perfFrames / this.perfAccumTime;
      this.perfFrameMs = (this.perfAccumTime / this.perfFrames) * 1000;
      this.perfAccumTime = 0;
      this.perfFrames = 0;
      if (!this.isSoftwareGl && this.gfx.adaptiveResolution) {
        const maxDpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetDpr = Math.min(maxDpr, Math.max(1.0, this.gfx.resolutionScale));
        if (this.perfFps < 28 && this.effectivePixelRatio > 0.92) {
          this.effectivePixelRatio = Math.max(0.9, this.effectivePixelRatio - 0.08);
          this.renderer.setPixelRatio(this.effectivePixelRatio);
          this.composer?.setPixelRatio(this.effectivePixelRatio);
        } else if (this.perfFps > 48 && this.effectivePixelRatio < targetDpr) {
          this.effectivePixelRatio = Math.min(targetDpr, this.effectivePixelRatio + 0.08);
          this.renderer.setPixelRatio(this.effectivePixelRatio);
          this.composer?.setPixelRatio(this.effectivePixelRatio);
        }
      }
    }

    const simMul = this.isBotVsBot && !this.isShowcase ? this.botSpeed : 1.0;
    const timeScale = (this.slowMoTimer > 0 ? 0.36 : 1.0) * simMul;
    if (this.slowMoTimer > 0) this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
    const dt = Math.min(0.065, rawDt * timeScale);
    this.elapsed += dt;

    if (this.isShowcase) {
      this.updateShowcase(dt);
    } else if (this.isOnline) {
      this.updateOnlineMirror(dt, rawDt);
    } else if (this.phase !== 'paused') {
      this.updateMatch(dt, rawDt);
    }

    this.updateAtmosphere(rawDt);
    this.stadium?.updateVisuals(this.elapsed, dt, this.crowdExcitement);
    this.vfx.update(dt, this.ballPos, this.ballVel.length(), this.ballSpin.y);
    this.updateCamera(rawDt);

    if (this.gradePass && this.gradePass.enabled) {
      this.gradePass.uniforms.uSpeedBlur.value = 0.0;
      this.gradePass.uniforms.uVignette.value = 0.14;
    }

    const useComposer =
      !this.isSoftwareGl &&
      this.composer &&
      this.gfx.postProcessing &&
      this.gfx.bloomStrength > 0.02;
    if (useComposer) {
      this.composer!.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateShowcase(dt: number) {
    // Gentle atmospheric animation on Title Screen
    this.ballPos.set(Math.sin(this.elapsed * 0.4) * 3.5, BALL_RADIUS + Math.abs(Math.sin(this.elapsed * 1.4)) * 0.15, Math.cos(this.elapsed * 0.3) * 2.5);
    this.ballMesh.position.copy(this.ballPos);
    this.ballMesh.rotation.x += dt * 1.1;
    this.ballShadow.position.set(this.ballPos.x, 0.03, this.ballPos.z);
    this.crowdExcitement = 0.25 + Math.sin(this.elapsed * 0.7) * 0.1;

    this.actors.forEach((a, idx) => {
      const sway = Math.sin(this.elapsed * 0.9 + idx * 1.3) * 1.4;
      a.x = a.homeX + sway;
      a.z = a.homeZ + Math.cos(this.elapsed * 0.7 + idx) * 1.1;
      a.rig.root.position.set(a.x, 0, a.z);
      a.rig.root.rotation.y = Math.atan2(this.ballPos.x - a.x, this.ballPos.z - a.z);
      a.stridePhase += dt * 3.2;
      animatePlayerRig(a.rig, 2.2, a.stridePhase, 0, 0, 0, 0, this.elapsed);
    });
  }

  private updateOnlineMirror(dt: number, rawDt: number) {
    if (this.camShake > 0) this.camShake = Math.max(0, this.camShake - rawDt * 1.4);
    if (this.chargingShot) this.shotCharge = Math.min(1, this.shotCharge + rawDt * 1.18);
    if (this.chargingPass) this.passCharge = Math.min(1, this.passCharge + rawDt * 1.25);

    // Stream local movement input to authoritative WebSocket server
    const inp = this.getUserMoveInput();
    if (this.onlineRole !== 'spectator') {
      this.netClient?.sendInput({ moveX: inp.x, moveZ: inp.z, sprint: inp.sprint });
    }

    const snap = this.latestNetSnap;
    if (!snap) {
      this.emitHudThrottled(rawDt);
      return;
    }

    // Smoothly interpolate ball position & velocity for crisp 60fps broadcast feel
    const lerpRate = Math.min(1, rawDt * 16);
    this.ballPos.x = THREE.MathUtils.lerp(this.ballPos.x, snap.ball.x, lerpRate);
    this.ballPos.y = THREE.MathUtils.lerp(this.ballPos.y, snap.ball.y, lerpRate);
    this.ballPos.z = THREE.MathUtils.lerp(this.ballPos.z, snap.ball.z, lerpRate);
    this.ballVel.set(snap.ball.vx, snap.ball.vy, snap.ball.vz);
    this.ballSpin.set(0, snap.ball.spinY, 0);
    this.ballMesh.position.copy(this.ballPos);
    this.ballMesh.rotation.x += this.ballVel.z * dt * 2.0;
    this.ballMesh.rotation.z -= this.ballVel.x * dt * 2.0;
    this.ballShadow.position.set(this.ballPos.x, 0.03, this.ballPos.z);
    this.ballShadow.scale.setScalar(Math.max(0.45, 1.0 - this.ballPos.y * 0.08));

    const myCtrlIdx = this.onlineRole === 'spectator' ? -1 : this.onlineRole === 'home' ? snap.homeCtrl : snap.awayCtrl;
    const count = Math.min(this.actors.length, snap.actors.length);
    for (let i = 0; i < count; i++) {
      const a = this.actors[i];
      const s = snap.actors[i];
      a.x = THREE.MathUtils.lerp(a.x, s.x, lerpRate);
      a.z = THREE.MathUtils.lerp(a.z, s.z, lerpRate);
      a.vx = s.vx;
      a.vz = s.vz;
      let diffAng = s.facing - a.facing;
      while (diffAng > Math.PI) diffAng -= Math.PI * 2;
      while (diffAng < -Math.PI) diffAng += Math.PI * 2;
      a.facing += diffAng * Math.min(1, rawDt * 16);
      a.stamina = s.stamina;
      a.kickTimer = s.kick;
      a.tackleTimer = s.tackle;
      a.celebrateTimer = s.celebrate;
      a.diveDir = s.dive;

      const spd = Math.hypot(a.vx, a.vz);
      a.stridePhase += dt * (spd * 1.45);
      a.rig.root.position.set(a.x, 0, a.z);
      a.rig.root.rotation.y = a.facing;

      const isActive = i === myCtrlIdx;
      a.rig.cursorRing.visible = isActive;
      a.rig.cursorArrow.visible = isActive;
      a.rig.overheadMarker.visible = isActive;
      if (isActive) {
        a.rig.overheadMarker.position.y = 2.48 + Math.sin(this.elapsed * 5.2) * 0.08;
      }
      a.rig.passRing.visible = false;
      animatePlayerRig(a.rig, spd, a.stridePhase, a.kickTimer, a.tackleTimer, a.celebrateTimer, a.diveDir, this.elapsed);
    }

    this.crowdExcitement = THREE.MathUtils.damp(this.crowdExcitement, Math.abs(this.ballPos.z) > 22 ? 0.55 : 0.22, 1.5, rawDt);
    this.audio.setAmbience(this.crowdExcitement, this.config.weather === 'rain');
    this.stadium?.updateScoreboard(
      this.config.homeClub.code,
      this.config.awayClub.code,
      this.homeScore,
      this.awayScore,
      this.matchClock,
    );
    this.emitHudThrottled(rawDt);
  }

  private updateMatch(dt: number, rawDt: number) {
    if (this.bannerTimer > 0) {
      this.bannerTimer -= rawDt;
      if (this.bannerTimer <= 0) {
        this.bannerTitle = null;
        this.bannerSubtitle = null;
        this.bannerTone = null;
      }
    }
    if (this.botActionTimer > 0) {
      this.botActionTimer -= rawDt;
      if (this.botActionTimer <= 0) {
        this.botActionLabel = null;
      }
    }

    if (this.camShake > 0) this.camShake = Math.max(0, this.camShake - rawDt * 1.4);
    this.crowdExcitement = THREE.MathUtils.damp(this.crowdExcitement, Math.abs(this.ballPos.z) > 22 ? 0.55 : 0.2, 1.5, rawDt);
    this.audio.setAmbience(this.crowdExcitement, this.config.weather === 'rain');

    // Charge shot / ground pass gauge smoothly
    if (this.chargingShot) {
      this.shotCharge = Math.min(1, this.shotCharge + rawDt * 1.18);
    }
    if (this.chargingPass) {
      this.passCharge = Math.min(1, this.passCharge + rawDt * 1.25);
    }
    if (this.p2ChargingShot) {
      this.p2ShotCharge = Math.min(1, this.p2ShotCharge + rawDt * 1.18);
    }

    // Phase timers
    if (this.phase === 'kickoff' || this.phase === 'goal' || this.phase === 'halftime' || this.phase === 'out') {
      this.phaseTimer -= rawDt;
      this.updateBallPhysics(dt);
      this.updateActors(dt);
      if (this.phaseTimer <= 0) {
        if (this.phase === 'kickoff') {
          this.phase = 'live';
        } else if (this.phase === 'goal') {
          const conceded: 'home' | 'away' = this.lastTouchSide === 'home' ? 'away' : 'home';
          const concededClub = conceded === 'home' ? this.config.homeClub : this.config.awayClub;
          this.resetForGoalPostRestart(conceded);
          this.phase = 'kickoff';
          this.phaseTimer = 1.15;
          this.showBanner('GOAL RESTART', `${concededClub.code} starts from goal`, 'whistle', 1.15);
          this.audio.playWhistle('short');
        } else if (this.phase === 'halftime') {
          this.half = 2;
          this.resetPositionsForKickoff('away');
          this.phase = 'kickoff';
          this.phaseTimer = 1.3;
          this.showBanner('SECOND HALF', '45 minutes to play', 'whistle', 1.4);
          this.audio.playWhistle('short');
        } else if (this.phase === 'out') {
          this.phase = 'live';
        }
      }
      this.emitHudThrottled(rawDt);
      return;
    }

    if (this.phase === 'fulltime') {
      this.updateActors(dt);
      this.emitHudThrottled(rawDt);
      return;
    }

    // Training Session continuous loop (no half-time / full-time whistle!)
    if (this.config.isTraining) {
      if (this.pickupLock > 0) this.pickupLock -= dt;
      this.updateActors(dt);
      this.updateBallPhysics(dt);
      const u = this.controlledActor;
      if (u) {
        const res = this.training.update(this.elapsed, this.ballPos, u.x, u.z);
        if (res.hitLabel) {
          this.audio.playNetSwish();
          this.vfx.spawnShockwave(this.ballPos.x, this.ballPos.z, 0xfbbf24);
          this.setBotAction(res.hitLabel);
        }
      }
      this.emitHudThrottled(rawDt);
      return;
    }

    // Advance match clock (90 virtual minutes over durationSeconds real time, scaled by Bot speed)
    const clockRate = 90 / Math.max(45, this.config.durationSeconds);
    this.matchClock += rawDt * clockRate * (this.isBotVsBot ? this.botSpeed : 1);

    if (this.half === 1 && this.matchClock >= 45) {
      this.matchClock = 45;
      this.phase = 'halftime';
      this.phaseTimer = 2.4;
      this.showBanner('HALF TIME', `${this.config.homeClub.code} ${this.homeScore} – ${this.awayScore} ${this.config.awayClub.code}`, 'whistle', 2.4);
      this.events.push({ minute: 45, type: 'halftime', side: 'home', playerName: '' });
      this.audio.playWhistle('double');
      this.emitHud();
      return;
    }

    if (this.half === 2 && this.matchClock >= 90 + this.stoppageTime) {
      this.matchClock = 90;
      this.phase = 'fulltime';
      this.audio.playWhistle('long');
      if (this.homeScore !== this.awayScore) {
        this.audio.playAudienceCheer(0.95, 5.5);
        this.audio.playVictorySong();
      }
      this.showBanner('FULL TIME', `${this.config.homeClub.shortName} ${this.homeScore} – ${this.awayScore} ${this.config.awayClub.shortName}`, 'whistle', 4);
      this.events.push({ minute: 90, type: 'fulltime', side: 'home', playerName: '' });
      this.emitHud();
      const staminaEnd: Record<string, number> = {};
      this.actors.forEach((a) => {
        staminaEnd[a.player.id] = Math.round(a.stamina);
      });
      const motmActor = [...this.actors].sort((a, b) => (b.goals * 4 + b.touches * 0.2) - (a.goals * 4 + a.touches * 0.2))[0];
      const totalPoss = Math.max(1, this.homePossTicks + this.awayPossTicks);
      this.onMatchEnd({
        homeScore: this.homeScore,
        awayScore: this.awayScore,
        homePossession: Math.round((this.homePossTicks / totalPoss) * 100),
        awayPossession: 100 - Math.round((this.homePossTicks / totalPoss) * 100),
        homeShots: this.homeShots,
        awayShots: this.awayShots,
        homeOnTarget: this.homeOnTarget,
        awayOnTarget: this.awayOnTarget,
        homePasses: this.homePasses,
        awayPasses: this.awayPasses,
        homeTackles: this.homeTackles,
        awayTackles: this.awayTackles,
        homeFouls: this.homeFouls,
        awayFouls: this.awayFouls,
        homeXG: Math.round(this.homeXG * 100) / 100,
        awayXG: Math.round(this.awayXG * 100) / 100,
        homeYellows: this.homeYellows,
        awayYellows: this.awayYellows,
        homeReds: this.homeReds,
        awayReds: this.awayReds,
        events: this.events,
        scorers: this.scorers,
        playerStaminaEnd: staminaEnd,
        manOfTheMatch: motmActor ? motmActor.player.name : this.config.homeClub.roster[0].name,
      });
      return;
    }

    if (this.pickupLock > 0) this.pickupLock -= dt;
    this.updateActors(dt);
    this.updateBallPhysics(dt);

    if (this.ballOwner) {
      if (this.ballOwner.side === 'home') this.homePossTicks++;
      else this.awayPossTicks++;
    } else if (this.lastTouchSide === 'home') {
      this.homePossTicks++;
    } else {
      this.awayPossTicks++;
    }

    // Update stadium scoreboard every virtual minute
    this.stadium?.updateScoreboard(
      this.config.homeClub.code,
      this.config.awayClub.code,
      this.homeScore,
      this.awayScore,
      this.matchClock,
    );

    this.emitHudThrottled(rawDt);
  }

  private updateActors(dt: number) {
    const diff = DIFFICULTY_SCALE[this.config.difficulty];
    this.passTargetActor = null;

    // Auto-switch defender if ball is loose and far from current controlled actor
    if (this.controlledActor && this.ballOwner?.side !== (this.config.isUserHome ? 'home' : 'away')) {
      const currDist = Math.hypot(this.controlledActor.x - this.ballPos.x, this.controlledActor.z - this.ballPos.z);
      if (currDist > 18) {
        const nearest = this.actors
          .filter((a) => a.isUserSide && !a.isGk && !a.sentOff)
          .sort((a, b) => Math.hypot(a.x - this.ballPos.x, a.z - this.ballPos.z) - Math.hypot(b.x - this.ballPos.x, b.z - this.ballPos.z))[0];
        if (nearest && Math.hypot(nearest.x - this.ballPos.x, nearest.z - this.ballPos.z) < currDist - 5) {
          this.controlledActor = nearest;
        }
      }
    }

    // Compute subtle pass target preview ring
    if (this.controlledActor && this.ballOwner === this.controlledActor) {
      const inp = this.getUserMoveInput();
      const dx = Math.hypot(inp.x, inp.z) > 0.2 ? inp.x : Math.sin(this.controlledActor.facing);
      const dz = Math.hypot(inp.x, inp.z) > 0.2 ? inp.z : Math.cos(this.controlledActor.facing);
      this.passTargetActor = this.findBestPassTarget(this.controlledActor, dx, dz);
    }

    const activeDefRoles = {
      home: this.getDefensiveRoles('home'),
      away: this.getDefensiveRoles('away'),
    };

    for (const a of this.actors) {
      if (a.sentOff) continue;
      if (a.kickTimer > 0) a.kickTimer = Math.max(0, a.kickTimer - dt);
      if (a.tackleCooldown > 0) a.tackleCooldown = Math.max(0, a.tackleCooldown - dt);
      if (a.stunTimer > 0) a.stunTimer = Math.max(0, a.stunTimer - dt);
      if (a.celebrateTimer > 0) a.celebrateTimer = Math.max(0, a.celebrateTimer - dt);
      if (a.diveTimer > 0) {
        a.diveTimer = Math.max(0, a.diveTimer - dt);
        if (a.diveTimer === 0) a.diveDir = 0;
      }

      const maxSpeedBase = (6.8 + (a.player.attrs.pace / 100) * 3.1) * (a.isUserSide ? 1.0 : diff.speed);
      const fatigueMul = 0.72 + 0.28 * (a.stamina / 100);

      if (a.tackleTimer > 0) {
        a.tackleTimer = Math.max(0, a.tackleTimer - dt);
        a.vx *= Math.pow(0.18, dt);
        a.vz *= Math.pow(0.18, dt);
      } else if (a.stunTimer > 0 || a.celebrateTimer > 0 || this.phase === 'fulltime') {
        a.vx *= Math.pow(0.05, dt);
        a.vz *= Math.pow(0.05, dt);
      } else if (a.isGk) {
        this.updateGoalkeeperAI(a, dt, maxSpeedBase * 0.94, diff.react);
      } else if (!this.isBotVsBot && (a === this.controlledActor || (this.isLocal2P && a === this.p2Actor)) && this.phase === 'live') {
        const inp = a === this.controlledActor ? this.getUserMoveInput() : this.getP2MoveInput();
        const kin = stepPlayerMovement(
          {
            vx: a.vx,
            vz: a.vz,
            facing: a.facing,
            stamina: a.stamina,
            sharpTurnRatio: 0,
          },
          inp,
          maxSpeedBase,
          this.ballOwner === a,
          dt,
        );
        a.vx = kin.vx;
        a.vz = kin.vz;
        a.facing = kin.facing;
        a.stamina = kin.stamina;
        if (kin.sharpTurnRatio > 0.6 && Math.hypot(a.vx, a.vz) > 4.2 && Math.random() < 0.25) {
          this.vfx.spawnTurfBurst(a.x, a.z, 4, this.config.weather === 'rain');
        }
      } else if (this.phase === 'live') {
        const role = activeDefRoles[a.side];
        this.updateOutfieldAI(
          a,
          dt,
          maxSpeedBase * fatigueMul,
          diff,
          role.presser === a,
          role.cover === a,
        );
      } else {
        a.vx *= Math.pow(0.05, dt);
        a.vz *= Math.pow(0.05, dt);
      }

      a.x = THREE.MathUtils.clamp(a.x + a.vx * dt, -PITCH_WIDTH / 2 - 2.5, PITCH_WIDTH / 2 + 2.5);
      a.z = THREE.MathUtils.clamp(a.z + a.vz * dt, -PITCH_LENGTH / 2 - 2.2, PITCH_LENGTH / 2 + 2.2);

      // Soft player-to-player separation so nobody overlaps awkwardly
      for (const other of this.actors) {
        if (other === a || other.sentOff) continue;
        const dx = a.x - other.x;
        const dz = a.z - other.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.001 && d < 1.12) {
          const push = (1.12 - d) * 0.45;
          a.x += (dx / d) * push;
          a.z += (dz / d) * push;
        }
      }

      const spd = Math.hypot(a.vx, a.vz);
      if (spd > 0.4 && a.tackleTimer <= 0) {
        const targetFacing = Math.atan2(a.vx, a.vz);
        let diffAng = targetFacing - a.facing;
        while (diffAng > Math.PI) diffAng -= Math.PI * 2;
        while (diffAng < -Math.PI) diffAng += Math.PI * 2;
        a.facing += diffAng * Math.min(1, dt * 12);
      }

      // Ball possession / dribble pickup
      if (this.phase === 'live' && this.pickupLock <= 0 && a.stunTimer <= 0 && !a.sentOff) {
        const distToBall = Math.hypot(a.x - this.ballPos.x, a.z - this.ballPos.z);
        const reach = a.isGk ? 1.85 : 1.18;
        if (distToBall < reach && this.ballPos.y < (a.isGk ? 2.6 : 1.55)) {
          if (!this.ballOwner) {
            // Diving GK save detection
            if (a.isGk && this.ballVel.length() > 14 && this.lastTouchSide !== a.side) {
              const saveDir = Math.sign(this.ballPos.x - a.x) || 1;
              a.diveDir = saveDir;
              a.diveTimer = 0.48;
              this.audio.playKick(0.5);
              this.showBanner('GREAT SAVE!', a.player.shortName, 'info', 1.2);
              this.events.push({ minute: Math.floor(this.matchClock), type: 'save', side: a.side, playerName: a.player.shortName });
            }
            this.ballOwner = a;
            this.lastTouchSide = a.side;
            a.touches++;
            if (a.isUserSide && !a.isGk) this.controlledActor = a;
            else if (this.isLocal2P && a.side === 'away' && !a.isGk) this.p2Actor = a;
          } else if (this.ballOwner !== a && this.ballOwner.side !== a.side && distToBall < 0.95) {
            // Standing dispossession duel
            const stealProb = (a.player.attrs.defending / 100) * 0.045 * (a.isUserSide || (this.isLocal2P && a.side === 'away') ? 1.45 : diff.press);
            if (Math.random() < stealProb) {
              const prev = this.ballOwner;
              prev.stunTimer = 0.42;
              this.ballOwner = a;
              this.lastTouchSide = a.side;
              this.pickupLock = 0.18;
              a.touches++;
              if (a.isUserSide && !a.isGk) this.controlledActor = a;
              else if (this.isLocal2P && a.side === 'away' && !a.isGk) this.p2Actor = a;
              this.audio.playKick(0.32);
            }
          }
        }
      }

      a.stridePhase += dt * (spd * 1.45);
      a.rig.root.position.set(a.x, 0, a.z);
      a.rig.root.rotation.y = a.facing;
      const isActive = a === this.controlledActor || (this.isLocal2P && a === this.p2Actor);
      a.rig.cursorRing.visible = isActive;
      a.rig.cursorArrow.visible = isActive;
      a.rig.overheadMarker.visible = isActive;
      if (isActive) {
        a.rig.overheadMarker.position.y = 2.48 + Math.sin(this.elapsed * 5.2) * 0.08;
      }
      a.rig.passRing.visible = a === this.passTargetActor && !isActive;
      animatePlayerRig(a.rig, spd, a.stridePhase, a.kickTimer, a.tackleTimer, a.celebrateTimer, a.diveDir, this.elapsed);
    }
  }

  private findClosestOutfield(side: 'home' | 'away'): Actor | null {
    let best: Actor | null = null;
    let bestD = Infinity;
    for (const a of this.actors) {
      if (a.side !== side || a.isGk || a.sentOff) continue;
      const d = Math.hypot(a.x - this.ballPos.x, a.z - this.ballPos.z);
      if (d < bestD) {
        bestD = d;
        best = a;
      }
    }
    return best;
  }

  private getDefensiveRoles(side: 'home' | 'away'): { presser: Actor | null; cover: Actor | null } {
    const out = this.actors
      .filter((a) => a.side === side && !a.isGk && !a.sentOff)
      .sort(
        (a, b) =>
          Math.hypot(a.x - this.ballPos.x, a.z - this.ballPos.z) -
          Math.hypot(b.x - this.ballPos.x, b.z - this.ballPos.z),
      );
    return { presser: out[0] ?? null, cover: out[1] ?? null };
  }

  private pointToSegmentDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
    const abx = bx - ax;
    const abz = bz - az;
    const lenSq = abx * abx + abz * abz;
    if (lenSq < 0.001) return Math.hypot(px - ax, pz - az);
    const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq));
    return Math.hypot(px - (ax + abx * t), pz - (az + abz * t));
  }

  private evaluateBotPass(from: Actor, style: PlayStyleId): { target: Actor; lob: boolean; score: number } | null {
    const attackZ = this.getAttackGoalZ(from.side);
    const zDir = Math.sign(attackZ);
    const teammates = this.actors.filter((a) => a.side === from.side && a !== from && !a.sentOff);
    const opps = this.actors.filter((a) => a.side !== from.side && !a.sentOff);

    let best: { target: Actor; lob: boolean; score: number } | null = null;
    for (const tm of teammates) {
      const dist = Math.hypot(tm.x - from.x, tm.z - from.z);
      if (dist < 4.0 || dist > 48) continue;

      // Measure interception risk along ground pass segment
      let minLaneClear = Infinity;
      for (const op of opps) {
        const dLane = this.pointToSegmentDist(op.x, op.z, from.x, from.z, tm.x, tm.z);
        if (dLane < minLaneClear) minLaneClear = dLane;
      }

      // Measure space around receiver
      let oppNearReceiver = Infinity;
      for (const op of opps) {
        const d = Math.hypot(op.x - tm.x, op.z - tm.z);
        if (d < oppNearReceiver) oppNearReceiver = d;
      }

      const forwardGain = (tm.z - from.z) * zDir; // positive = closer to goal
      const useLob = minLaneClear < 2.25 && dist > 11 && forwardGain > 6 && !tm.isGk;
      const laneScore = useLob ? 4.2 : Math.min(5.0, minLaneClear) * 1.15;
      const spaceScore = Math.min(10, oppNearReceiver) * (style === 'possession' ? 0.65 : 0.42);
      const progWeight = style === 'counter' ? 0.28 : style === 'press' ? 0.2 : style === 'possession' ? 0.08 : 0.16;
      const gkPenalty = tm.isGk ? -5.0 : 0;
      const distPref = style === 'possession' ? -Math.abs(dist - 12) * 0.06 : -Math.abs(dist - 20) * 0.03;

      const score = laneScore + spaceScore + forwardGain * progWeight + distPref + gkPenalty;
      if (!best || score > best.score) {
        best = { target: tm, lob: useLob, score };
      }
    }
    return best;
  }

  private updateGoalkeeperAI(a: Actor, dt: number, speed: number, react: number) {
    const goalZ = -this.getAttackGoalZ(a.side); // Own goal
    const distBallGoal = Math.hypot(this.ballPos.x, this.ballPos.z - goalZ);
    const ballNear = distBallGoal < 20;

    if (this.ballOwner === a) {
      a.vx = 0;
      a.vz = 0;
      a.stunTimer = 0;
      const style = a.side === 'home' ? this.homeStyle : this.awayStyle;
      if (Math.random() < 0.055) {
        const pick = this.evaluateBotPass(a, style);
        const target = pick?.target ?? this.actors.find((tm) => tm.side === a.side && !tm.isGk && !tm.sentOff);
        if (target) {
          const dx = target.x - a.x;
          const dz = target.z - a.z;
          const dist = Math.hypot(dx, dz) || 1;
          const isLob = dist > 20 || style === 'counter';
          this.ballOwner = null;
          this.lastKicker = a;
          this.lastTouchSide = a.side;
          this.pickupLock = 0.35;
          this.ballVel.set((dx / dist) * (isLob ? 24 : 18), isLob ? 6.8 : 0.6, (dz / dist) * (isLob ? 24 : 18));
          a.kickTimer = 0.28;
          this.audio.playKick(0.55);
          if (this.isBotVsBot) this.setBotAction(`${a.player.shortName} DISTRIBUTES`);
        }
      }
      return;
    }

    // Bisector angle positioning + predictive box-shot dive reaction
    const gkPlan = computeGoalkeeperTarget(
      this.ballPos.x,
      this.ballPos.z,
      this.ballVel.x,
      this.ballVel.z,
      goalZ,
      Boolean(this.ballOwner),
    );
    if (gkPlan.shouldDive !== 0 && a.diveTimer <= 0) {
      a.diveDir = gkPlan.shouldDive;
      a.diveTimer = 0.52;
    }

    const dx = gkPlan.targetX - a.x;
    const dz = gkPlan.targetZ - a.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.18) {
      const sp = Math.min(speed * (gkPlan.sweepOut ? 1.08 : 0.86 + react * 0.24), dist * 4.6);
      a.vx = THREE.MathUtils.damp(a.vx, (dx / dist) * sp, 10, dt);
      a.vz = THREE.MathUtils.damp(a.vz, (dz / dist) * sp, 10, dt);
    } else {
      a.vx *= 0.84;
      a.vz *= 0.84;
    }
  }

  private updateOutfieldAI(
    a: Actor,
    dt: number,
    speed: number,
    diff: typeof DIFFICULTY_SCALE[DifficultyLevel],
    isPresser: boolean,
    isCover: boolean,
  ) {
    const attackZ = this.getAttackGoalZ(a.side);
    const ownGoalZ = -attackZ;
    const hasTeamBall = this.ballOwner?.side === a.side;
    const hasBall = this.ballOwner === a;
    const zDir = Math.sign(attackZ);
    const style = a.side === 'home' ? this.homeStyle : this.awayStyle;
    const opps = this.actors.filter((op) => op.side !== a.side && !op.sentOff);

    if (hasBall) {
      const distGoal = Math.hypot(a.x, attackZ - a.z);
      const oppGk = opps.find((o) => o.isGk);

      // 1. Intelligent far-corner finesse shooting with Magnus curl!
      const shootRange = style === 'counter' ? 24 : 21.5;
      const inShootingAngle = Math.abs(a.x) < 16 && distGoal < shootRange;
      const nearestDefDist = opps.reduce((min, o) => Math.min(min, o.isGk ? 99 : Math.hypot(o.x - a.x, o.z - a.z)), 99);
      const shootTrigger = inShootingAngle && (distGoal < 14 || nearestDefDist > 2.4) && Math.random() < (distGoal < 13 ? 0.085 : 0.036) * diff.react;

      if (shootTrigger) {
        // Pick the open far corner away from goalkeeper's current X position
        const gkX = oppGk ? oppGk.x : 0;
        const cornerSide = gkX >= 0 ? -1 : 1;
        const inaccuracy = (1 - diff.shotAcc) * 2.2;
        const aimX = THREE.MathUtils.clamp(
          cornerSide * (GOAL_WIDTH * 0.38) + (Math.random() - 0.5) * inaccuracy,
          -GOAL_WIDTH * 0.48,
          GOAL_WIDTH * 0.48,
        );
        const dx = aimX - a.x;
        const dz = attackZ - a.z;
        const d = Math.hypot(dx, dz) || 1;
        const shotSpd = 26 + (a.player.attrs.shooting / 100) * 10 + Math.random() * 4;
        const curlY = -Math.sign(aimX - a.x) * (5.2 + Math.random() * 3.8);

        this.ballOwner = null;
        this.lastKicker = a;
        this.lastTouchSide = a.side;
        this.pickupLock = 0.28;
        this.ballVel.set((dx / d) * shotSpd, 1.8 + Math.random() * 3.2, (dz / d) * shotSpd);
        this.ballSpin.set(0, curlY, 0);
        a.kickTimer = 0.28;
        a.facing = Math.atan2(dx, dz);

        if (a.side === 'home') {
          this.homeShots++;
          this.homeXG += Math.max(0.04, 1 - d / 44);
          if (Math.abs(aimX) < GOAL_WIDTH * 0.52) this.homeOnTarget++;
        } else {
          this.awayShots++;
          this.awayXG += Math.max(0.04, 1 - d / 44);
          if (Math.abs(aimX) < GOAL_WIDTH * 0.52) this.awayOnTarget++;
        }
        this.audio.playKick(0.84);
        this.vfx.spawnTurfBurst(a.x, a.z, 12, this.config.weather === 'rain');
        if (this.isBotVsBot) this.setBotAction(`${a.player.shortName} FINESSE SHOT`);
        return;
      }

      // 2. Smart lane-evaluated passing (ground triangle or lofted through-ball)
      const underPressure = nearestDefDist < (style === 'possession' ? 6.2 : 4.5);
      const passProb = style === 'possession' ? 0.068 : style === 'counter' ? 0.042 : 0.052;
      if ((underPressure || (distGoal > 24 && Math.random() < 0.02)) && Math.random() < passProb) {
        const best = this.evaluateBotPass(a, style);
        if (best && best.score > 1.8) {
          const tm = best.target;
          const lead = best.lob ? 0.72 : 0.36;
          const tx = tm.x + tm.vx * lead + (best.lob ? 0 : (Math.random() - 0.5) * 0.4);
          const tz = tm.z + tm.vz * lead + (best.lob ? zDir * 3.8 : 0);
          const dx = tx - this.ballPos.x;
          const dz = tz - this.ballPos.z;
          const d = Math.hypot(dx, dz) || 1;
          const passSpd = best.lob ? Math.min(27, Math.max(15, d * 0.94)) : Math.min(26, Math.max(14, d * 1.32));

          this.ballOwner = null;
          this.lastKicker = a;
          this.lastTouchSide = a.side;
          this.pickupLock = 0.26;
          this.ballVel.set((dx / d) * passSpd, best.lob ? 8.2 + d * 0.12 : 0.5, (dz / d) * passSpd);
          this.ballSpin.set(0, best.lob ? 2.4 : 0.4, 0);
          a.kickTimer = 0.28;
          a.facing = Math.atan2(dx, dz);
          if (a.side === 'home') this.homePasses++;
          else this.awayPasses++;
          this.audio.playKick(best.lob ? 0.62 : 0.42);
          if (this.isBotVsBot) {
            this.setBotAction(best.lob ? `${a.player.shortName} THROUGH BALL` : `${a.player.shortName} PASS`);
          }
          return;
        }
      }

      // 3. Evasive 1v1 dribbling toward goal (cuts sideways away from nearest defender!)
      let evadeX = 0;
      let nearestOpp: Actor | null = null;
      let nd = Infinity;
      for (const op of opps) {
        if (op.isGk) continue;
        const d = Math.hypot(op.x - a.x, op.z - a.z);
        if (d < nd) {
          nd = d;
          nearestOpp = op;
        }
      }
      if (nearestOpp && nd < 7.5 && (nearestOpp.z - a.z) * zDir > -1.0) {
        // Steer away from defender laterally
        evadeX = a.x >= nearestOpp.x ? 9.0 : -9.0;
      }
      const targetX = THREE.MathUtils.clamp(a.x * 0.35 + evadeX + Math.sin(this.elapsed * 1.8 + a.slotIndex) * 2.5, -PITCH_WIDTH * 0.4, PITCH_WIDTH * 0.4);
      const dx = targetX - a.x;
      const dz = attackZ - a.z;
      const d = Math.hypot(dx, dz) || 1;
      a.vx = THREE.MathUtils.damp(a.vx, (dx / d) * speed * 0.94, 7.5, dt);
      a.vz = THREE.MathUtils.damp(a.vz, (dz / d) * speed * 0.94, 7.5, dt);
      return;
    }

    // Off-the-ball intelligence
    let tx = a.homeX;
    let tz = a.homeZ;
    let paceMul = 0.8;

    if (!hasTeamBall && isPresser) {
      // Closest defender actively closes down ball carrier (presses faster in High Press)
      tx = this.ballPos.x;
      tz = this.ballPos.z;
      paceMul = style === 'press' ? 1.04 : 0.96;

      // Occasional smart slide/standing tackle from AI defender
      if (
        this.ballOwner &&
        this.ballOwner.side !== a.side &&
        a.tackleCooldown <= 0 &&
        Math.hypot(a.x - this.ballOwner.x, a.z - this.ballOwner.z) < 2.2 &&
        Math.random() < 0.025 * diff.press
      ) {
        a.tackleTimer = 0.34;
        a.tackleCooldown = 1.8;
        a.vx = Math.sin(a.facing) * 12.5;
        a.vz = Math.cos(a.facing) * 12.5;
        this.audio.playTackle();
        this.vfx.spawnTurfBurst(a.x, a.z, 10, this.config.weather === 'rain');
        if (Math.random() < 0.65) {
          this.ballOwner.stunTimer = 0.55;
          this.ballOwner = a;
          this.lastTouchSide = a.side;
          if (a.side === 'home') this.homeTackles++;
          else this.awayTackles++;
          if (this.isBotVsBot) this.setBotAction(`${a.player.shortName} INTERCEPTION`);
        }
      }
    } else if (!hasTeamBall && isCover) {
      // Second defender covers the space between ball and own goal (eFootball cover shadow)
      tx = this.ballPos.x * 0.62;
      tz = this.ballPos.z * 0.68 + ownGoalZ * 0.32;
      paceMul = 0.9;
    } else {
      // Dynamic 4-3-3 & formation shape off-the-ball runs / defensive marking
      const offTarget = computeOffBallTarget(
        { ...a, position: a.player.position },
        hasTeamBall,
        this.ballPos.x,
        this.ballPos.z,
        attackZ,
        style,
        opps.map((o) => ({ ...o, position: o.player.position })),
        this.elapsed,
      );
      tx = offTarget.tx;
      tz = offTarget.tz;
      paceMul = offTarget.paceMul;
    }

    const dx = tx - a.x;
    const dz = tz - a.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.55) {
      const sp = Math.min(speed * paceMul, dist * 2.8);
      a.vx = THREE.MathUtils.damp(a.vx, (dx / dist) * sp, 7.2, dt);
      a.vz = THREE.MathUtils.damp(a.vz, (dz / dist) * sp, 7.2, dt);
    } else {
      a.vx *= Math.pow(0.1, dt);
      a.vz *= Math.pow(0.1, dt);
    }
  }

  private updateBallPhysics(dt: number) {
    const ballState: BallState = {
      pos: this.ballPos,
      vel: this.ballVel,
      spin: this.ballSpin,
      isWet: this.config.weather === 'rain',
    };

    if (this.ballOwner) {
      const o = this.ballOwner;
      const isSprinting = o === this.controlledActor && (this.virtualInput.sprint || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'));
      // Independent forward dribble tap impulse (no rigid locking to player feet)
      applyDribbleTouch(ballState, o.x, o.z, o.vx, o.vz, o.facing, isSprinting, dt);
      this.ballMesh.position.copy(this.ballPos);
      this.ballMesh.rotation.x += this.ballVel.z * dt * 2.25;
      this.ballMesh.rotation.z -= this.ballVel.x * dt * 2.25;
      this.ballShadow.position.set(this.ballPos.x, 0.03, this.ballPos.z);
      this.ballShadow.scale.setScalar(1);
      return;
    }

    const res = stepBallPhysics(ballState, dt, this.phase === 'live', this.phase === 'goal');
    if (res.bounced && res.bounceSpeed > 2.2) {
      this.audio.playKick(0.16);
      if (this.config.weather === 'rain') {
        this.vfx.spawnTurfBurst(this.ballPos.x, this.ballPos.z, 6, true);
      }
    }
    if (res.postHit) {
      this.audio.playPostHit();
      this.camShake = 0.45;
      this.vfx.spawnShockwave(res.postHit.x, res.postHit.z, 0xfbbf24);
      this.showBanner('OFF THE POST!', 'So close', 'info', 1.3);
      this.events.push({
        minute: Math.floor(this.matchClock),
        type: 'post',
        side: res.postHit.z < 0 ? 'home' : 'away',
        playerName: this.lastKicker?.player.shortName ?? '',
      });
      return;
    }
    if (res.crossbarHit) {
      this.audio.playPostHit();
      this.camShake = 0.45;
      this.showBanner('CROSSBAR!', 'Woodwork rattles', 'info', 1.3);
      return;
    }
    if (res.goalEnd !== null) {
      this.handleGoal(res.goalEnd);
      return;
    }
    if (res.outByline) {
      const endSign = Math.sign(this.ballPos.z) || 1;
      const defendingSide: 'home' | 'away' = this.getAttackGoalZ('home') * endSign < 0 ? 'home' : 'away';
      this.resetForGoalPostRestart(defendingSide);
      this.phase = 'out';
      this.phaseTimer = 0.9;
      this.showBanner('GOAL KICK', 'Play resumes from goal', 'info', 0.95);
    }

    this.ballMesh.position.copy(this.ballPos);
    this.ballMesh.rotation.x += this.ballVel.z * dt * 2.0;
    this.ballMesh.rotation.z -= this.ballVel.x * dt * 2.0;
    this.ballShadow.position.set(this.ballPos.x, 0.03, this.ballPos.z);
    const sScale = Math.max(0.45, 1.0 - this.ballPos.y * 0.08);
    this.ballShadow.scale.setScalar(sScale);
  }

  private handleGoal(endSign: -1 | 1) {
    if (this.config.isTraining) {
      const rewardLabel = this.training.addGoalReward();
      if (this.stadium) {
        const ripple = endSign === -1 ? this.stadium.netRippleAway : this.stadium.netRippleHome;
        ripple.strength = 1.0;
        ripple.x = this.ballPos.x;
        ripple.y = this.ballPos.y;
      }
      this.audio.playNetSwish();
      this.audio.playAudienceCheer(0.75, 2.8);
      this.audio.playGoalSong();
      this.vfx.spawnGoalPyro(endSign * (PITCH_LENGTH / 2 + 1.5), this.config.homeClub.primaryColor);
      this.showBanner('TRAINING GOAL', rewardLabel, 'goal', 1.35);
      window.setTimeout(() => {
        if (!this.disposed && this.config.isTraining) this.resetTrainingBall();
      }, 1200);
      this.emitHud();
      return;
    }

    // Which side scored? Attacking that endSign goalZ.
    const scorerSide: 'home' | 'away' = this.getAttackGoalZ('home') * endSign > 0 ? 'home' : 'away';
    if (scorerSide === 'home') this.homeScore++;
    else this.awayScore++;

    const scorerClub = scorerSide === 'home' ? this.config.homeClub : this.config.awayClub;
    const scorerActor = this.lastKicker?.side === scorerSide
      ? this.lastKicker
      : this.actors.find((a) => a.side === scorerSide && !a.isGk) ?? this.actors[0];
    if (scorerActor) scorerActor.goals++;

    const minute = Math.min(90, Math.max(1, Math.floor(this.matchClock) + 1));
    this.scorers.push({
      side: scorerSide,
      playerId: scorerActor.player.id,
      playerName: scorerActor.player.name,
      minute,
    });
    this.events.push({
      minute,
      type: 'goal',
      side: scorerSide,
      playerName: scorerActor.player.shortName,
      detail: scorerClub.shortName,
    });

    // Deform net ripple
    if (this.stadium) {
      const ripple = endSign === -1 ? this.stadium.netRippleAway : this.stadium.netRippleHome;
      ripple.strength = 1.0;
      ripple.x = this.ballPos.x;
      ripple.y = this.ballPos.y;
      this.stadium.updateScoreboard(
        this.config.homeClub.code,
        this.config.awayClub.code,
        this.homeScore,
        this.awayScore,
        this.matchClock,
      );
    }

    this.actors.filter((a) => a.side === scorerSide).forEach((a) => {
      a.celebrateTimer = 2.6;
    });

    this.ballVel.multiplyScalar(0.25);
    this.phase = 'goal';
    this.phaseTimer = 2.8;
    this.slowMoTimer = 0.72;
    this.camShake = 0.55;
    this.crowdExcitement = 1.0;
    this.lastTouchSide = scorerSide;

    this.audio.playNetSwish();
    this.audio.playGoalRoar();
    this.vfx.spawnGoalPyro(endSign * (PITCH_LENGTH / 2 + 1.5), scorerClub.primaryColor);
    this.vfx.spawnShockwave(0, endSign * (PITCH_LENGTH / 2 - 2), 0xfbbf24);
    this.showBanner('GOAL!', `${scorerActor.player.shortName} · ${minute}' (${scorerClub.code})`, 'goal', 2.8);
    this.emitHud();
  }

  private updateCamera(dt: number) {
    if (this.isShowcase) {
      const ang = this.elapsed * 0.14;
      _camPos.set(Math.sin(ang) * 41, 21.5 + Math.sin(ang * 0.65) * 2.8, Math.cos(ang) * 46);
      _camTarget.set(0, 3.8, 0);
      this.camera.position.lerp(_camPos, Math.min(1, dt * 3));
      this.camera.lookAt(_camTarget);
      return;
    }

    if (this.phase === 'goal') {
      const zSign = Math.sign(this.ballPos.z) || 1;
      _camPos.set(this.ballPos.x + 14, 7.5, this.ballPos.z - zSign * 14);
      _camTarget.set(this.ballPos.x, 1.6, this.ballPos.z);
    } else if (this.cameraPreset === 'pro') {
      const zSign = this.half === 1 ? 1 : -1;
      _camPos.set(this.ballPos.x * 0.75, 11.5, this.ballPos.z + zSign * 22);
      _camTarget.set(this.ballPos.x * 0.8, 0.8, this.ballPos.z - zSign * 6);
    } else if (this.cameraPreset === 'dynamic') {
      _camPos.set(this.ballPos.x * 0.65 + 24, 15.5, this.ballPos.z * 0.72 + 12);
      _camTarget.set(this.ballPos.x * 0.65, 0.5, this.ballPos.z * 0.78);
    } else if (this.cameraPreset === 'tactical') {
      _camPos.set(40, 44, this.ballPos.z * 0.38);
      _camTarget.set(0, 0, this.ballPos.z * 0.45);
    } else {
      // Broadcast TV side-view camera with smooth penalty-box zoom-in
      const nearBox = Math.abs(this.ballPos.z) > PITCH_LENGTH / 2 - 16.5 && Math.abs(this.ballPos.x) < 17;
      const boxZoom = nearBox ? 1 : 0;
      _camPos.set(38 - boxZoom * 7.5, 22.5 - boxZoom * 3.8, this.ballPos.z * 0.58 + 2.5);
      _camTarget.set(this.ballPos.x * 0.28, 0.6, this.ballPos.z * 0.72);
    }

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camPos.x, 4.5, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camPos.y, 4.5, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camPos.z, 4.5, dt);

    // Crisp, steady broadcast FOV with subtle penalty-box zoom (no disorienting sprint stretch)
    const inPenaltyBox = this.cameraPreset === 'broadcast' && Math.abs(this.ballPos.z) > PITCH_LENGTH / 2 - 16.5;
    const targetFov = inPenaltyBox ? 42 : 45.5;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 4.0, dt);
    this.camera.updateProjectionMatrix();

    _vecA.set(
      (Math.random() - 0.5) * this.camShake * 0.45,
      (Math.random() - 0.5) * this.camShake * 0.45,
      (Math.random() - 0.5) * this.camShake * 0.45,
    );
    _vecB.copy(_camTarget).add(_vecA);
    this.camera.lookAt(_vecB);
  }

  private emitHudThrottled(rawDt: number) {
    this.hudEmitAccum += rawDt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private emitHud() {
    if (!this.config) return;
    const totalPoss = Math.max(1, this.homePossTicks + this.awayPossTicks);
    const ctrl = this.controlledActor;
    const radar: RadarDot[] = this.actors
      .filter((a) => !a.sentOff)
      .map((a) => ({
        x: THREE.MathUtils.clamp(a.x / (PITCH_WIDTH / 2), -1, 1),
        z: THREE.MathUtils.clamp(a.z / (PITCH_LENGTH / 2), -1, 1),
        side: a.side,
        active: a === this.ballOwner || a === this.controlledActor,
      }));
    radar.push({
      x: THREE.MathUtils.clamp(this.ballPos.x / (PITCH_WIDTH / 2), -1, 1),
      z: THREE.MathUtils.clamp(this.ballPos.z / (PITCH_LENGTH / 2), -1, 1),
      side: 'ball',
    });

    this.onHud({
      phase: this.phase,
      matchClock: this.matchClock,
      stoppageTime: this.stoppageTime,
      half: this.half,
      homeScore: this.homeScore,
      awayScore: this.awayScore,
      homePossession: this.isOnline ? this.netHomePoss : Math.round((this.homePossTicks / totalPoss) * 100),
      controlledName: this.config.isAdminSpectator ? 'ADMIN LIVE' : this.isBotVsBot ? (this.ballOwner ? this.ballOwner.player.shortName : 'AI LIVE') : (ctrl ? ctrl.player.shortName : '—'),
      controlledNumber: (this.config.isAdminSpectator || this.isBotVsBot) ? (this.ballOwner ? this.ballOwner.player.number : 0) : (ctrl ? ctrl.player.number : 0),
      controlledStamina: ctrl ? Math.round(ctrl.stamina) : (this.ballOwner ? Math.round(this.ballOwner.stamina) : 100),
      hasBall: Boolean(ctrl && (this.isOnline ? this.netOwnerIdx === this.actors.indexOf(ctrl) : this.ballOwner === ctrl)),
      shotCharge: this.chargingPass ? this.passCharge : this.shotCharge,
      chargeLabel: this.chargingPass ? 'PASS POWER' : 'SHOT POWER',
      bannerTitle: this.bannerTitle,
      bannerSubtitle: this.bannerSubtitle,
      bannerTone: this.bannerTone,
      cameraPreset: this.cameraPreset,
      weather: this.config.weather,
      muted: this.audio.muted,
      fpsSpeedHint: this.isSoftwareGl ? 'Software' : 'GPU',
      isBotVsBot: this.isBotVsBot,
      botSpeed: this.botSpeed,
      botActionLabel: this.botActionLabel,
      homeStyle: this.homeStyle,
      awayStyle: this.awayStyle,
      radar,
      isOnline: this.isOnline,
      onlineRole: this.onlineRole,
      roomCode: this.roomCode ?? undefined,
      isAdminSpectator: Boolean(this.config.isAdminSpectator),
      isLocal2P: this.isLocal2P,
      isVSAttack: Boolean(this.config.isVSAttack),
      isTraining: Boolean(this.config.isTraining),
      trainingDrill: this.training.drill,
      trainingScore: this.training.score,
      trainingStreak: this.training.streak,
      trainingBest: this.training.bestScore,
      trainingHint: this.training.hint,
      dayNightHour: this.dayNightHour,
      liveFps: Math.round(this.perfFps),
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.keyDownBound);
    window.removeEventListener('keyup', this.keyUpBound);
    window.removeEventListener('resize', this.resizeBound);
    window.removeEventListener('orientationchange', this.resizeBound);
    document.removeEventListener('fullscreenchange', this.resizeBound);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.audio.dispose();
    this.stadium?.dispose();
    this.training.dispose();
    this.vfx.dispose();
    this.composer?.dispose();
    this.actors.forEach((a) => a.rig.dispose());
    this.shadowTex.dispose();
    this.ballTex.dispose();
    this.ballMesh.geometry.dispose();
    (this.ballMesh.material as THREE.Material).dispose();
    this.ballShadow.geometry.dispose();
    (this.ballShadow.material as THREE.Material).dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
