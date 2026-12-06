import * as THREE from 'three';

/**
 * Generates high-resolution procedural PBR textures (albedo, bump, stage floor, sky dome)
 * so every 3D asset looks richly textured like a Switch party game with zero external asset bloat!
 */

export function createWoodTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const w = 512;
  const h = 512;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const ctx = albedoCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bctx = bumpCanvas.getContext('2d')!;

  // Warm varnished oak base gradient
  const baseGrad = ctx.createLinearGradient(0, 0, w, 0);
  baseGrad.addColorStop(0, '#7c3f14');
  baseGrad.addColorStop(0.25, '#a85b24');
  baseGrad.addColorStop(0.5, '#be6b2c');
  baseGrad.addColorStop(0.75, '#9d511c');
  baseGrad.addColorStop(1, '#753810');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);

  // Flowing wood grain fibers
  for (let i = 0; i < 190; i++) {
    const x = Math.random() * w;
    const width = 1.5 + Math.random() * 5.5;
    const dark = Math.random() > 0.42;
    ctx.strokeStyle = dark
      ? `rgba(62, 26, 6, ${0.14 + Math.random() * 0.22})`
      : `rgba(255, 204, 140, ${0.08 + Math.random() * 0.14})`;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    const wave = (Math.random() - 0.5) * 26;
    ctx.bezierCurveTo(x + wave, h * 0.33, x - wave, h * 0.66, x + wave * 0.4, h);
    ctx.stroke();

    bctx.strokeStyle = dark ? 'rgba(40,40,40,0.32)' : 'rgba(215,215,215,0.22)';
    bctx.lineWidth = width;
    bctx.beginPath();
    bctx.moveTo(x, 0);
    bctx.bezierCurveTo(x + wave, h * 0.33, x - wave, h * 0.66, x + wave * 0.4, h);
    bctx.stroke();
  }

  // Subtle plank edge darkening for stave bevel depth
  const edgeGrad = ctx.createLinearGradient(0, 0, w, 0);
  edgeGrad.addColorStop(0, 'rgba(30, 10, 2, 0.55)');
  edgeGrad.addColorStop(0.08, 'rgba(30, 10, 2, 0)');
  edgeGrad.addColorStop(0.92, 'rgba(30, 10, 2, 0)');
  edgeGrad.addColorStop(1, 'rgba(30, 10, 2, 0.55)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, w, h);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

export function createForgedIronBump(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 420; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 3 + Math.random() * 11;
    const v = 95 + Math.floor(Math.random() * 75);
    ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createStageFloorTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  // Radial festive sunburst stage floor!
  const slices = 24;
  for (let i = 0; i < slices; i++) {
    const a0 = (i / slices) * Math.PI * 2;
    const a1 = ((i + 1) / slices) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, size * 0.52, a0, a1);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#3b2069' : '#2c1752';
    ctx.fill();
  }

  // Warm golden spotlight center glow + wooden dance-floor concentric rings
  const centerGrad = ctx.createRadialGradient(cx, cy, 20, cx, cy, size * 0.48);
  centerGrad.addColorStop(0, 'rgba(255, 209, 102, 0.42)');
  centerGrad.addColorStop(0.28, 'rgba(255, 71, 126, 0.22)');
  centerGrad.addColorStop(0.65, 'rgba(0, 229, 255, 0.10)');
  centerGrad.addColorStop(1, 'rgba(22, 11, 44, 0.72)');
  ctx.fillStyle = centerGrad;
  ctx.fillRect(0, 0, size, size);

  // Crisp glowing arcade stage circles
  const ringRadii = [110, 190, 290, 410];
  ringRadii.forEach((r, idx) => {
    ctx.strokeStyle = idx % 2 === 0 ? 'rgba(255, 214, 102, 0.45)' : 'rgba(0, 245, 212, 0.35)';
    ctx.lineWidth = idx === 1 ? 6 : 3;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Subtle decorative star dots around the stage
  ctx.fillStyle = 'rgba(255, 235, 160, 0.55)';
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const r = 240;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSkyDomeTexture(tension = 0): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Vibrant party carnival twilight -> shifts warmer/redder as tension climbs
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  if (tension < 0.5) {
    grad.addColorStop(0, '#1e1145');
    grad.addColorStop(0.32, '#3c1e75');
    grad.addColorStop(0.55, '#7c2882');
    grad.addColorStop(0.72, '#d94862');
    grad.addColorStop(0.88, '#ff9f43');
    grad.addColorStop(1, '#261447');
  } else {
    grad.addColorStop(0, '#2a0826');
    grad.addColorStop(0.35, '#6b1235');
    grad.addColorStop(0.6, '#b81d38');
    grad.addColorStop(0.8, '#ff5400');
    grad.addColorStop(1, '#2d0c24');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle festive diagonal light rays in upper sky
  ctx.save();
  for (let i = 0; i < 10; i++) {
    const x = (i / 10) * w;
    const rayGrad = ctx.createLinearGradient(x, 0, x + 80, h * 0.72);
    rayGrad.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
    rayGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.moveTo(x - 18, 0);
    ctx.lineTo(x + 24, 0);
    ctx.lineTo(x + 95, h * 0.72);
    ctx.lineTo(x + 25, h * 0.72);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Twinkling stars in upper dome
  for (let i = 0; i < 75; i++) {
    const sx = Math.random() * w;
    const sy = Math.random() * (h * 0.5);
    const sr = 1 + Math.random() * 2.2;
    ctx.fillStyle = `rgba(255, 248, 220, ${0.35 + Math.random() * 0.65})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBananaTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, '#c8d640');
  grad.addColorStop(0.14, '#ffe135');
  grad.addColorStop(0.5, '#ffd60a');
  grad.addColorStop(0.86, '#ffcf24');
  grad.addColorStop(1, '#c8d640');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle banana lengthwise ribs & organic sugar spots
  ctx.strokeStyle = 'rgba(180, 130, 10, 0.25)';
  ctx.lineWidth = 3;
  for (let y = 16; y < 256; y += 36) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  for (let i = 0; i < 24; i++) {
    ctx.fillStyle = `rgba(110, 62, 18, ${0.25 + Math.random() * 0.35})`;
    ctx.beginPath();
    ctx.ellipse(
      25 + Math.random() * 206,
      Math.random() * 256,
      2 + Math.random() * 4,
      1.5 + Math.random() * 2.5,
      Math.random() * Math.PI,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLeekTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#2d6a4f');
  grad.addColorStop(0.32, '#52b788');
  grad.addColorStop(0.55, '#b7e4c7');
  grad.addColorStop(0.75, '#f4f8f2');
  grad.addColorStop(1, '#ffffff');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Crisp vertical vegetable fibers
  for (let x = 0; x < 256; x += 4) {
    ctx.strokeStyle = x % 8 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(20, 65, 42, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
