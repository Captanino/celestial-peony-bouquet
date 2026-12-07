import * as THREE from 'three';
import { PALETTES } from '../config/bouquetConfig.js';

/**
 * Deterministic pseudo-random helper for repeatable organic textures.
 */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createCanvas(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return canvas;
}

/**
 * Creates a botanical peony petal albedo map for the given palette.
 * UV convention: v = 0 is the petal claw base (bottom of canvas), v = 1 is the ruffled tip (top).
 */
function buildPetalAlbedoTexture(palette, seed) {
  const size = 512;
  const canvas = createCanvas(size);
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(seed);

  // Canvas Y=size corresponds to UV v=0 (base), Y=0 corresponds to UV v=1 (tip)
  const grad = ctx.createLinearGradient(0, size, 0, 0);
  grad.addColorStop(0.0, palette.base);
  grad.addColorStop(0.28, palette.mid);
  grad.addColorStop(0.76, palette.mid);
  grad.addColorStop(0.94, palette.tip);
  grad.addColorStop(1.0, '#ffffff');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Soft radial highlight near the upper-center petal belly
  const bellyGlow = ctx.createRadialGradient(
    size * 0.5,
    size * 0.34,
    size * 0.04,
    size * 0.5,
    size * 0.38,
    size * 0.48
  );
  bellyGlow.addColorStop(0.0, 'rgba(255, 255, 255, 0.14)');
  bellyGlow.addColorStop(0.65, 'rgba(255, 255, 255, 0.03)');
  bellyGlow.addColorStop(1.0, 'rgba(0, 0, 0, 0.08)');
  ctx.fillStyle = bellyGlow;
  ctx.fillRect(0, 0, size, size);

  // Delicate branching botanical veins radiating from the base claw
  ctx.save();
  for (let i = 0; i < 64; i++) {
    const t = (i / 63) * 2 - 1; // -1..1 spread
    const startX = size * (0.5 + t * 0.09);
    const startY = size * 1.02;
    const endX = size * (0.5 + t * 0.52 + (rng() - 0.5) * 0.05);
    const endY = size * (0.04 + Math.abs(t) * 0.14 + rng() * 0.06);
    const ctrlX = size * (0.5 + t * 0.28 + (rng() - 0.5) * 0.06);
    const ctrlY = size * (0.52 + rng() * 0.1);

    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
    ctx.lineWidth = 0.7 + rng() * 1.25;
    const isLightVein = i % 3 === 0;
    ctx.strokeStyle = isLightVein
      ? 'rgba(255, 248, 252, 0.11)'
      : 'rgba(24, 6, 16, 0.09)';
    ctx.stroke();
  }

  // Ultra-fine silk micro-striations
  for (let i = 0; i < 120; i++) {
    const x = rng() * size;
    const y0 = size * (0.15 + rng() * 0.7);
    const len = 30 + rng() * 90;
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x + (x - size * 0.5) * 0.12, y0 - len);
    ctx.lineWidth = 0.6;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
    ctx.stroke();
  }
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Shared bump map with radial veins + longitudinal folds + upper ruffled creases.
 */
function buildPetalBumpTexture() {
  const size = 512;
  const canvas = createCanvas(size);
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(4242);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Broad soft folds along the petal length
  for (let i = 0; i < 18; i++) {
    const u = i / 17;
    const x = u * size;
    const g = ctx.createLinearGradient(x - 18, 0, x + 18, 0);
    const bright = i % 2 === 0 ? 155 : 105;
    g.addColorStop(0, 'rgba(128,128,128,0)');
    g.addColorStop(0.5, `rgba(${bright},${bright},${bright},0.22)`);
    g.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 18, 0, 36, size * 0.85);
  }

  // Crisp botanical vein ridges
  for (let i = 0; i < 72; i++) {
    const t = (i / 71) * 2 - 1;
    const startX = size * (0.5 + t * 0.08);
    const endX = size * (0.5 + t * 0.54 + (rng() - 0.5) * 0.04);
    const endY = size * (0.03 + Math.abs(t) * 0.14);
    const ctrlX = size * (0.5 + t * 0.3);
    const ctrlY = size * 0.52;

    ctx.beginPath();
    ctx.moveTo(startX, size * 1.02);
    ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
    ctx.lineWidth = 1.1 + rng() * 1.3;
    const val = i % 2 === 0 ? 185 : 95;
    ctx.strokeStyle = `rgba(${val}, ${val}, ${val}, 0.28)`;
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Shared roughness map: satin inner veins (~0.42), softer velvety margins (~0.66).
 */
function buildPetalRoughnessTexture() {
  const size = 512;
  const canvas = createCanvas(size);
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.68,
    size * 0.05,
    size * 0.5,
    size * 0.45,
    size * 0.62
  );
  grad.addColorStop(0.0, 'rgb(108, 108, 108)'); // ~0.42 satin sheen
  grad.addColorStop(0.65, 'rgb(138, 138, 138)'); // ~0.54
  grad.addColorStop(1.0, 'rgb(168, 168, 168)'); // ~0.66 velvety rim
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Rich botanical peony foliage albedo (deep emerald with authentic subtle crimson rim) + pinnate vein bump.
 */
function buildFoliageTextures() {
  const size = 512;
  const albedoCanvas = createCanvas(size);
  const aCtx = albedoCanvas.getContext('2d');

  const grad = aCtx.createLinearGradient(0, size, 0, 0);
  grad.addColorStop(0.0, '#132d18');
  grad.addColorStop(0.45, '#1d4623');
  grad.addColorStop(0.85, '#27592c');
  grad.addColorStop(1.0, '#46262a'); // subtle burgundy-tipped peony leaf edge
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, size, size);

  // Subtle crimson edge aura on left/right borders
  const edgeTint = aCtx.createRadialGradient(
    size * 0.5,
    size * 0.52,
    size * 0.25,
    size * 0.5,
    size * 0.5,
    size * 0.55
  );
  edgeTint.addColorStop(0, 'rgba(0,0,0,0)');
  edgeTint.addColorStop(0.82, 'rgba(65, 22, 30, 0.14)');
  edgeTint.addColorStop(1, 'rgba(92, 24, 38, 0.36)');
  aCtx.fillStyle = edgeTint;
  aCtx.fillRect(0, 0, size, size);

  const bumpCanvas = createCanvas(size);
  const bCtx = bumpCanvas.getContext('2d');
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Midrib vein
  aCtx.strokeStyle = 'rgba(130, 175, 110, 0.28)';
  aCtx.lineWidth = 4;
  aCtx.beginPath();
  aCtx.moveTo(size * 0.5, size);
  aCtx.lineTo(size * 0.5, size * 0.05);
  aCtx.stroke();

  bCtx.strokeStyle = 'rgba(220, 220, 220, 0.65)';
  bCtx.lineWidth = 5;
  bCtx.beginPath();
  bCtx.moveTo(size * 0.5, size);
  bCtx.lineTo(size * 0.5, size * 0.05);
  bCtx.stroke();

  // Pinnate lateral veins
  for (let i = 1; i <= 11; i++) {
    const yBase = size * (1 - i * 0.08);
    const span = Math.sin((i / 12) * Math.PI) * size * 0.42;
    for (const dir of [-1, 1]) {
      aCtx.beginPath();
      aCtx.moveTo(size * 0.5, yBase);
      aCtx.quadraticCurveTo(
        size * 0.5 + dir * span * 0.55,
        yBase - size * 0.03,
        size * 0.5 + dir * span,
        yBase - size * 0.1
      );
      aCtx.lineWidth = 1.6;
      aCtx.strokeStyle = 'rgba(142, 185, 116, 0.18)';
      aCtx.stroke();

      bCtx.beginPath();
      bCtx.moveTo(size * 0.5, yBase);
      bCtx.quadraticCurveTo(
        size * 0.5 + dir * span * 0.55,
        yBase - size * 0.03,
        size * 0.5 + dir * span,
        yBase - size * 0.1
      );
      bCtx.lineWidth = 2.0;
      bCtx.strokeStyle = 'rgba(195, 195, 195, 0.45)';
      bCtx.stroke();
    }
  }

  const albedo = new THREE.CanvasTexture(albedoCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.anisotropy = 4;
  albedo.needsUpdate = true;

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.anisotropy = 4;
  bump.needsUpdate = true;

  return { albedo, bump };
}

/**
 * Generates and caches all procedural PBR textures used across the bouquet.
 */
export function createBouquetTextures() {
  const petalAlbedo = {};
  let seedOffset = 100;
  for (const [key, palette] of Object.entries(PALETTES)) {
    petalAlbedo[key] = buildPetalAlbedoTexture(palette, 700 + seedOffset);
    seedOffset += 137;
  }

  const petalBump = buildPetalBumpTexture();
  const petalRoughness = buildPetalRoughnessTexture();
  const foliage = buildFoliageTextures();

  return {
    petalAlbedo,
    petalBump,
    petalRoughness,
    foliageAlbedo: foliage.albedo,
    foliageBump: foliage.bump,
  };
}
