import * as THREE from 'three';
import { PITCH_LENGTH, PITCH_WIDTH } from './textures';

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: THREE.Color;
  gravity: number;
}

export class VFXSystem {
  public group = new THREE.Group();
  private particles: Particle[] = [];
  private particleMesh: THREE.InstancedMesh;
  private maxParticles = 320;
  private dummy = new THREE.Object3D();

  // Ball velocity ribbon trail
  private trailPoints: THREE.Vector3[] = [];
  private trailMeshes: THREE.Mesh[] = [];
  private trailLength = 14;

  // Expanding pitch shockwave ring
  private shockwave: THREE.Mesh;
  private shockwaveTimer = 0;

  // Falling rain streaks
  private rainMesh: THREE.InstancedMesh;
  private rainPositions: Float32Array;
  private rainCount = 720;
  private activeRainCount = 720;
  private rainActive = false;

  // Falling drifting Christmas snowflakes
  private snowMesh: THREE.InstancedMesh;
  private snowPositions: Float32Array;
  private snowPhases: Float32Array;
  private snowCount = 520;
  private activeSnowCount = 520;
  private snowActive = false;

  // Atmospheric floating floodlight mist/dust motes
  private motes: THREE.Points;
  private motePositions: Float32Array;

  constructor() {
    const pGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.maxParticles);
    this.particleMesh.frustumCulled = false;
    this.group.add(this.particleMesh);
    for (let i = 0; i < this.maxParticles; i++) {
      this.dummy.scale.set(0, 0, 0);
      this.dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this.dummy.matrix);
      this.particleMesh.setColorAt(i, new THREE.Color(0xffffff));
    }

    // Ball glowing trail spheres (soft fading ghost ribbon)
    const tGeo = new THREE.SphereGeometry(0.24, 10, 8);
    for (let i = 0; i < this.trailLength; i++) {
      this.trailPoints.push(new THREE.Vector3(0, -10, 0));
      const tMat = new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const m = new THREE.Mesh(tGeo, tMat);
      this.group.add(m);
      this.trailMeshes.push(m);
    }

    // Shockwave ring on pitch for power shots / goals
    this.shockwave = new THREE.Mesh(
      new THREE.RingGeometry(0.6, 1.05, 36),
      new THREE.MeshBasicMaterial({
        color: 0x10b981,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.shockwave.rotation.x = -Math.PI / 2;
    this.shockwave.position.y = 0.05;
    this.group.add(this.shockwave);

    // Instanced diagonal rain streaks
    const rGeo = new THREE.BoxGeometry(0.035, 1.85, 0.035);
    const rMat = new THREE.MeshBasicMaterial({
      color: 0xc2d8eb,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this.rainMesh = new THREE.InstancedMesh(rGeo, rMat, this.rainCount);
    this.rainMesh.frustumCulled = false;
    this.rainMesh.visible = false;
    this.rainPositions = new Float32Array(this.rainCount * 3);
    for (let i = 0; i < this.rainCount; i++) {
      this.rainPositions[i * 3] = (Math.random() - 0.5) * (PITCH_WIDTH + 30);
      this.rainPositions[i * 3 + 1] = Math.random() * 28;
      this.rainPositions[i * 3 + 2] = (Math.random() - 0.5) * (PITCH_LENGTH + 30);
    }
    this.group.add(this.rainMesh);

    // Instanced drifting snowflakes for Christmas Era
    const sGeo = new THREE.OctahedronGeometry(0.11, 0);
    const sMat = new THREE.MeshBasicMaterial({
      color: 0xf4faff,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    this.snowMesh = new THREE.InstancedMesh(sGeo, sMat, this.snowCount);
    this.snowMesh.frustumCulled = false;
    this.snowMesh.visible = false;
    this.snowPositions = new Float32Array(this.snowCount * 3);
    this.snowPhases = new Float32Array(this.snowCount);
    for (let i = 0; i < this.snowCount; i++) {
      this.snowPositions[i * 3] = (Math.random() - 0.5) * (PITCH_WIDTH + 34);
      this.snowPositions[i * 3 + 1] = Math.random() * 28;
      this.snowPositions[i * 3 + 2] = (Math.random() - 0.5) * (PITCH_LENGTH + 34);
      this.snowPhases[i] = Math.random() * Math.PI * 2;
    }
    this.group.add(this.snowMesh);

    // Subtle floating floodlight mist / pollen motes across the pitch
    const moteCount = 180;
    this.motePositions = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      this.motePositions[i * 3] = (Math.random() - 0.5) * (PITCH_WIDTH + 22);
      this.motePositions[i * 3 + 1] = 1.2 + Math.random() * 14;
      this.motePositions[i * 3 + 2] = (Math.random() - 0.5) * (PITCH_LENGTH + 22);
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(this.motePositions, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0xe6f2ff,
      size: 0.12,
      transparent: true,
      opacity: 0.07,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.motes = new THREE.Points(moteGeo, moteMat);
    this.group.add(this.motes);
  }

  public setRain(active: boolean) {
    this.rainActive = active;
    this.rainMesh.visible = active;
  }

  public setSnow(active: boolean) {
    this.snowActive = active;
    this.snowMesh.visible = active;
  }

  public setDetailScale(scale: number) {
    const clamped = Math.max(0.35, Math.min(1.0, scale));
    this.activeRainCount = Math.floor(this.rainCount * clamped);
    this.rainMesh.count = this.activeRainCount;
    this.activeSnowCount = Math.floor(this.snowCount * clamped);
    this.snowMesh.count = this.activeSnowCount;
    this.motes.visible = clamped > 0.45;
  }

  public spawnTurfBurst(x: number, z: number, count = 16, wet = false) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= this.maxParticles) this.particles.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.4 + Math.random() * 4.5;
      const col = wet && i % 3 === 0
        ? new THREE.Color('#dbeafe')
        : i % 2 === 0
          ? new THREE.Color('#2d7a36')
          : new THREE.Color('#4a3c28');
      this.particles.push({
        x,
        y: 0.08,
        z,
        vx: Math.cos(ang) * spd,
        vy: 1.8 + Math.random() * 3.8,
        vz: Math.sin(ang) * spd,
        life: 0,
        maxLife: 0.42 + Math.random() * 0.35,
        size: 0.5 + Math.random() * 0.7,
        color: col,
        gravity: 11.5,
      });
    }
  }

  public spawnShockwave(x: number, z: number, colorHex = 0x10b981) {
    this.shockwave.position.set(x, 0.06, z);
    (this.shockwave.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
    this.shockwaveTimer = 0.65;
  }

  public spawnGoalPyro(goalZ: number, teamColorHex: string) {
    const cTeam = new THREE.Color(teamColorHex);
    const cGold = new THREE.Color('#fbbf24');
    const cWhite = new THREE.Color('#f8fafc');
    [-11, 11].forEach((px) => {
      for (let i = 0; i < 42; i++) {
        if (this.particles.length >= this.maxParticles) this.particles.shift();
        this.particles.push({
          x: px + (Math.random() - 0.5) * 1.4,
          y: 0.4,
          z: goalZ,
          vx: (Math.random() - 0.5) * 8.5,
          vy: 7 + Math.random() * 14,
          vz: (Math.random() - 0.5) * 8.5,
          life: 0,
          maxLife: 1.2 + Math.random() * 1.0,
          size: 0.75 + Math.random() * 0.9,
          color: i % 3 === 0 ? cGold : i % 3 === 1 ? cTeam : cWhite,
          gravity: 8.5,
        });
      }
    });
  }

  public update(dt: number, ballPos: THREE.Vector3, ballSpeed: number, ballSpinY: number) {
    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.04) {
        p.y = 0.04;
        p.vy *= -0.35;
        p.vx *= 0.72;
        p.vz *= 0.72;
      }
    }

    for (let i = 0; i < this.maxParticles; i++) {
      if (i < this.particles.length) {
        const p = this.particles[i];
        const s = p.size * (1 - p.life / p.maxLife);
        this.dummy.position.set(p.x, p.y, p.z);
        this.dummy.scale.set(s, s, s);
        this.dummy.rotation.set(p.life * 6, p.life * 4, 0);
        this.dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, this.dummy.matrix);
        this.particleMesh.setColorAt(i, p.color);
      } else {
        this.dummy.scale.set(0, 0, 0);
        this.dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, this.dummy.matrix);
      }
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;

    // Update glowing ball trail on fast shots / passes
    for (let i = this.trailLength - 1; i > 0; i--) {
      this.trailPoints[i].copy(this.trailPoints[i - 1]);
    }
    this.trailPoints[0].copy(ballPos);

    const trailStrength = Math.max(0, Math.min(1, (ballSpeed - 14) / 22));
    const trailColor = Math.abs(ballSpinY) > 3.5 ? 0xf59e0b : 0x34d399;
    this.trailMeshes.forEach((m, i) => {
      m.position.copy(this.trailPoints[i]);
      const t = 1 - i / this.trailLength;
      m.scale.setScalar(t * (0.65 + trailStrength * 0.55));
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.color.setHex(trailColor);
      mat.opacity = trailStrength * t * 0.48;
    });

    // Update shockwave ring
    if (this.shockwaveTimer > 0) {
      this.shockwaveTimer = Math.max(0, this.shockwaveTimer - dt);
      const t = 1 - this.shockwaveTimer / 0.65;
      this.shockwave.scale.setScalar(1 + t * 5.2);
      (this.shockwave.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.65;
    } else {
      (this.shockwave.material as THREE.MeshBasicMaterial).opacity = 0;
    }

    // Update rain streaks
    if (this.rainActive) {
      for (let i = 0; i < this.activeRainCount; i++) {
        this.rainPositions[i * 3] -= dt * 3.6;
        this.rainPositions[i * 3 + 1] -= dt * 34.0;
        if (this.rainPositions[i * 3 + 1] < 0) {
          this.rainPositions[i * 3] = (Math.random() - 0.5) * (PITCH_WIDTH + 34);
          this.rainPositions[i * 3 + 1] = 24 + Math.random() * 7;
          this.rainPositions[i * 3 + 2] = (Math.random() - 0.5) * (PITCH_LENGTH + 34);
        }
        this.dummy.position.set(
          this.rainPositions[i * 3],
          this.rainPositions[i * 3 + 1],
          this.rainPositions[i * 3 + 2],
        );
        this.dummy.scale.set(1, 1, 1);
        this.dummy.rotation.set(0, 0, -0.1);
        this.dummy.updateMatrix();
        this.rainMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.rainMesh.instanceMatrix.needsUpdate = true;
    }

    // Update drifting Christmas snowflakes
    if (this.snowActive) {
      for (let i = 0; i < this.activeSnowCount; i++) {
        this.snowPhases[i] += dt * 1.4;
        this.snowPositions[i * 3] += Math.sin(this.snowPhases[i]) * dt * 1.35;
        this.snowPositions[i * 3 + 1] -= dt * (2.6 + (i % 4) * 0.45);
        this.snowPositions[i * 3 + 2] += Math.cos(this.snowPhases[i] * 0.7) * dt * 0.9;
        if (this.snowPositions[i * 3 + 1] < 0) {
          this.snowPositions[i * 3] = (Math.random() - 0.5) * (PITCH_WIDTH + 34);
          this.snowPositions[i * 3 + 1] = 24 + Math.random() * 6;
          this.snowPositions[i * 3 + 2] = (Math.random() - 0.5) * (PITCH_LENGTH + 34);
        }
        const scale = 0.65 + (i % 3) * 0.35;
        this.dummy.position.set(
          this.snowPositions[i * 3],
          this.snowPositions[i * 3 + 1],
          this.snowPositions[i * 3 + 2],
        );
        this.dummy.scale.set(scale, scale, scale);
        this.dummy.rotation.set(this.snowPhases[i], this.snowPhases[i] * 0.5, 0);
        this.dummy.updateMatrix();
        this.snowMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.snowMesh.instanceMatrix.needsUpdate = true;
    }

    // Gentle atmospheric drift on floodlight mist motes
    if (this.motes.visible) {
      this.motes.rotation.y += dt * 0.012;
    }
  }

  public dispose() {
    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    this.rainMesh.geometry.dispose();
    (this.rainMesh.material as THREE.Material).dispose();
    this.snowMesh.geometry.dispose();
    (this.snowMesh.material as THREE.Material).dispose();
    this.shockwave.geometry.dispose();
    (this.shockwave.material as THREE.Material).dispose();
    this.motes.geometry.dispose();
    (this.motes.material as THREE.Material).dispose();
    this.trailMeshes.forEach((m) => {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    });
  }
}
