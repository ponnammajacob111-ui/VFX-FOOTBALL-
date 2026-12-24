import * as THREE from 'three';
import { GOAL_HEIGHT, GOAL_WIDTH, PITCH_LENGTH } from './textures';
import type { TrainingDrillId } from './types';

export interface TrainingTarget {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  radius: number;
  active: boolean;
  label: string;
}

const BEST_SCORE_KEY = 'vfx_football_training_best_v1';

export class TrainingSessionManager {
  public group = new THREE.Group();
  public drill: TrainingDrillId = 'free';
  public score = 0;
  public streak = 0;
  public bestScore = 0;
  public hint = 'Open pitch — shoot, curl, dribble, or press R to reset ball';

  private targets: TrainingTarget[] = [];
  private gateMeshes: THREE.Mesh[] = [];
  private coneGeo: THREE.ConeGeometry;
  private ringGeo: THREE.TorusGeometry;
  private groundRingGeo: THREE.RingGeometry;
  private targetMat: THREE.MeshStandardMaterial;
  private gateMat: THREE.MeshStandardMaterial;
  private passedGates = new Set<number>();

  constructor() {
    this.bestScore = this.loadBest();
    this.coneGeo = new THREE.ConeGeometry(0.42, 0.95, 10);
    this.ringGeo = new THREE.TorusGeometry(0.88, 0.1, 10, 28);
    this.groundRingGeo = new THREE.RingGeometry(1.85, 2.35, 32);
    this.groundRingGeo.rotateX(-Math.PI / 2);

    this.targetMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.95,
      roughness: 0.25,
      metalness: 0.35,
    });
    this.gateMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.85,
      roughness: 0.25,
    });
    this.group.visible = false;
  }

  private loadBest(): number {
    try {
      const val = Number(localStorage.getItem(BEST_SCORE_KEY));
      return Number.isFinite(val) && val > 0 ? val : 0;
    } catch {
      return 0;
    }
  }

  private saveBest() {
    try {
      localStorage.setItem(BEST_SCORE_KEY, String(this.bestScore));
    } catch {
      // Ignore quota errors
    }
  }

  public clearMeshes() {
    this.targets.forEach((t) => this.group.remove(t.mesh));
    this.gateMeshes.forEach((m) => this.group.remove(m));
    this.targets = [];
    this.gateMeshes = [];
    this.passedGates.clear();
  }

  public startDrill(drill: TrainingDrillId, resetScore = false) {
    this.clearMeshes();
    this.drill = drill;
    if (resetScore) {
      this.score = 0;
      this.streak = 0;
    }
    this.group.visible = true;

    if (drill === 'free') {
      this.hint = 'Free Practice · Press R anytime to place the ball at your feet';
      return;
    }

    if (drill === 'finishing') {
      this.hint = 'Finishing & Curl · Strike into the glowing gold goal targets!';
      const goalZ = -PITCH_LENGTH / 2 + 0.2;
      const spots = [
        { x: -GOAL_WIDTH * 0.35, y: GOAL_HEIGHT * 0.72, label: 'TOP LEFT BIN' },
        { x: GOAL_WIDTH * 0.35, y: GOAL_HEIGHT * 0.72, label: 'TOP RIGHT BIN' },
        { x: -GOAL_WIDTH * 0.32, y: 0.72, label: 'LOW LEFT CORNER' },
        { x: GOAL_WIDTH * 0.32, y: 0.72, label: 'LOW RIGHT CORNER' },
      ];
      spots.forEach((s) => {
        const mesh = new THREE.Mesh(this.ringGeo, this.targetMat);
        mesh.position.set(s.x, s.y, goalZ);
        this.group.add(mesh);
        this.targets.push({ mesh, x: s.x, y: s.y, z: goalZ, radius: 1.38, active: true, label: s.label });
      });
      return;
    }

    if (drill === 'passing') {
      this.hint = 'Precision Passing · Thread ground or lofted passes into glowing rings!';
      this.spawnNextPassRing();
      return;
    }

    if (drill === 'slalom') {
      this.hint = 'Dribbling Slalom · Weave through every cone gate toward goal!';
      const gates = [
        { x: -5.5, z: -4 },
        { x: 5.5, z: -12 },
        { x: -4.8, z: -20 },
        { x: 3.5, z: -27 },
      ];
      gates.forEach((g) => {
        const coneL = new THREE.Mesh(this.coneGeo, this.gateMat);
        coneL.position.set(g.x - 2.1, 0.48, g.z);
        const coneR = new THREE.Mesh(this.coneGeo, this.gateMat);
        coneR.position.set(g.x + 2.1, 0.48, g.z);
        const floor = new THREE.Mesh(this.groundRingGeo, this.gateMat);
        floor.scale.set(0.85, 0.85, 0.85);
        floor.position.set(g.x, 0.04, g.z);
        this.group.add(coneL, coneR, floor);
        this.gateMeshes.push(coneL, coneR, floor);
        this.targets.push({ mesh: floor, x: g.x, y: 0.25, z: g.z, radius: 2.3, active: true, label: 'GATE' });
      });
    }
  }

  private spawnNextPassRing() {
    this.clearMeshes();
    const rx = (Math.random() - 0.5) * 32;
    const rz = -6 - Math.random() * 26;
    const mesh = new THREE.Mesh(this.groundRingGeo, this.targetMat);
    mesh.position.set(rx, 0.05, rz);
    this.group.add(mesh);
    this.targets.push({ mesh, x: rx, y: 0.25, z: rz, radius: 2.55, active: true, label: 'TARGET ZONE' });
  }

  public addGoalReward(): string {
    this.streak += 1;
    const pts = 100 + Math.min(200, this.streak * 25);
    this.score += pts;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      this.saveBest();
    }
    return `+${pts} GOAL · STREAK x${this.streak}`;
  }

  public update(
    time: number,
    ballPos: THREE.Vector3,
    playerX: number,
    playerZ: number,
  ): { hitLabel: string | null; drillCompleted: boolean } {
    if (!this.group.visible) return { hitLabel: null, drillCompleted: false };

    let hitLabel: string | null = null;
    let drillCompleted = false;

    for (let i = 0; i < this.targets.length; i++) {
      const t = this.targets[i];
      if (!t.active) continue;
      const pulse = 1 + Math.sin(time * 5 + i) * 0.08;
      if (this.drill === 'finishing') {
        t.mesh.scale.setScalar(pulse);
        const dist = Math.hypot(ballPos.x - t.x, ballPos.y - t.y, ballPos.z - t.z);
        if (dist < t.radius) {
          t.active = false;
          t.mesh.visible = false;
          this.streak += 1;
          const pts = 150 + this.streak * 25;
          this.score += pts;
          if (this.score > this.bestScore) {
            this.bestScore = this.score;
            this.saveBest();
          }
          hitLabel = `${t.label}! +${pts}`;
          if (this.targets.every((x) => !x.active)) {
            drillCompleted = true;
            this.startDrill('finishing', false);
          }
        }
      } else if (this.drill === 'passing') {
        t.mesh.scale.setScalar(pulse);
        const dist = Math.hypot(ballPos.x - t.x, ballPos.z - t.z);
        if (dist < t.radius && ballPos.y < 1.8) {
          this.streak += 1;
          const pts = 100 + this.streak * 20;
          this.score += pts;
          if (this.score > this.bestScore) {
            this.bestScore = this.score;
            this.saveBest();
          }
          hitLabel = `PINPOINT PASS! +${pts}`;
          this.spawnNextPassRing();
          break;
        }
      } else if (this.drill === 'slalom') {
        t.mesh.scale.setScalar(0.85 * pulse);
        if (!this.passedGates.has(i)) {
          const dist = Math.hypot(playerX - t.x, playerZ - t.z);
          if (dist < t.radius) {
            this.passedGates.add(i);
            t.active = false;
            t.mesh.visible = false;
            this.streak += 1;
            const pts = 75 + this.streak * 15;
            this.score += pts;
            if (this.score > this.bestScore) {
              this.bestScore = this.score;
              this.saveBest();
            }
            hitLabel = `GATE ${this.passedGates.size}/${this.targets.length} · +${pts}`;
            if (this.passedGates.size === this.targets.length) {
              hitLabel = 'SLALOM COMPLETE! +250';
              this.score += 250;
              if (this.score > this.bestScore) {
                this.bestScore = this.score;
                this.saveBest();
              }
              drillCompleted = true;
              this.startDrill('slalom', false);
            }
          }
        }
      }
    }

    return { hitLabel, drillCompleted };
  }

  public stop() {
    this.clearMeshes();
    this.group.visible = false;
  }

  public dispose() {
    this.clearMeshes();
    this.coneGeo.dispose();
    this.ringGeo.dispose();
    this.groundRingGeo.dispose();
    this.targetMat.dispose();
    this.gateMat.dispose();
  }
}
