import * as THREE from 'three';
import type { StadiumBiome } from './stadiums';

export interface WorldEnvironmentRig {
  group: THREE.Group;
  update: (time: number, sunDir: THREE.Vector3, skyColor: THREE.Color, horizonColor: THREE.Color, isNight: boolean, isRain: boolean) => void;
  setDetailScale: (scale: number) => void;
  dispose: () => void;
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function biomeSeed(biome: StadiumBiome): number {
  switch (biome) {
    case 'arctic-winter': return 110421;
    case 'alpine-snow': return 220837;
    case 'desert-gold': return 330911;
    case 'tropical': return 440193;
    case 'coastal-bay': return 550287;
    case 'historic-brick': return 660419;
    default: return 202705;
  }
}

function terrainHeight(x: number, z: number, biome: StadiumBiome): number {
  const dist = Math.hypot(x, z);
  if (dist < 105) return -0.35;

  const angle = Math.atan2(z, x);
  const hasBay = biome === 'coastal-bay' || biome === 'tropical' || biome === 'european-city';
  const bayMask = hasBay ? Math.max(0, Math.min(1, 1 - Math.abs(angle + 0.55) / (biome === 'coastal-bay' ? 1.15 : 0.85))) : 0;
  const bayBlend = Math.pow(bayMask, 1.7) * Math.max(0, Math.min(1, (dist - 122) / 38));

  const ridgeScale = biome === 'alpine-snow' ? 1.75 : biome === 'arctic-winter' ? 1.2 : biome === 'desert-gold' ? 0.55 : 1.0;
  const ridgeBlend = Math.max(0, Math.min(1, (dist - 138) / 82));
  const n1 = Math.sin(x * 0.017 + 0.8) * Math.cos(z * 0.015 - 0.5);
  const n2 = Math.sin((x + z) * 0.028) * 0.5;
  const n3 = Math.cos(x * 0.052 - z * 0.044) * 0.28;
  const n4 = Math.sin(x * 0.095 + z * 0.072) * 0.14;
  const rawPeak = Math.max(0, n1 + n2 + n3 + n4 + (biome === 'desert-gold' ? 0.45 : 0.72));
  let mountainY = ridgeBlend * ridgeBlend * rawPeak * 64 * ridgeScale;

  if (biome === 'desert-gold') {
    const dune = Math.sin(x * 0.032 + Math.cos(z * 0.024) * 2.2) * 0.5 + 0.5;
    mountainY = ridgeBlend * (12 * dune + rawPeak * 18);
  }

  const shoreDrop = bayBlend * 9.5;
  return -0.35 + mountainY * (1 - bayBlend * 0.92) - shoreDrop;
}

function createRoadTexture(maxAniso: number, biome: StadiumBiome): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  if (biome === 'arctic-winter' || biome === 'alpine-snow') {
    ctx.fillStyle = '#4f6070';
  } else if (biome === 'desert-gold') {
    ctx.fillStyle = '#4c4134';
  } else {
    ctx.fillStyle = '#252a30';
  }
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6000; i++) {
    const v = 28 + Math.floor(Math.random() * 28);
    ctx.fillStyle = biome === 'arctic-winter' || biome === 'alpine-snow'
      ? `rgba(210,230,248,${Math.random() * 0.22})`
      : `rgba(${v},${v + 2},${v + 5},0.35)`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  ctx.fillStyle = 'rgba(235, 240, 245, 0.65)';
  ctx.fillRect(16, 0, 8, 512);
  ctx.fillRect(488, 0, 8, 512);
  ctx.fillStyle = biome === 'desert-gold' ? 'rgba(250, 204, 21, 0.8)' : 'rgba(245, 200, 75, 0.72)';
  for (let y = 0; y < 512; y += 64) {
    ctx.fillRect(252, y, 8, 36);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 20);
  tex.anisotropy = maxAniso;
  return tex;
}

function createBuildingFacadeTexture(seed: number, maxAniso: number, biome: StadiumBiome): THREE.CanvasTexture {
  const rng = seededRandom(seed);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  if (biome === 'historic-brick') {
    const r = 108 + Math.floor(rng() * 34);
    ctx.fillStyle = `rgb(${r},${54 + Math.floor(rng() * 18)},${46 + Math.floor(rng() * 14)})`;
  } else if (biome === 'desert-gold') {
    const v = 135 + Math.floor(rng() * 45);
    ctx.fillStyle = `rgb(${v},${v - 20},${v - 54})`;
  } else if (biome === 'tropical') {
    const hues = ['#c9a980', '#b46f5c', '#4a7b8c', '#c8b89b'];
    ctx.fillStyle = hues[Math.floor(rng() * hues.length)];
  } else if (biome === 'coastal-bay') {
    const v = 170 + Math.floor(rng() * 42);
    ctx.fillStyle = `rgb(${v},${v + 8},${v + 18})`;
  } else if (biome === 'arctic-winter' || biome === 'alpine-snow') {
    ctx.fillStyle = '#5a3a22';
  } else {
    const baseTone = 28 + Math.floor(rng() * 26);
    ctx.fillStyle = `rgb(${baseTone},${baseTone + 8},${baseTone + 18})`;
  }
  ctx.fillRect(0, 0, 256, 512);

  const rows = biome === 'historic-brick' || biome === 'alpine-snow' || biome === 'arctic-winter' ? 8 : 20;
  const cols = biome === 'historic-brick' || biome === 'alpine-snow' || biome === 'arctic-winter' ? 4 : 8;
  const rw = 256 / cols;
  const rh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    ctx.fillStyle = 'rgba(10,16,24,0.38)';
    ctx.fillRect(0, r * rh, 256, 3);
    for (let col = 0; col < cols; col++) {
      const lit = rng() > (biome === 'arctic-winter' || biome === 'alpine-snow' ? 0.35 : 0.56);
      if (lit) {
        ctx.fillStyle = rng() > 0.35
          ? `rgba(255, 220, 148, ${0.48 + rng() * 0.45})`
          : `rgba(170, 220, 255, ${0.4 + rng() * 0.42})`;
      } else {
        ctx.fillStyle = 'rgba(42, 62, 86, 0.5)';
      }
      ctx.fillRect(col * rw + 5, r * rh + 6, rw - 10, rh - 10);
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      ctx.fillRect(col * rw + 5, r * rh + 6, rw - 10, 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

function createSoftCloudTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 128);
  const puffs = [
    [68, 72, 46],
    [118, 56, 56],
    [168, 70, 48],
    [136, 80, 44],
    [94, 82, 40],
  ];
  for (const [x, y, r] of puffs) {
    const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.68)');
    g.addColorStop(0.55, 'rgba(235,244,255,0.32)');
    g.addColorStop(1, 'rgba(220,235,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildWorldEnvironment(maxAniso: number, biome: StadiumBiome = 'european-city'): WorldEnvironmentRig {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const rng = seededRandom(biomeSeed(biome));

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

  const isSnowBiome = biome === 'arctic-winter' || biome === 'alpine-snow';
  const isDesert = biome === 'desert-gold';
  const isTropical = biome === 'tropical';

  // 1. Sculpted Biome Terrain
  const terrainSize = 680;
  const terrainSegs = 128;
  const terrainGeo = trackGeo(new THREE.PlaneGeometry(terrainSize, terrainSize, terrainSegs, terrainSegs));
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const h = terrainHeight(x, z, biome);
    posAttr.setY(i, h);

    if (isSnowBiome) {
      if (h < 2.5) {
        const s = 0.84 + rng() * 0.08;
        tmpColor.setRGB(s * 0.94, s * 0.97, Math.min(1, s * 1.03));
      } else if (h < 20) {
        const t = (h - 2.5) / 17.5;
        tmpColor.setRGB(0.45 + t * 0.25, 0.54 + t * 0.24, 0.64 + t * 0.24);
      } else {
        tmpColor.setRGB(0.92, 0.96, 1.0);
      }
    } else if (isDesert) {
      const v = rng() * 0.07;
      if (h < 3) {
        tmpColor.setRGB(0.79 + v, 0.64 + v * 0.8, 0.41 + v * 0.5);
      } else {
        const t = Math.min(1, (h - 3) / 22);
        tmpColor.setRGB(0.74 - t * 0.14 + v, 0.56 - t * 0.14 + v, 0.34 - t * 0.08);
      }
    } else if (isTropical) {
      if (h < -1.1) {
        tmpColor.setHex(0xd4b686);
      } else if (h < 14) {
        const v = rng() * 0.08;
        tmpColor.setRGB(0.11 + v * 0.3, 0.36 + v * 0.8, 0.15 + v * 0.3);
      } else if (h < 30) {
        tmpColor.setRGB(0.24, 0.31, 0.20);
      } else {
        tmpColor.setRGB(0.42, 0.44, 0.42);
      }
    } else {
      if (h < -1.1) {
        tmpColor.setHex(0x8e7c5d);
      } else if (h < 1.8) {
        const v = rng() * 0.08;
        if (biome === 'historic-brick') {
          tmpColor.setRGB(0.15 + v * 0.3, 0.23 + v * 0.6, 0.13 + v * 0.25);
        } else {
          tmpColor.setRGB(0.14 + v * 0.4, 0.24 + v * 0.8, 0.12 + v * 0.35);
        }
      } else if (h < 16) {
        tmpColor.setRGB(0.13, 0.21 + (h / 16) * 0.05, 0.12);
      } else if (h < 34) {
        const t = (h - 16) / 18;
        tmpColor.setRGB(0.24 + t * 0.14, 0.25 + t * 0.12, 0.26 + t * 0.12);
      } else {
        const t = Math.min(1, (h - 34) / 18);
        tmpColor.setRGB(0.55 + t * 0.34, 0.58 + t * 0.34, 0.64 + t * 0.32);
      }
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = trackMat(new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: isSnowBiome ? 0.72 : 0.92,
    metalness: isSnowBiome ? 0.06 : 0.04,
  }));
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // 2. Water Bay (turquoise in tropical/coastal, glacial sheen in arctic, deep slate in city)
  const waterGeo = trackGeo(new THREE.CircleGeometry(330, 72));
  waterGeo.rotateX(-Math.PI / 2);
  const waterUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.4, 0.6, 0.3).normalize() },
    uSkyColor: { value: new THREE.Color(0x1f3d68) },
    uHorizonColor: { value: new THREE.Color(0x2d4b6e) },
    uDeepColor: { value: new THREE.Color(isTropical || biome === 'coastal-bay' ? 0x0a4a6e : 0x092234) },
    uShallowColor: { value: new THREE.Color(isTropical ? 0x1ea896 : biome === 'coastal-bay' ? 0x1b80a8 : 0x165a6e) },
    uSpecIntensity: { value: 1.0 },
  };
  const waterMat = trackMat(new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      void main() {
        vec3 p = position;
        float w1 = sin(p.x * 0.08 + uTime * 1.1) * 0.22;
        float w2 = cos(p.z * 0.11 - uTime * 0.85) * 0.18;
        float w3 = sin((p.x + p.z) * 0.21 + uTime * 1.65) * 0.09;
        p.y += w1 + w2 + w3;
        vec3 nx = vec3(1.0, cos(p.x * 0.08 + uTime * 1.1) * 0.08 * 0.22 + cos((p.x + p.z) * 0.21 + uTime * 1.65) * 0.21 * 0.09, 0.0);
        vec3 nz = vec3(0.0, -sin(p.z * 0.11 - uTime * 0.85) * 0.11 * 0.18 + cos((p.x + p.z) * 0.21 + uTime * 1.65) * 0.21 * 0.09, 1.0);
        vNormal = normalize(cross(nz, nx));
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform vec3 uSkyColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform float uSpecIntensity;
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 ripple = vec3(
          sin(vWorldPos.x * 0.55 + uTime * 2.1) * 0.05,
          0.0,
          cos(vWorldPos.z * 0.48 - uTime * 1.8) * 0.05
        );
        vec3 N = normalize(vNormal + ripple);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);
        vec3 reflCol = mix(uHorizonColor, uSkyColor, clamp(N.y * 0.7, 0.0, 1.0));
        float dist = length(vWorldPos.xz);
        float shoreBlend = smoothstep(115.0, 170.0, dist);
        vec3 baseCol = mix(uShallowColor, uDeepColor, shoreBlend);
        vec3 color = mix(baseCol, reflCol, clamp(fresnel * 0.92 + 0.12, 0.0, 0.95));
        vec3 H = normalize(uSunDir + V);
        float spec = pow(max(dot(N, H), 0.0), 140.0) * 2.4 * uSpecIntensity;
        float wideSpec = pow(max(dot(N, H), 0.0), 22.0) * 0.35 * uSpecIntensity;
        color += mix(uHorizonColor, vec3(1.0, 0.96, 0.88), 0.75) * (spec + wideSpec);
        float foam = smoothstep(0.0, 1.0, sin(dist * 0.45 - uTime * 1.7) * 0.5 + 0.5) * (1.0 - smoothstep(115.0, 134.0, dist));
        color = mix(color, vec3(0.84, 0.92, 0.96), foam * 0.28);
        float distFade = 1.0 - smoothstep(235.0, 328.0, dist);
        gl_FragColor = vec4(color, 0.86 * distFade);
      }
    `,
  }));
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = -2.35;
  if (!isSnowBiome && !isDesert) {
    group.add(waterMesh);
  }

  // 3. Boulevard Ring Road
  const roadTex = trackTex(createRoadTexture(maxAniso, biome));
  const roadMat = trackMat(new THREE.MeshStandardMaterial({
    map: roadTex,
    roughness: 0.78,
    metalness: 0.08,
  }));
  const roadRingGeo = trackGeo(new THREE.RingGeometry(82, 92, 64));
  roadRingGeo.rotateX(-Math.PI / 2);
  const roadRing = new THREE.Mesh(roadRingGeo, roadMat);
  roadRing.position.y = -0.11;
  roadRing.receiveShadow = true;
  group.add(roadRing);

  const curbGeo = trackGeo(new THREE.RingGeometry(92, 95, 64));
  curbGeo.rotateX(-Math.PI / 2);
  const curbMat = trackMat(new THREE.MeshStandardMaterial({
    color: isSnowBiome ? 0xdce8f4 : isDesert ? 0xc8a46e : 0x5c6672,
    roughness: 0.86,
    metalness: 0.06,
  }));
  const curb = new THREE.Mesh(curbGeo, curbMat);
  curb.position.y = -0.09;
  group.add(curb);

  // 4. Biome Buildings (skyscrapers in city, brick rowhouses, golden towers in desert, cozy wooden chalets in snow!)
  const facadeTexA = trackTex(createBuildingFacadeTexture(101 + biomeSeed(biome) % 97, maxAniso, biome));
  const facadeTexB = trackTex(createBuildingFacadeTexture(202 + biomeSeed(biome) % 89, maxAniso, biome));
  const facadeMatA = trackMat(new THREE.MeshPhysicalMaterial({
    map: facadeTexA,
    emissiveMap: facadeTexA,
    emissive: new THREE.Color(isDesert ? 0xfcd34d : 0xffe0ad),
    emissiveIntensity: 0.55,
    roughness: biome === 'historic-brick' || isSnowBiome ? 0.72 : 0.25,
    metalness: biome === 'historic-brick' || isSnowBiome ? 0.12 : 0.45,
    clearcoat: isSnowBiome ? 0.1 : 0.65,
    clearcoatRoughness: 0.18,
  }));
  const facadeMatB = trackMat(new THREE.MeshPhysicalMaterial({
    map: facadeTexB,
    emissiveMap: facadeTexB,
    emissive: new THREE.Color(0xc5e4ff),
    emissiveIntensity: 0.48,
    roughness: biome === 'historic-brick' || isSnowBiome ? 0.68 : 0.22,
    metalness: biome === 'historic-brick' || isSnowBiome ? 0.12 : 0.52,
    clearcoat: isSnowBiome ? 0.1 : 0.72,
    clearcoatRoughness: 0.16,
  }));
  const roofCapMat = trackMat(new THREE.MeshStandardMaterial({
    color: isSnowBiome ? 0xf0f7ff : biome === 'historic-brick' ? 0x452d2a : 0x1e2833,
    roughness: 0.68,
    metalness: isSnowBiome ? 0.08 : 0.3,
  }));
  const beaconMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  const unitBox = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const chaletRoofGeo = trackGeo(new THREE.ConeGeometry(1, 1, 4));
  chaletRoofGeo.rotateY(Math.PI / 4);
  const beaconGeo = trackGeo(new THREE.SphereGeometry(0.45, 6, 6));

  const buildingCount = isSnowBiome ? 20 : biome === 'desert-gold' ? 24 : biome === 'historic-brick' ? 32 : 42;
  for (let i = 0; i < buildingCount; i++) {
    const ang = (i / buildingCount) * Math.PI * 2 + (rng() - 0.5) * 0.1;
    if ((biome === 'coastal-bay' || biome === 'tropical' || biome === 'european-city') && Math.abs(ang + 0.55) < 0.65) {
      continue;
    }

    const radius = (isSnowBiome ? 108 : 112) + rng() * 44;
    const bx = Math.cos(ang) * radius;
    const bz = Math.sin(ang) * radius;
    const by = Math.max(-0.3, terrainHeight(bx, bz, biome));
    let bw = 9 + rng() * 12;
    let bd = 9 + rng() * 12;
    let bh = 14 + rng() * 46 + (i % 5 === 0 ? 22 : 0);

    if (isSnowBiome) {
      // Low cozy alpine chalets & North Pole cabins (NO skyscrapers!)
      bw = 10 + rng() * 6;
      bd = 8 + rng() * 5;
      bh = 6.5 + rng() * 5;
    } else if (biome === 'historic-brick') {
      bw = 11 + rng() * 8;
      bd = 9 + rng() * 6;
      bh = 9 + rng() * 14;
    } else if (biome === 'desert-gold') {
      bh = i % 3 === 0 ? 34 + rng() * 42 : 12 + rng() * 20;
    } else if (biome === 'tropical') {
      bh = 8 + rng() * 22;
    }

    const bldg = new THREE.Mesh(unitBox, i % 2 === 0 ? facadeMatA : facadeMatB);
    bldg.scale.set(bw, bh, bd);
    bldg.position.set(bx, by + bh / 2, bz);
    bldg.rotation.y = ang + Math.PI * 0.5 + (rng() - 0.5) * 0.25;
    group.add(bldg);

    if (isSnowBiome) {
      // Pitched snow-blanketed chalet roof!
      const roof = new THREE.Mesh(chaletRoofGeo, roofCapMat);
      roof.scale.set(bw * 0.88, 5.2, bd * 0.88);
      roof.position.set(bx, by + bh + 2.5, bz);
      roof.rotation.y = bldg.rotation.y;
      group.add(roof);
    } else {
      const crown = new THREE.Mesh(unitBox, roofCapMat);
      crown.scale.set(bw * 0.62, 2.2, bd * 0.62);
      crown.position.set(bx, by + bh + 1.1, bz);
      crown.rotation.y = bldg.rotation.y;
      group.add(crown);

      if (bh > 42) {
        const beacon = new THREE.Mesh(beaconGeo, beaconMat);
        beacon.position.set(bx, by + bh + 2.8, bz);
        group.add(beacon);
      }
    }
  }

  // 5. Biome Trees (snowy spruce pines in winter, palms in desert/tropical, lush broadleaf elsewhere)
  const treeCount = isDesert ? 68 : 150;
  const dummy = new THREE.Object3D();
  const cLeaf = new THREE.Color();

  if (isSnowBiome) {
    // Tiered pine conifers with snowy white upper tips
    const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.42, 4.2, 6));
    const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.94 }));
    const pineLowerGeo = trackGeo(new THREE.ConeGeometry(3.0, 6.2, 7));
    const pineUpperGeo = trackGeo(new THREE.ConeGeometry(2.1, 4.8, 7));
    const pineMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x164a32, roughness: 0.85 }));
    const snowCapMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xeaf4fc, roughness: 0.72 }));

    const treeTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const pineLower = new THREE.InstancedMesh(pineLowerGeo, pineMat, treeCount);
    const pineUpper = new THREE.InstancedMesh(pineUpperGeo, snowCapMat, treeCount);
    let placed = 0;
    for (let attempt = 0; attempt < 480 && placed < treeCount; attempt++) {
      const ang = rng() * Math.PI * 2;
      const rad = 96 + rng() * 76;
      const tx = Math.cos(ang) * rad;
      const tz = Math.sin(ang) * rad;
      const ty = terrainHeight(tx, tz, biome);
      if (ty > 24) continue;
      const sc = 0.85 + rng() * 1.0;

      dummy.position.set(tx, ty + 2.1 * sc, tz);
      dummy.scale.set(sc, sc, sc);
      dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      dummy.updateMatrix();
      treeTrunks.setMatrixAt(placed, dummy.matrix);

      dummy.position.set(tx, ty + 5.8 * sc, tz);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      pineLower.setMatrixAt(placed, dummy.matrix);

      dummy.position.set(tx, ty + 8.6 * sc, tz);
      dummy.scale.set(sc * 0.92, sc * 0.88, sc * 0.92);
      dummy.updateMatrix();
      pineUpper.setMatrixAt(placed, dummy.matrix);

      placed++;
    }
    treeTrunks.count = placed;
    pineLower.count = placed;
    pineUpper.count = placed;
    treeTrunks.computeBoundingSphere();
    pineLower.computeBoundingSphere();
    pineUpper.computeBoundingSphere();
    group.add(treeTrunks, pineLower, pineUpper);
  } else if (isDesert || isTropical) {
    // Tall palm trees with slender trunks and broad radiating frond canopies
    const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.34, 8.8, 6));
    const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6b4e32, roughness: 0.92 }));
    const frondGeo = trackGeo(new THREE.ConeGeometry(2.9, 1.4, 6));
    frondGeo.scale(1.15, 0.5, 1.15);
    const frondMat = trackMat(new THREE.MeshStandardMaterial({ roughness: 0.82 }));
    const treeTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const fronds = new THREE.InstancedMesh(frondGeo, frondMat, treeCount);
    let placed = 0;
    for (let attempt = 0; attempt < 420 && placed < treeCount; attempt++) {
      const ang = rng() * Math.PI * 2;
      const rad = 96 + rng() * 68;
      const tx = Math.cos(ang) * rad;
      const tz = Math.sin(ang) * rad;
      const ty = terrainHeight(tx, tz, biome);
      if (ty < -0.9 || ty > 16) continue;
      const sc = 0.85 + rng() * 0.72;
      dummy.position.set(tx, ty + 4.3 * sc, tz);
      dummy.scale.set(sc, sc, sc);
      dummy.rotation.set((rng() - 0.5) * 0.14, rng() * Math.PI * 2, (rng() - 0.5) * 0.14);
      dummy.updateMatrix();
      treeTrunks.setMatrixAt(placed, dummy.matrix);

      dummy.position.set(tx, ty + 8.9 * sc, tz);
      dummy.scale.set(sc * 1.1, sc, sc * 1.1);
      dummy.updateMatrix();
      fronds.setMatrixAt(placed, dummy.matrix);
      cLeaf.setHSL(0.28 + (rng() - 0.5) * 0.05, 0.45 + rng() * 0.15, 0.24 + rng() * 0.1);
      fronds.setColorAt(placed, cLeaf);
      placed++;
    }
    treeTrunks.count = placed;
    fronds.count = placed;
    treeTrunks.computeBoundingSphere();
    fronds.computeBoundingSphere();
    group.add(treeTrunks, fronds);
  } else {
    const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.42, 4.4, 7));
    const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4b3828, roughness: 0.94, metalness: 0.02 }));
    const foliageGeo = trackGeo(new THREE.DodecahedronGeometry(2.6, 1));
    const foliageMat = trackMat(new THREE.MeshStandardMaterial({ roughness: 0.86, metalness: 0.02 }));
    const treeTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const treeCanopyA = new THREE.InstancedMesh(foliageGeo, foliageMat, treeCount);
    const treeCanopyB = new THREE.InstancedMesh(foliageGeo, foliageMat, treeCount);

    let placed = 0;
    for (let attempt = 0; attempt < 500 && placed < treeCount; attempt++) {
      const ang = rng() * Math.PI * 2;
      const rad = 96 + rng() * 68;
      const tx = Math.cos(ang) * rad;
      const tz = Math.sin(ang) * rad;
      const ty = terrainHeight(tx, tz, biome);
      if (ty < -0.9 || ty > 19) continue;

      const sc = 0.78 + rng() * 0.85;
      dummy.position.set(tx, ty + 2.1 * sc, tz);
      dummy.scale.set(sc, sc, sc);
      dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      dummy.updateMatrix();
      treeTrunks.setMatrixAt(placed, dummy.matrix);

      dummy.position.set(tx, ty + 5.1 * sc, tz);
      dummy.scale.set(sc * (0.95 + rng() * 0.25), sc * (0.85 + rng() * 0.35), sc * (0.95 + rng() * 0.25));
      dummy.updateMatrix();
      treeCanopyA.setMatrixAt(placed, dummy.matrix);

      dummy.position.set(tx + (rng() - 0.5) * 1.4, ty + 6.3 * sc, tz + (rng() - 0.5) * 1.4);
      dummy.scale.setScalar(sc * 0.72);
      dummy.updateMatrix();
      treeCanopyB.setMatrixAt(placed, dummy.matrix);

      cLeaf.setHSL(0.27 + (rng() - 0.5) * 0.06, 0.38 + rng() * 0.16, 0.19 + rng() * 0.12);
      treeCanopyA.setColorAt(placed, cLeaf);
      treeCanopyB.setColorAt(placed, cLeaf.clone().offsetHSL(0.01, 0.03, 0.05));
      placed++;
    }
    treeTrunks.count = placed;
    treeCanopyA.count = placed;
    treeCanopyB.count = placed;
    treeTrunks.computeBoundingSphere();
    treeCanopyA.computeBoundingSphere();
    treeCanopyB.computeBoundingSphere();
    group.add(treeTrunks, treeCanopyA, treeCanopyB);
  }

  // 6. Streetlamps around the stadium boulevard (festive crimson/gold lanterns in snow biomes)
  const lampCount = 28;
  const lampPoleGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.16, 7.2, 6));
  const lampHeadGeo = trackGeo(new THREE.BoxGeometry(0.85, 0.28, 0.5));
  const lampPoleMat = trackMat(new THREE.MeshStandardMaterial({
    color: biome === 'arctic-winter' ? 0xb91c1c : 0x2a333f,
    roughness: 0.42,
    metalness: 0.75,
  }));
  const lampBulbMat = trackMat(new THREE.MeshBasicMaterial({ color: isSnowBiome ? 0xffe099 : 0xffdf9e }));
  const lampPoles = new THREE.InstancedMesh(lampPoleGeo, lampPoleMat, lampCount);
  const lampBulbs = new THREE.InstancedMesh(lampHeadGeo, lampBulbMat, lampCount);
  for (let i = 0; i < lampCount; i++) {
    const ang = (i / lampCount) * Math.PI * 2;
    const lx = Math.cos(ang) * 93.5;
    const lz = Math.sin(ang) * 93.5;
    dummy.position.set(lx, 3.4, lz);
    dummy.scale.set(1, 1, 1);
    dummy.rotation.set(0, -ang, 0);
    dummy.updateMatrix();
    lampPoles.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lx - Math.cos(ang) * 0.6, 7.0, lz - Math.sin(ang) * 0.6);
    dummy.updateMatrix();
    lampBulbs.setMatrixAt(i, dummy.matrix);
  }
  lampPoles.computeBoundingSphere();
  lampBulbs.computeBoundingSphere();
  group.add(lampPoles, lampBulbs);

  // 7. Layered Drifting Volumetric 3D Cloud Deck
  const cloudTex = trackTex(createSoftCloudTexture());
  const cloudMat = trackMat(new THREE.MeshBasicMaterial({
    map: cloudTex,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    fog: true,
    side: THREE.DoubleSide,
  }));
  const cloudGeo = trackGeo(new THREE.PlaneGeometry(76, 38));
  const clouds: Array<{ mesh: THREE.Mesh; speed: number; baseY: number; angle: number; dist: number }> = [];
  const cloudCount = 18;
  for (let i = 0; i < cloudCount; i++) {
    const angle = (i / cloudCount) * Math.PI * 2 + rng() * 0.25;
    const dist = 145 + rng() * 110;
    const baseY = 66 + rng() * 34;
    const m = new THREE.Mesh(cloudGeo, cloudMat);
    m.position.set(Math.cos(angle) * dist, baseY, Math.sin(angle) * dist);
    m.scale.setScalar(0.8 + rng() * 1.15);
    m.lookAt(0, baseY - 12, 0);
    group.add(m);
    clouds.push({ mesh: m, speed: 0.008 + rng() * 0.012, baseY, angle, dist });
  }

  let detailScale = 1.0;

  const setDetailScale = (scale: number) => {
    detailScale = Math.max(0.4, Math.min(1.0, scale));
    clouds.forEach((c, idx) => {
      c.mesh.visible = idx / cloudCount <= detailScale;
    });
  };

  const update = (
    time: number,
    sunDir: THREE.Vector3,
    skyColor: THREE.Color,
    horizonColor: THREE.Color,
    isNight: boolean,
    isRain: boolean,
  ) => {
    waterUniforms.uTime.value = time;
    waterUniforms.uSunDir.value.copy(sunDir).normalize();
    waterUniforms.uSkyColor.value.copy(skyColor);
    waterUniforms.uHorizonColor.value.copy(horizonColor);
    waterUniforms.uSpecIntensity.value = isRain ? 0.55 : isNight ? 0.72 : 1.35;

    facadeMatA.emissiveIntensity = isNight ? 0.78 : isRain ? 0.55 : 0.16;
    facadeMatB.emissiveIntensity = isNight ? 0.68 : isRain ? 0.48 : 0.14;
    lampBulbMat.color.setHex(isNight || isRain || isSnowBiome ? 0xffe0a3 : 0xd8d2c5);

    cloudMat.opacity = isRain ? 0.54 : isNight ? 0.18 : 0.34;
    cloudMat.color.copy(horizonColor).lerp(new THREE.Color(0xffffff), isNight ? 0.25 : 0.52);

    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      if (!c.mesh.visible) continue;
      c.angle += c.speed * 0.016 * (isRain ? 2.4 : 1.0);
      c.mesh.position.x = Math.cos(c.angle) * c.dist;
      c.mesh.position.z = Math.sin(c.angle) * c.dist;
      c.mesh.position.y = c.baseY + Math.sin(time * 0.15 + i) * 1.4;
      c.mesh.lookAt(0, c.baseY - 12, 0);
    }
  };

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
  };

  return { group, update, setDetailScale, dispose };
}
