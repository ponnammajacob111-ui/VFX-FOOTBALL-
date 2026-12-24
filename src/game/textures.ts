import * as THREE from 'three';
import type { Club, WeatherMode } from './types';

export const PITCH_LENGTH = 84; // Z axis: -42 (away goal) .. +42 (home goal)
export const PITCH_WIDTH = 56; // X axis: -28 .. +28
export const GOAL_WIDTH = 7.4;
export const GOAL_HEIGHT = 2.65;
export const GOAL_DEPTH = 2.45;
export const BALL_RADIUS = 0.28;

import type { StadiumSpec } from './stadiums';

export function createPitchTextures(maxAnisotropy: number, isWet: boolean, stadium?: StadiumSpec) {
  const w = 1536;
  const h = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const apronPadX = 165;
  const apronPadZ = 186;
  const fieldX = apronPadX;
  const fieldY = apronPadZ;
  const fieldW = w - apronPadX * 2;
  const fieldH = h - apronPadZ * 2;

  // Surrounding hybrid turf apron (rich realistic deep green)
  ctx.fillStyle = stadium ? stadium.apronColor : (isWet ? '#173820' : '#1f4927');
  ctx.fillRect(0, 0, w, h);

  // Subtle artificial track/rubberized perimeter surround
  const trackX = apronPadX * 0.44;
  const trackZ = apronPadZ * 0.46;
  ctx.fillStyle = stadium ? stadium.trackColor : (isWet ? '#161e26' : '#202933');
  ctx.fillRect(0, 0, w, trackZ);
  ctx.fillRect(0, h - trackZ, w, trackZ);
  ctx.fillRect(0, 0, trackX, h);
  ctx.fillRect(w - trackX, 0, trackX, h);

  // Fine asphalt/rubber surround speckle
  for (let i = 0; i < 4500; i++) {
    const rx = Math.random() * w;
    const ry = Math.random() * h;
    if (rx > trackX && rx < w - trackX && ry > trackZ && ry < h - trackZ) continue;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(rx, ry, 2, 2);
  }

  // Crisp track edge curb line separating turf apron from surround
  ctx.strokeStyle = 'rgba(220,228,235,0.28)';
  ctx.lineWidth = 4;
  ctx.strokeRect(trackX, trackZ, w - trackX * 2, h - trackZ * 2);

  // Slightly lighter apron turf bevel just outside touchlines
  const lightTurf = isWet ? (stadium?.turfWetLight ?? '#2b6f36') : (stadium?.turfLight ?? '#37893d');
  const darkTurf = isWet ? (stadium?.turfWetDark ?? '#1f5428') : (stadium?.turfDark ?? '#276b30');
  const apronGrad = ctx.createLinearGradient(0, fieldY, 0, fieldY + fieldH);
  apronGrad.addColorStop(0, darkTurf);
  apronGrad.addColorStop(0.5, lightTurf);
  apronGrad.addColorStop(1, darkTurf);
  ctx.fillStyle = apronGrad;
  ctx.fillRect(fieldX - 54, fieldY - 54, fieldW + 108, fieldH + 108);

  // Mowed grass bands customized per stadium pattern
  const pattern = stadium?.pattern ?? 'stripes';
  const stripes = pattern === 'wide' ? 10 : pattern === 'bands' ? 14 : 18;
  const stripeH = fieldH / stripes;
  for (let i = 0; i < stripes; i++) {
    const light = i % 2 === 0;
    const y0 = fieldY + i * stripeH;
    const sg = ctx.createLinearGradient(fieldX, y0, fieldX, y0 + stripeH);
    const c = light ? lightTurf : darkTurf;
    sg.addColorStop(0, c);
    sg.addColorStop(0.5, c);
    sg.addColorStop(1, c);
    ctx.fillStyle = sg;
    ctx.fillRect(fieldX - 38, y0, fieldW + 76, stripeH + 1);
  }

  // Cross-mow vertical sheen checker (stronger on checker-pattern stadiums!)
  const vStripes = pattern === 'checker' ? 12 : 10;
  const vW = fieldW / vStripes;
  const vLightAlpha = pattern === 'checker' ? 0.085 : 0.036;
  const vDarkAlpha = pattern === 'checker' ? 0.095 : 0.042;
  for (let i = 0; i < vStripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? `rgba(255,255,235,${vLightAlpha})` : `rgba(6,24,10,${vDarkAlpha})`;
    ctx.fillRect(fieldX + i * vW, fieldY - 34, vW, fieldH + 68);
  }

  // Center stadium radial floodlight falloff lift (subtle luminous core)
  const centerGlow = ctx.createRadialGradient(w / 2, h / 2, 120, w / 2, h / 2, h * 0.56);
  centerGlow.addColorStop(0, isWet ? 'rgba(130,210,145,0.06)' : 'rgba(165,230,130,0.075)');
  centerGlow.addColorStop(0.7, 'rgba(0,0,0,0)');
  centerGlow.addColorStop(1, 'rgba(0,10,6,0.22)');
  ctx.fillStyle = centerGlow;
  ctx.fillRect(0, 0, w, h);

  // Fine organic grass blade micro-grain + subtle thatch clusters
  for (let i = 0; i < 42000; i++) {
    const gx = Math.random() * w;
    const gy = Math.random() * h;
    if (gx < trackX || gx > w - trackX || gy < trackZ || gy > h - trackZ) continue;
    const r = Math.random();
    if (r < 0.42) {
      ctx.fillStyle = 'rgba(188,242,146,0.065)';
    } else if (r < 0.85) {
      ctx.fillStyle = 'rgba(7,26,11,0.095)';
    } else {
      ctx.fillStyle = 'rgba(155,148,88,0.055)';
    }
    ctx.fillRect(gx, gy, r > 0.7 ? 2 : 1.5, 2.5 + (i % 3));
  }

  // Realistic worn turf near goal mouths, penalty spots, center spot, and corners
  const drawWear = (cx: number, cy: number, rx: number, ry: number, alpha: number) => {
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(rx, ry));
    grad.addColorStop(0, `rgba(112, 95, 58, ${alpha})`);
    grad.addColorStop(0.55, `rgba(74, 82, 40, ${alpha * 0.45})`);
    grad.addColorStop(1, 'rgba(60, 74, 34, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  drawWear(w / 2, fieldY + 52, 96, 48, isWet ? 0.36 : 0.2);
  drawWear(w / 2, fieldY + fieldH - 52, 96, 48, isWet ? 0.36 : 0.2);
  drawWear(w / 2, fieldY + fieldH / 2, 56, 56, 0.12);
  drawWear(fieldX + 8, fieldY + 8, 28, 28, 0.14);
  drawWear(fieldX + fieldW - 8, fieldY + 8, 28, 28, 0.14);
  drawWear(fieldX + 8, fieldY + fieldH - 8, 28, 28, 0.14);
  drawWear(fieldX + fieldW - 8, fieldY + fieldH - 8, 28, 28, 0.14);

  // Subtle scuff marks inside penalty boxes
  for (let i = 0; i < 65; i++) {
    const sx = fieldX + fieldW * 0.25 + Math.random() * fieldW * 0.5;
    const endTop = i % 2 === 0;
    const sy = endTop
      ? fieldY + 12 + Math.random() * 210
      : fieldY + fieldH - 12 - Math.random() * 210;
    ctx.fillStyle = 'rgba(10,30,12,0.09)';
    ctx.fillRect(sx, sy, 4 + Math.random() * 6, 2);
  }

  // Painted line soft under-halo for natural chalk bleed into grass
  const drawLines = (strokeStyle: string, lineWidth: number, fillSpots: boolean) => {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'square';

    // Touchlines & goal lines
    ctx.strokeRect(fieldX, fieldY, fieldW, fieldH);

    // Halfway line & center circle
    const midY = fieldY + fieldH / 2;
    ctx.beginPath();
    ctx.moveTo(fieldX, midY);
    ctx.lineTo(fieldX + fieldW, midY);
    ctx.stroke();

    const pxPerMeterX = fieldW / PITCH_WIDTH;
    const pxPerMeterZ = fieldH / PITCH_LENGTH;

    ctx.beginPath();
    ctx.ellipse(w / 2, midY, 8.2 * pxPerMeterX, 8.2 * pxPerMeterZ, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (fillSpots) {
      ctx.fillStyle = strokeStyle;
      ctx.beginPath();
      ctx.arc(w / 2, midY, 8.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Penalty boxes & 6-yard boxes
    const penW = 30 * pxPerMeterX;
    const penD = 14.5 * pxPerMeterZ;
    const sixW = 14 * pxPerMeterX;
    const sixD = 5 * pxPerMeterZ;
    const spotDist = 10.2 * pxPerMeterZ;

    // Top end (away)
    ctx.strokeRect(w / 2 - penW / 2, fieldY, penW, penD);
    ctx.strokeRect(w / 2 - sixW / 2, fieldY, sixW, sixD);
    if (fillSpots) {
      ctx.beginPath();
      ctx.arc(w / 2, fieldY + spotDist, 7.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(w / 2, fieldY + spotDist, 8.2 * pxPerMeterX, 0.56, Math.PI - 0.56);
    ctx.stroke();

    // Bottom end (home)
    ctx.strokeRect(w / 2 - penW / 2, fieldY + fieldH - penD, penW, penD);
    ctx.strokeRect(w / 2 - sixW / 2, fieldY + fieldH - sixD, sixW, sixD);
    if (fillSpots) {
      ctx.beginPath();
      ctx.arc(w / 2, fieldY + fieldH - spotDist, 7.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(w / 2, fieldY + fieldH - spotDist, 8.2 * pxPerMeterX, Math.PI + 0.56, Math.PI * 2 - 0.56);
    ctx.stroke();

    // Corner arcs
    const cR = 1.6 * pxPerMeterX;
    ctx.beginPath();
    ctx.arc(fieldX, fieldY, cR, 0, Math.PI / 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(fieldX + fieldW, fieldY, cR, Math.PI / 2, Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(fieldX, fieldY + fieldH, cR, -Math.PI / 2, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(fieldX + fieldW, fieldY + fieldH, cR, Math.PI, Math.PI * 1.5);
    ctx.stroke();
  };

  drawLines('rgba(232, 240, 232, 0.25)', 12, false);
  drawLines('rgba(248, 250, 248, 0.94)', 6.5, true);

  // Far-side technical area dashed coaching boxes
  const pxPerMeterX = fieldW / PITCH_WIDTH;
  const pxPerMeterZ = fieldH / PITCH_LENGTH;
  ctx.save();
  ctx.strokeStyle = 'rgba(242, 246, 242, 0.65)';
  ctx.lineWidth = 3.5;
  ctx.setLineDash([12, 9]);
  [-11, 11].forEach((dz) => {
    const ty = fieldY + fieldH / 2 + dz * pxPerMeterZ - 5.2 * pxPerMeterZ;
    ctx.strokeRect(fieldX - 3.6 * pxPerMeterX, ty, 3.0 * pxPerMeterX, 10.4 * pxPerMeterZ);
  });
  ctx.restore();

  const colorMap = new THREE.CanvasTexture(canvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = maxAnisotropy;

  // Procedural roughness/wetness variation map (linear)
  const rCanvas = document.createElement('canvas');
  rCanvas.width = 512;
  rCanvas.height = 768;
  const rctx = rCanvas.getContext('2d')!;
  rctx.fillStyle = isWet ? '#585858' : '#c4c4c4';
  rctx.fillRect(0, 0, 512, 768);
  for (let i = 0; i < stripes; i++) {
    rctx.fillStyle = i % 2 === 0
      ? (isWet ? 'rgba(30,30,30,0.42)' : 'rgba(255,255,255,0.16)')
      : (isWet ? 'rgba(135,135,135,0.34)' : 'rgba(0,0,0,0.16)');
    rctx.fillRect(0, (i * 768) / stripes, 512, 768 / stripes);
  }
  if (isWet) {
    for (let i = 0; i < 32; i++) {
      const px = Math.random() * 512;
      const py = Math.random() * 768;
      const rad = 18 + Math.random() * 56;
      const pg = rctx.createRadialGradient(px, py, 2, px, py, rad);
      pg.addColorStop(0, 'rgba(22,22,22,0.88)');
      pg.addColorStop(1, 'rgba(22,22,22,0)');
      rctx.fillStyle = pg;
      rctx.beginPath();
      rctx.arc(px, py, rad, 0, Math.PI * 2);
      rctx.fill();
    }
  }
  const roughMap = new THREE.CanvasTexture(rCanvas);
  roughMap.anisotropy = Math.min(8, maxAnisotropy);

  // Tactile turf micro-bump map (linear)
  const bCanvas = document.createElement('canvas');
  bCanvas.width = 512;
  bCanvas.height = 512;
  const bctx = bCanvas.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 30000; i++) {
    const bx = Math.random() * 512;
    const by = Math.random() * 512;
    const v = 90 + Math.floor(Math.random() * 88);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(bx, by, 1.5, 2.5);
  }
  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(6, 9);
  bumpMap.anisotropy = Math.min(8, maxAnisotropy);

  return { colorMap, roughMap, bumpMap };
}

export function createStandConcreteTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#333e4c';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle architectural precast concrete panel grid
  ctx.strokeStyle = 'rgba(12,18,26,0.42)';
  ctx.lineWidth = 3;
  for (let x = 0; x <= 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y <= 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Subtle ambient occlusion shading & panel tone variation
  for (let px = 0; px < 512; px += 64) {
    for (let py = 0; py < 256; py += 64) {
      const shade = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
      ctx.fillStyle = shade;
      ctx.fillRect(px + 2, py + 2, 60, 60);
    }
  }
  // Weathering grain
  for (let i = 0; i < 4200; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.045)';
    ctx.fillRect(Math.random() * 512, Math.random() * 256, 2, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export function createSeatTierTexture(
  primaryHex: string,
  secondaryHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  // Dark concrete terrace base
  ctx.fillStyle = '#252f3b';
  ctx.fillRect(0, 0, 512, 128);

  // Molded individual stadium seats
  const cols = 32;
  const cw = 512 / cols;
  for (let row = 0; row < 2; row++) {
    const ry = row * 64 + 10;
    for (let i = 0; i < cols; i++) {
      // Leave stair aisle gaps periodically
      if (i % 16 === 0 || i % 16 === 15) {
        ctx.fillStyle = '#475569';
        ctx.fillRect(i * cw, row * 64, cw, 64);
        ctx.fillStyle = 'rgba(250, 204, 21, 0.72)';
        ctx.fillRect(i * cw + 2, row * 64 + 4, cw - 4, 8);
        ctx.fillRect(i * cw + 2, row * 64 + 34, cw - 4, 8);
        continue;
      }
      ctx.fillStyle = (i + row) % 7 === 0 ? secondaryHex : primaryHex;
      ctx.globalAlpha = 0.78;
      ctx.fillRect(i * cw + 2, ry, cw - 4, 34);
      ctx.globalAlpha = 1;
      // Top highlight lip on molded seat
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(i * cw + 2, ry, cw - 4, 5);
    }
    // Concrete step nosing shadow
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, row * 64 + 54, 512, 10);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 1);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export function createSkyboxGlassTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#18222f';
  ctx.fillRect(0, 0, 512, 96);

  const bays = 16;
  const bw = 512 / bays;
  for (let i = 0; i < bays; i++) {
    const lit = i % 3 !== 1;
    const grad = ctx.createLinearGradient(0, 8, 0, 88);
    if (lit) {
      grad.addColorStop(0, '#ffe6b0');
      grad.addColorStop(0.35, '#a88f64');
      grad.addColorStop(0.7, '#2d3f54');
      grad.addColorStop(1, '#1a2634');
    } else {
      grad.addColorStop(0, '#364d68');
      grad.addColorStop(0.5, '#1f3042');
      grad.addColorStop(1, '#131d28');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(i * bw + 3, 10, bw - 6, 76);

    // Subtle hospitality interior ceiling spots
    if (lit) {
      ctx.fillStyle = 'rgba(255,244,214,0.85)';
      ctx.fillRect(i * bw + bw * 0.25, 16, 6, 3);
      ctx.fillRect(i * bw + bw * 0.65, 16, 6, 3);
    }

    // Window mullion
    ctx.fillStyle = '#0f161f';
    ctx.fillRect(i * bw, 0, 4, 96);
  }
  // Top & bottom aluminum frame
  ctx.fillStyle = '#253140';
  ctx.fillRect(0, 0, 512, 9);
  ctx.fillRect(0, 87, 512, 9);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export function createFloodlightGridTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#151c24';
  ctx.fillRect(0, 0, 256, 128);

  const cols = 8;
  const rows = 4;
  const pw = 256 / cols;
  const ph = 128 / rows;
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < cols; i++) {
      const cx = i * pw + pw / 2;
      const cy = r * ph + ph / 2;
      const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, pw * 0.45);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.55, '#e8f4ff');
      g.addColorStop(0.85, '#9ec5e8');
      g.addColorStop(1, 'rgba(20,28,36,0)');
      ctx.fillStyle = g;
      ctx.fillRect(i * pw + 2, r * ph + 2, pw - 4, ph - 4);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRoofUndersideTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#2c3745';
  ctx.fillRect(0, 0, 512, 256);

  // Corrugated steel deck purlins
  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = y % 32 === 0 ? '#3a4859' : '#242e3b';
    ctx.fillRect(0, y, 512, 8);
  }
  // Heavy primary steel trusses
  ctx.fillStyle = '#18202a';
  for (let x = 0; x < 512; x += 64) {
    ctx.fillRect(x, 0, 10, 256);
    ctx.fillStyle = 'rgba(210,230,255,0.08)';
    ctx.fillRect(x + 10, 0, 3, 256);
    ctx.fillStyle = '#18202a';
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export function createSkylineTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 1024, 192);

  let x = 0;
  while (x < 1024) {
    const bw = 20 + Math.floor(Math.random() * 44);
    const bh = 40 + Math.floor(Math.random() * 120);
    const y0 = 192 - bh;
    ctx.fillStyle = '#0f1722';
    ctx.fillRect(x, y0, bw - 3, bh);
    // Subtle rooftop glow line
    ctx.fillStyle = 'rgba(130,175,220,0.09)';
    ctx.fillRect(x, y0, bw - 3, 2);

    // Scattered tiny window lights
    for (let wy = y0 + 10; wy < 184; wy += 9) {
      for (let wx = x + 4; wx < x + bw - 8; wx += 7) {
        if (Math.random() > 0.68) {
          ctx.fillStyle = Math.random() > 0.35
            ? 'rgba(255, 224, 168, 0.42)'
            : 'rgba(175, 218, 255, 0.35)';
          ctx.fillRect(wx, wy, 3, 4);
        }
      }
    }
    x += bw;
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

export function createBallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f5f7f8';
  ctx.fillRect(0, 0, s, s);

  // Subtle dimpled thermal-bonded surface sheen
  for (let i = 0; i < 3200; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(Math.random() * s, Math.random() * s, 2, 2);
  }

  // Modern UCL/pro-match star & chevron panels
  const centers = [
    [128, 128], [384, 128], [256, 256], [128, 384], [384, 384], [0, 256], [512, 256],
  ];
  centers.forEach(([x, y], idx) => {
    const grad = ctx.createRadialGradient(x - 10, y - 10, 4, x, y, 54);
    if (idx % 2 === 0) {
      grad.addColorStop(0, '#2a3544');
      grad.addColorStop(1, '#0d1218');
    } else {
      grad.addColorStop(0, '#34d399');
      grad.addColorStop(1, '#067a56');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    for (let k = 0; k < 5; k++) {
      const ang = (k / 5) * Math.PI * 2 - Math.PI / 2;
      const rx = x + Math.cos(ang) * 44;
      const ry = y + Math.sin(ang) * 44;
      if (k === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#1b2430';
    ctx.lineWidth = 4;
    ctx.stroke();

    for (let k = 0; k < 5; k++) {
      const ang = (k / 5) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(ang) * 44, y + Math.sin(ang) * 44);
      ctx.lineTo(x + Math.cos(ang) * 92, y + Math.sin(ang) * 92);
      ctx.strokeStyle = 'rgba(20,26,34,0.48)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createJerseyTexture(
  club: Club,
  number: number,
  isGk: boolean,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const primary = isGk ? club.gkColor : club.primaryColor;
  const secondary = isGk ? '#111827' : club.secondaryColor;
  const accent = isGk ? '#f8fafc' : club.accentColor;

  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, 256, 256);

  if (!isGk) {
    if (club.pattern === 'stripes') {
      ctx.fillStyle = secondary;
      for (let x = 0; x < 256; x += 44) {
        ctx.fillRect(x, 0, 20, 256);
      }
    } else if (club.pattern === 'sash') {
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(75, 0);
      ctx.lineTo(256, 180);
      ctx.lineTo(256, 256);
      ctx.lineTo(185, 256);
      ctx.lineTo(0, 68);
      ctx.closePath();
      ctx.fill();
    } else if (club.pattern === 'halves') {
      ctx.fillStyle = secondary;
      ctx.fillRect(128, 0, 128, 256);
    } else if (club.pattern === 'hoops') {
      ctx.fillStyle = secondary;
      for (let y = 0; y < 256; y += 56) {
        ctx.fillRect(0, y, 256, 22);
      }
    } else if (club.pattern === 'gradient') {
      const grad = ctx.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, primary);
      grad.addColorStop(1, secondary);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
    } else if (club.pattern === 'chevron') {
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.moveTo(0, 66);
      ctx.lineTo(128, 126);
      ctx.lineTo(256, 66);
      ctx.lineTo(256, 114);
      ctx.lineTo(128, 174);
      ctx.lineTo(0, 114);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(0, 56);
      ctx.lineTo(128, 116);
      ctx.lineTo(256, 56);
      ctx.lineTo(256, 66);
      ctx.lineTo(128, 126);
      ctx.lineTo(0, 66);
      ctx.closePath();
      ctx.fill();
    } else if (club.pattern === 'pinstripes') {
      ctx.fillStyle = secondary;
      for (let x = 10; x < 256; x += 22) {
        ctx.fillRect(x, 0, 3, 256);
      }
    } else if (club.pattern === 'checkers') {
      ctx.fillStyle = secondary;
      const sz = 42.67;
      for (let r = 0; r < 6; r++) {
        for (let col = 0; col < 6; col++) {
          if ((r + col) % 2 === 0) {
            ctx.fillRect(col * sz, r * sz, sz, sz);
          }
        }
      }
    }
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    for (let y = 20; y < 256; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(128, y + 18);
      ctx.lineTo(256, y);
      ctx.lineTo(256, y + 10);
      ctx.lineTo(128, y + 28);
      ctx.lineTo(0, y + 10);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Side athletic contour shading & collar trim band
  const sideGradL = ctx.createLinearGradient(0, 0, 28, 0);
  sideGradL.addColorStop(0, 'rgba(0,0,0,0.22)');
  sideGradL.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sideGradL;
  ctx.fillRect(0, 0, 28, 256);

  const sideGradR = ctx.createLinearGradient(228, 0, 256, 0);
  sideGradR.addColorStop(0, 'rgba(0,0,0,0)');
  sideGradR.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = sideGradR;
  ctx.fillRect(228, 0, 28, 256);

  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 256, 18);
  ctx.fillRect(0, 240, 256, 16);

  if (!isGk && club.customCollarStyle === 'vneck') {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(96, 16);
    ctx.lineTo(128, 56);
    ctx.lineTo(160, 16);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle breathable mesh weave
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let y = 0; y < 256; y += 4) ctx.fillRect(0, y, 256, 1);

  // Optional custom chest sponsor label
  const isLightPrimary = getLuminance(primary) > 0.55;
  const numFill = (!isGk && club.customNumberColor) ? club.customNumberColor : (isLightPrimary ? '#0f172a' : '#f8fafc');
  if (!isGk && club.customSponsorText && club.customSponsorText.trim()) {
    ctx.fillStyle = numFill;
    ctx.strokeStyle = isLightPrimary ? 'rgba(255,255,255,0.75)' : 'rgba(0,0,0,0.72)';
    ctx.lineWidth = 3;
    ctx.font = '800 24px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const sp = club.customSponsorText.trim().slice(0, 12).toUpperCase();
    ctx.strokeText(sp, 128, 198);
    ctx.fillText(sp, 128, 198);
  }

  // Crisp squad number
  ctx.fillStyle = numFill;
  ctx.strokeStyle = isLightPrimary ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.72)';
  ctx.lineWidth = 5;
  ctx.font = 'bold 88px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText(String(number), 128, 124);
  ctx.fillText(String(number), 128, 124);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}

export function createAdBoardTexture(homeClub: Club, awayClub: Club, maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  const panels = [
    { bg: '#091016', fg: '#10b981', text: 'VFX FOOTBALL' },
    { bg: homeClub.primaryColor, fg: '#ffffff', text: homeClub.name.toUpperCase() },
    { bg: '#0f1722', fg: '#f8fafc', text: 'PREMIER CROWN LEAGUE' },
    { bg: awayClub.primaryColor, fg: '#ffffff', text: awayClub.name.toUpperCase() },
    { bg: '#10b981', fg: '#06140f', text: 'MATCHDAY LIVE' },
    { bg: '#111924', fg: '#eab308', text: 'VFX ARENA SERIES' },
  ];

  const pw = c.width / panels.length;
  panels.forEach((p, idx) => {
    ctx.fillStyle = p.bg;
    ctx.fillRect(idx * pw, 0, pw, c.height);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(idx * pw, 0, pw, 6);
    ctx.fillRect(idx * pw, c.height - 6, pw, 6);

    // Subtle LED scanline realism
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    for (let y = 0; y < c.height; y += 6) ctx.fillRect(idx * pw, y, pw, 2);

    ctx.fillStyle = p.fg;
    ctx.font = '800 50px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.text, idx * pw + pw / 2, c.height / 2 + 2);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createSkyGradientTexture(weather: WeatherMode): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);

  if (weather === 'day') {
    grad.addColorStop(0, '#1e5aa8');
    grad.addColorStop(0.32, '#4a8fd6');
    grad.addColorStop(0.64, '#92c4ed');
    grad.addColorStop(0.84, '#d9ebf7');
    grad.addColorStop(1, '#98b4c9');
  } else if (weather === 'golden') {
    grad.addColorStop(0, '#182f52');
    grad.addColorStop(0.32, '#435e87');
    grad.addColorStop(0.58, '#c67d52');
    grad.addColorStop(0.76, '#f2ba72');
    grad.addColorStop(0.9, '#b3744b');
    grad.addColorStop(1, '#1d2630');
  } else if (weather === 'rain') {
    grad.addColorStop(0, '#0f1620');
    grad.addColorStop(0.38, '#1b2635');
    grad.addColorStop(0.68, '#2b394a');
    grad.addColorStop(0.86, '#364659');
    grad.addColorStop(1, '#141b24');
  } else if (weather === 'snow') {
    grad.addColorStop(0, '#081526');
    grad.addColorStop(0.32, '#12314a');
    grad.addColorStop(0.62, '#224c6b');
    grad.addColorStop(0.84, '#4c738f');
    grad.addColorStop(1, '#1e3142');
  } else {
    grad.addColorStop(0, '#050b16');
    grad.addColorStop(0.38, '#0c1930');
    grad.addColorStop(0.68, '#1b3152');
    grad.addColorStop(0.85, '#2b4466');
    grad.addColorStop(1, '#101924');
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Daylight solar disc + atmospheric Mie scattering halo
  if (weather === 'day') {
    const sg = ctx.createRadialGradient(350, 150, 6, 350, 150, 96);
    sg.addColorStop(0, 'rgba(255,252,238,0.95)');
    sg.addColorStop(0.14, 'rgba(255,244,204,0.55)');
    sg.addColorStop(0.45, 'rgba(220,238,255,0.22)');
    sg.addColorStop(1, 'rgba(220,238,255,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(350, 150, 96, 0, Math.PI * 2);
    ctx.fill();
  } else if (weather === 'golden') {
    // Low golden sunset solar flare
    const sg = ctx.createRadialGradient(340, 290, 8, 340, 290, 118);
    sg.addColorStop(0, 'rgba(255,246,204,0.92)');
    sg.addColorStop(0.2, 'rgba(255,196,120,0.52)');
    sg.addColorStop(0.55, 'rgba(232,126,76,0.22)');
    sg.addColorStop(1, 'rgba(232,126,76,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(340, 290, 118, 0, Math.PI * 2);
    ctx.fill();
  } else if (weather === 'snow') {
    // Crisp winter stars + shimmering Northern Lights (Christmas Aurora!)
    for (let i = 0; i < 210; i++) {
      const sx = Math.random() * 512;
      const sy = Math.random() * 200;
      const alpha = 0.35 + Math.random() * 0.65;
      ctx.fillStyle = `rgba(240,250,255,${alpha})`;
      ctx.fillRect(sx, sy, 1.5, 1.5);
    }
    const ag1 = ctx.createLinearGradient(0, 75, 512, 165);
    ag1.addColorStop(0, 'rgba(16, 185, 129, 0)');
    ag1.addColorStop(0.32, 'rgba(52, 211, 153, 0.28)');
    ag1.addColorStop(0.58, 'rgba(56, 189, 248, 0.25)');
    ag1.addColorStop(0.82, 'rgba(244, 63, 94, 0.16)');
    ag1.addColorStop(1, 'rgba(16, 185, 129, 0)');
    ctx.fillStyle = ag1;
    ctx.beginPath();
    ctx.moveTo(0, 130);
    ctx.bezierCurveTo(140, 60, 320, 175, 512, 95);
    ctx.lineTo(512, 185);
    ctx.bezierCurveTo(320, 230, 140, 135, 0, 195);
    ctx.closePath();
    ctx.fill();
    // Bright polar moon
    const mg = ctx.createRadialGradient(360, 110, 4, 360, 110, 64);
    mg.addColorStop(0, 'rgba(255,255,255,0.88)');
    mg.addColorStop(0.22, 'rgba(205,235,255,0.34)');
    mg.addColorStop(1, 'rgba(205,235,255,0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(360, 110, 64, 0, Math.PI * 2);
    ctx.fill();
  } else if (weather === 'night') {
    // Subtle stars at night above cloud band
    for (let i = 0; i < 190; i++) {
      const sx = Math.random() * 512;
      const sy = Math.random() * 210;
      const alpha = 0.25 + Math.random() * 0.6;
      ctx.fillStyle = `rgba(225,240,255,${alpha})`;
      ctx.fillRect(sx, sy, 1.4, 1.4);
    }
    // Soft moon halo glow
    const mg = ctx.createRadialGradient(340, 120, 4, 340, 120, 68);
    mg.addColorStop(0, 'rgba(240,248,255,0.72)');
    mg.addColorStop(0.18, 'rgba(185,215,255,0.24)');
    mg.addColorStop(1, 'rgba(185,215,255,0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(340, 120, 68, 0, Math.PI * 2);
    ctx.fill();
  }

  // Procedural soft cloud wisps catching stadium / sunset / daylight glow
  const cloudCount = weather === 'rain' ? 42 : weather === 'snow' ? 32 : weather === 'day' ? 28 : 22;
  for (let i = 0; i < cloudCount; i++) {
    const cx = Math.random() * 512;
    const cy = 110 + Math.random() * 240;
    const rx = 40 + Math.random() * 98;
    const ry = 8 + Math.random() * 20;
    const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, rx);
    if (weather === 'day') {
      cg.addColorStop(0, 'rgba(255,255,255,0.42)');
      cg.addColorStop(1, 'rgba(255,255,255,0)');
    } else if (weather === 'golden') {
      cg.addColorStop(0, 'rgba(255,214,162,0.24)');
      cg.addColorStop(1, 'rgba(255,214,162,0)');
    } else if (weather === 'rain') {
      cg.addColorStop(0, 'rgba(92,112,135,0.32)');
      cg.addColorStop(1, 'rgba(40,52,68,0)');
    } else if (weather === 'snow') {
      cg.addColorStop(0, 'rgba(215,235,252,0.26)');
      cg.addColorStop(1, 'rgba(110,145,180,0)');
    } else {
      cg.addColorStop(0, 'rgba(148,188,238,0.14)');
      cg.addColorStop(1, 'rgba(40,72,118,0)');
    }
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0, 'rgba(0,0,0,0.62)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function createGoalNetTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(246,249,252,0.82)';
  ctx.lineWidth = 2.6;
  const step = 16;
  for (let i = 0; i <= 128; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 128);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(128, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  return tex;
}

function getLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.split('').map((x) => x + x).join('') : clean, 16);
  const r = ((num >> 16) & 255) / 255;
  const g = ((num >> 8) & 255) / 255;
  const b = (num & 255) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
