import * as THREE from 'three';
import { BOUQUET_FLOWERS, COLOR_KEYS, PALETTES } from '../config/bouquetConfig.js';

/**
 * GPU-accelerated magical particle system:
 * 1. 2,600 color-matched blooming sparkles, fairy dust, and 4-point stars
 *    emitted directly from each peony in its exact palette color.
 * 2. 20 glowing orbital/helical light trails weaving around the bouquet.
 * 3. Interactive click/hover burst emission.
 */
export function createMagicParticles(bouquet) {
  const group = new THREE.Group();
  group.name = 'MagicalParticleSystem';

  const pixelRatio = Math.min(window.devicePixelRatio, 2);

  // =========================================================================
  // 1. Color-Matched Blooming Sparkles & Fairy Dust (2,600 particles)
  // =========================================================================
  const COUNT = 2600;
  const positions = new Float32Array(COUNT * 3);
  const velocities = new Float32Array(COUNT * 3);
  const colors = new Float32Array(COUNT * 3);
  const sizes = new Float32Array(COUNT);
  const alphas = new Float32Array(COUNT);
  const kinds = new Float32Array(COUNT); // 0 = bokeh dust, 1 = 4-point star, 2 = ember core
  const seeds = new Float32Array(COUNT);

  const ages = new Float32Array(COUNT);
  const lifetimes = new Float32Array(COUNT);
  const parentFlower = new Uint8Array(COUNT);

  const paletteCache = {};
  for (const key of COLOR_KEYS) {
    paletteCache[key] = {
      primary: new THREE.Color(PALETTES[key].particlePrimary),
      secondary: new THREE.Color(PALETTES[key].particleSecondary),
    };
  }
  const tmpColor = new THREE.Color();

  // =========================================================================
  // 3. Rapid-Click Starlight Text Reveal ("YAVUZ SELIM" / "LOVES YOU")
  // =========================================================================
  const TEXT_PARTICLE_COUNT = 2800;
  const TEXT_REVEAL_DURATION = 14.5;

  let clickCharge = 0;
  let revealActive = false;
  let revealTimer = 0;
  let trailScatterActive = false;
  let trailScatterTimer = 0;

  function drawSpacedText(ctx, text, cx, cy, extraSpace) {
    const chars = Array.from(text);
    const widths = chars.map((ch) => ctx.measureText(ch).width);
    const totalWidth =
      widths.reduce((sum, w) => sum + w, 0) + extraSpace * Math.max(0, chars.length - 1);
    let x = cx - totalWidth * 0.5;
    for (let i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], x + widths[i] * 0.5, cy);
      x += widths[i] + extraSpace;
    }
  }

  function sampleStarlightTextPoints() {
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 380;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 84px Georgia, "Times New Roman", serif';
    drawSpacedText(ctx, 'YAVUZ SELIM', canvas.width * 0.5, 126, 7);
    ctx.font = '600 72px Georgia, "Times New Roman", serif';
    drawSpacedText(ctx, 'LOVES YOU', canvas.width * 0.5, 256, 8);

    const img = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const candidates = [];
    const step = 2;

    for (let py = 0; py < canvas.height; py += step) {
      for (let px = 0; px < canvas.width; px += step) {
        const alpha = img[(py * canvas.width + px) * 4 + 3];
        if (alpha > 135) {
          const nx = (px / canvas.width - 0.5) * 4.15;
          const ny = (0.5 - py / canvas.height) * 1.15;
          candidates.push([nx, ny, (Math.random() - 0.5) * 0.025]);
        }
      }
    }

    // Fisher-Yates shuffle for uniform star distribution across every letter
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = candidates[i];
      candidates[i] = candidates[j];
      candidates[j] = tmp;
    }

    return candidates;
  }

  let textSampleCache = null;
  const textPositions = new Float32Array(TEXT_PARTICLE_COUNT * 3);
  const textStartPositions = new Float32Array(TEXT_PARTICLE_COUNT * 3);
  const textScatterPositions = new Float32Array(TEXT_PARTICLE_COUNT * 3);
  const textTargetLocal = new Float32Array(TEXT_PARTICLE_COUNT * 3);
  const textColors = new Float32Array(TEXT_PARTICLE_COUNT * 3);
  const textSizes = new Float32Array(TEXT_PARTICLE_COUNT);
  const textAlphas = new Float32Array(TEXT_PARTICLE_COUNT);
  const textKinds = new Float32Array(TEXT_PARTICLE_COUNT);
  const textSeeds = new Float32Array(TEXT_PARTICLE_COUNT);

  const textPalette = [
    new THREE.Color('#ffe38a'), // champagne gold
    new THREE.Color('#fffaf0'), // starlight pearl
    new THREE.Color('#ffbfe0'), // romantic rose
    new THREE.Color('#aee6ff'), // celestial ice-blue
  ];

  for (let i = 0; i < TEXT_PARTICLE_COUNT; i++) {
    const c = textPalette[i % textPalette.length];
    textColors[i * 3] = c.r;
    textColors[i * 3 + 1] = c.g;
    textColors[i * 3 + 2] = c.b;
    textKinds[i] = i % 5 === 0 ? 1.0 : 0.0;
    textSizes[i] = i % 5 === 0 ? 7.2 + Math.random() * 4.2 : 4.2 + Math.random() * 2.6;
    textSeeds[i] = Math.random() * 100.0;
    textAlphas[i] = 0;
  }

  const textGeo = new THREE.BufferGeometry();
  const textPosAttr = new THREE.BufferAttribute(textPositions, 3);
  textPosAttr.setUsage(THREE.DynamicDrawUsage);
  const textAlphaAttr = new THREE.BufferAttribute(textAlphas, 1);
  textAlphaAttr.setUsage(THREE.DynamicDrawUsage);

  textGeo.setAttribute('position', textPosAttr);
  textGeo.setAttribute('color', new THREE.BufferAttribute(textColors, 3));
  textGeo.setAttribute('aSize', new THREE.BufferAttribute(textSizes, 1));
  textGeo.setAttribute('aAlpha', textAlphaAttr);
  textGeo.setAttribute('aKind', new THREE.BufferAttribute(textKinds, 1));
  textGeo.setAttribute('aSeed', new THREE.BufferAttribute(textSeeds, 1));

  const textMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
    },
    vertexShader: `
      attribute float aSize;
      attribute float aAlpha;
      attribute float aKind;
      attribute float aSeed;
      attribute vec3 color;
      uniform float uTime;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vKind;
      varying float vSeed;

      void main() {
        vColor = color;
        vAlpha = aAlpha;
        vKind = aKind;
        vSeed = aSeed;

        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float twinkle = 0.85 + 0.22 * sin(uTime * 4.8 + aSeed);
        gl_PointSize = aSize * uPixelRatio * twinkle * (10.5 / max(1.4, -mv.z));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vKind;
      varying float vSeed;

      void main() {
        if (vAlpha <= 0.005) discard;
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;

        float intensity = 0.0;
        if (vKind > 0.5) {
          float rot = uTime * 0.65 + vSeed;
          float c = cos(rot), s = sin(rot);
          vec2 ruv = vec2(c * uv.x - s * uv.y, s * uv.x + c * uv.y);
          float sx = exp(-abs(ruv.y) * 34.0) * exp(-abs(ruv.x) * 8.0);
          float sy = exp(-abs(ruv.x) * 34.0) * exp(-abs(ruv.y) * 8.0);
          float core = exp(-d * d * 42.0);
          intensity = core * 0.78 + (sx + sy) * 0.52;
        } else {
          intensity = exp(-d * d * 36.0) * 0.85;
        }

        float a = clamp(intensity * vAlpha * 0.68, 0.0, 1.0);
        gl_FragColor = vec4(vColor * (1.0 + intensity * 0.16), a);
      }
    `,
  });

  const textPoints = new THREE.Points(textGeo, textMat);
  textPoints.frustumCulled = false;
  textPoints.visible = false;
  group.add(textPoints);

  const textCenterPos = new THREE.Vector3(0, 2.38, 0.18);
  const vLocalTarget = new THREE.Vector3();
  const vWorldTarget = new THREE.Vector3();

  function spawnParticle(i, flowerIdx, burstMode = false) {
    const st = bouquet.flowerStates[flowerIdx];
    const origin = st.worldPos;
    const pal = paletteCache[st.cfg.colorKey];

    parentFlower[i] = flowerIdx;
    ages[i] = 0;
    lifetimes[i] = burstMode ? 1.6 + Math.random() * 1.8 : 2.6 + Math.random() * 3.6;

    // Spawn near the petals / heart of the chosen peony
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.65;
    const r = (burstMode ? 0.18 : 0.25) + Math.random() * 0.42;

    positions[i * 3] = origin.x + Math.sin(phi) * Math.cos(theta) * r;
    positions[i * 3 + 1] = origin.y + Math.cos(phi) * r * 0.75 + 0.08;
    positions[i * 3 + 2] = origin.z + Math.sin(phi) * Math.sin(theta) * r;

    const speed = burstMode ? 0.55 + Math.random() * 0.95 : 0.14 + Math.random() * 0.34;
    velocities[i * 3] = Math.cos(theta) * speed * 0.65 + (Math.random() - 0.5) * 0.12;
    velocities[i * 3 + 1] = speed * (0.75 + Math.random() * 0.85);
    velocities[i * 3 + 2] = Math.sin(theta) * speed * 0.65 + (Math.random() - 0.5) * 0.12;

    tmpColor.lerpColors(pal.primary, pal.secondary, Math.random());
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;

    const roll = Math.random();
    if (roll > 0.62) {
      kinds[i] = 1.0; // crisp 4-point star
      sizes[i] = (burstMode ? 12 : 8.5) + Math.random() * 10;
    } else if (roll > 0.24) {
      kinds[i] = 0.0; // glowing fairy dust bokeh
      sizes[i] = 6.5 + Math.random() * 11;
    } else {
      kinds[i] = 2.0; // tiny luminous ember pinpoint
      sizes[i] = 4.5 + Math.random() * 6;
    }
    seeds[i] = Math.random() * 100.0;
    alphas[i] = 0;
  }

  // Initialize particles staggered across all 12 peonies
  for (let i = 0; i < COUNT; i++) {
    const fIdx = i % BOUQUET_FLOWERS.length;
    spawnParticle(i, fIdx, false);
    // Pre-age so they don't all pop in on frame 0
    ages[i] = Math.random() * lifetimes[i];
  }

  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  const colAttr = new THREE.BufferAttribute(colors, 3);
  colAttr.setUsage(THREE.DynamicDrawUsage);
  const sizeAttr = new THREE.BufferAttribute(sizes, 1);
  sizeAttr.setUsage(THREE.DynamicDrawUsage);
  const alphaAttr = new THREE.BufferAttribute(alphas, 1);
  alphaAttr.setUsage(THREE.DynamicDrawUsage);

  geo.setAttribute('position', posAttr);
  geo.setAttribute('color', colAttr);
  geo.setAttribute('aSize', sizeAttr);
  geo.setAttribute('aAlpha', alphaAttr);
  geo.setAttribute('aKind', new THREE.BufferAttribute(kinds, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
    },
    vertexShader: `
      attribute float aSize;
      attribute float aAlpha;
      attribute float aKind;
      attribute float aSeed;
      attribute vec3 color;
      uniform float uTime;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vKind;
      varying float vSeed;

      void main() {
        vColor = color;
        vAlpha = aAlpha;
        vKind = aKind;
        vSeed = aSeed;

        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float twinkle = 0.8 + 0.25 * sin(uTime * 4.2 + aSeed);
        gl_PointSize = aSize * uPixelRatio * twinkle * (10.5 / max(1.4, -mv.z));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vKind;
      varying float vSeed;

      void main() {
        if (vAlpha <= 0.005) discard;
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;

        float intensity = 0.0;
        if (vKind > 1.5) {
          // Tiny bright ember orb
          intensity = exp(-d * d * 36.0);
        } else if (vKind > 0.5) {
          // Twinkling 4-point star
          float rot = uTime * 0.6 + vSeed;
          float c = cos(rot), s = sin(rot);
          vec2 ruv = vec2(c * uv.x - s * uv.y, s * uv.x + c * uv.y);
          float sx = exp(-abs(ruv.y) * 28.0) * exp(-abs(ruv.x) * 6.0);
          float sy = exp(-abs(ruv.x) * 28.0) * exp(-abs(ruv.y) * 6.0);
          float core = exp(-d * d * 34.0);
          intensity = core * 0.75 + (sx + sy) * 0.72;
        } else {
          // Creamy glowing fairy dust bokeh
          intensity = exp(-d * 6.2) * 0.85 + exp(-d * d * 24.0) * 0.45;
        }

        float a = clamp(intensity * vAlpha * 0.72, 0.0, 1.0);
        gl_FragColor = vec4(vColor * (1.0 + intensity * 0.22), a);
      }
    `,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  group.add(points);

  // =========================================================================
  // 2. Delicate Glowing Light Trails (20 flowing helical ribbons, 5 per color)
  // =========================================================================
  const TRAIL_COUNT = 20;
  const TRAIL_SEGS = 42;
  const trails = [];

  for (let t = 0; t < TRAIL_COUNT; t++) {
    const colorKey = COLOR_KEYS[t % COLOR_KEYS.length];
    const pal = PALETTES[colorKey];

    // Bind each trail to one of the 3 flowers of that color
    const matchingFlowers = bouquet.flowerStates.filter((f) => f.cfg.colorKey === colorKey);
    const hostFlower = matchingFlowers[Math.floor(t / COLOR_KEYS.length) % matchingFlowers.length];

    const tPos = new Float32Array(TRAIL_SEGS * 3);
    const tProgress = new Float32Array(TRAIL_SEGS);
    for (let s = 0; s < TRAIL_SEGS; s++) {
      tProgress[s] = s / (TRAIL_SEGS - 1);
    }

    const tGeo = new THREE.BufferGeometry();
    const tPosAttr = new THREE.BufferAttribute(tPos, 3);
    tPosAttr.setUsage(THREE.DynamicDrawUsage);
    tGeo.setAttribute('position', tPosAttr);
    tGeo.setAttribute('aProgress', new THREE.BufferAttribute(tProgress, 1));

    const tMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(pal.particlePrimary) },
        uTipColor: { value: new THREE.Color(pal.particleSecondary) },
        uOpacity: { value: 0 },
        uPixelRatio: { value: pixelRatio },
      },
      vertexShader: `
        attribute float aProgress;
        uniform float uPixelRatio;
        varying float vProg;
        void main() {
          vProg = aProgress;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = mix(2.5, 13.0, pow(aProgress, 2.0)) * uPixelRatio * (10.0 / max(1.5, -mv.z));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform vec3 uTipColor;
        uniform float uOpacity;
        varying float vProg;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float glow = exp(-d * d * 22.0);
          vec3 col = mix(uColor, uTipColor, pow(vProg, 2.0));
          float alpha = glow * pow(vProg, 1.45) * uOpacity;
          gl_FragColor = vec4(col * 1.25, alpha);
        }
      `,
    });

    const tPoints = new THREE.Points(tGeo, tMat);
    tPoints.frustumCulled = false;
    group.add(tPoints);

    trails.push({
      hostFlower,
      mesh: tPoints,
      posAttr: tPosAttr,
      mat: tMat,
      orbitRadius: 0.45 + (t % 5) * 0.16,
      orbitSpeed: (t % 2 === 0 ? 1 : -1) * (0.7 + Math.random() * 0.55),
      phase: Math.random() * Math.PI * 2,
      heightSpan: 0.75 + Math.random() * 0.65,
    });
  }

  let burstCursor = 0;

  /**
   * Spawns a celebration fountain of color-matched stars from a specific peony.
   */
  function triggerBurst(flowerIndex, count = 90) {
    for (let k = 0; k < count; k++) {
      const idx = (burstCursor + k) % COUNT;
      spawnParticle(idx, flowerIndex, true);
    }
    burstCursor = (burstCursor + count) % COUNT;
  }

  function setClickCharge(normalizedCharge) {
    clickCharge = Math.max(0, Math.min(1, normalizedCharge));
  }

  function triggerLoveSkyReveal(originFlowerIndex = 0) {
    if (!textSampleCache) {
      textSampleCache = sampleStarlightTextPoints();
    }

    // Extra multi-color skyward burst from all flowers
    for (let f = 0; f < bouquet.flowerStates.length; f++) {
      triggerBurst(f, 26);
    }
    triggerBurst(originFlowerIndex, 120);

    const sampleCount = Math.max(1, textSampleCache.length);
    for (let i = 0; i < TEXT_PARTICLE_COUNT; i++) {
      const sample = textSampleCache[i % sampleCount];
      textTargetLocal[i * 3] = sample[0];
      textTargetLocal[i * 3 + 1] = sample[1];
      textTargetLocal[i * 3 + 2] = sample[2];

      // Start near flowers & orbiting lights
      const hostIdx = i % bouquet.flowerStates.length;
      const hostPos = bouquet.flowerStates[hostIdx].worldPos;
      const ang = Math.random() * Math.PI * 2;
      const rad = 0.2 + Math.random() * 0.55;
      const sx = hostPos.x + Math.cos(ang) * rad;
      const sy = hostPos.y + 0.15 + Math.random() * 0.35;
      const sz = hostPos.z + Math.sin(ang) * rad;

      textStartPositions[i * 3] = sx;
      textStartPositions[i * 3 + 1] = sy;
      textStartPositions[i * 3 + 2] = sz;
      textPositions[i * 3] = sx;
      textPositions[i * 3 + 1] = sy;
      textPositions[i * 3 + 2] = sz;

      // Skyward outward scatter arc
      const scatterAngle = ang + (Math.random() - 0.5) * 0.9;
      const scatterRad = 1.8 + Math.random() * 2.5;
      textScatterPositions[i * 3] = Math.cos(scatterAngle) * scatterRad;
      textScatterPositions[i * 3 + 1] = 1.65 + Math.random() * 1.75;
      textScatterPositions[i * 3 + 2] = Math.sin(scatterAngle) * scatterRad * 0.7;
    }

    textPosAttr.needsUpdate = true;
    revealActive = true;
    revealTimer = 0;
    trailScatterActive = true;
    trailScatterTimer = 0;
    textPoints.visible = true;
  }

  function resetLoveSkyReveal() {
    clickCharge = 0;
    revealActive = false;
    revealTimer = 0;
    trailScatterActive = false;
    trailScatterTimer = 0;
    textPoints.visible = false;
  }

  function easeOutCubic(t) {
    const x = Math.max(0, Math.min(1, t));
    return 1 - Math.pow(1 - x, 3);
  }

  function easeInOutQuint(t) {
    const x = Math.max(0, Math.min(1, t));
    return x < 0.5 ? 16 * x * x * x * x * x : 1 - Math.pow(-2 * x + 2, 5) / 2;
  }

  function update(elapsed, dt, expState, audio, camera) {
    mat.uniforms.uTime.value = elapsed;
    textMat.uniforms.uTime.value = elapsed;
    const energy = audio ? audio.energy : 0;
    const beatPulse = audio ? audio.beatPulse : 0;

    // 1. Update 2,600 sparkle particles
    for (let i = 0; i < COUNT; i++) {
      ages[i] += dt * (1.0 + energy * 0.45);
      let fIdx = parentFlower[i];
      let st = bouquet.flowerStates[fIdx];

      if (ages[i] >= lifetimes[i]) {
        // Reassign cleanly across flowers, preferring actively blooming ones
        fIdx = (fIdx + 1) % bouquet.flowerStates.length;
        spawnParticle(i, fIdx, false);
        st = bouquet.flowerStates[fIdx];
      }

      const lifeT = ages[i] / lifetimes[i];
      const idx3 = i * 3;

      // Gentle upward buoyancy + 3D helical curl drift
      const seed = seeds[i];
      const swirlAngle = elapsed * 0.9 + seed;
      velocities[idx3] += Math.cos(swirlAngle) * dt * 0.08;
      velocities[idx3 + 2] += Math.sin(swirlAngle) * dt * 0.08;
      velocities[idx3 + 1] += dt * 0.035;

      // Mild drag
      const drag = 1 - Math.min(0.4, dt * 0.45);
      velocities[idx3] *= drag;
      velocities[idx3 + 1] *= drag;
      velocities[idx3 + 2] *= drag;

      positions[idx3] += velocities[idx3] * dt;
      positions[idx3 + 1] += velocities[idx3 + 1] * dt;
      positions[idx3 + 2] += velocities[idx3 + 2] * dt;

      // Smooth fade-in and fade-out envelope gated by parent peony's bloom & awakening
      const envelope = Math.sin(Math.min(1, lifeT) * Math.PI);
      let activity = 0.06; // faint mysterious stardust when closed
      if (expState.started) {
        const bloomBurst = Math.sin(st.bloom * Math.PI) * 0.42;
        activity = 0.16 + st.bloom * 0.46 + bloomBurst + st.hoverGlow * 0.4 + st.clickPulse * 0.5;
      }

      alphas[i] = Math.min(0.82, envelope * activity * (0.85 + beatPulse * 0.3));
    }

    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    sizeAttr.needsUpdate = true;
    alphaAttr.needsUpdate = true;

    // 2. Update 20 delicate glowing orbital trails (with rapid-click charge & skyward scatter)
    let trailScatterLift = 0;
    let trailScatterRadBoost = 1.0;
    let trailSpeedMult = 1.0 + clickCharge * 1.45;
    let trailBrightnessBoost = 1.0 + clickCharge * 0.45;

    if (trailScatterActive) {
      trailScatterTimer += dt;
      if (trailScatterTimer >= TEXT_REVEAL_DURATION) {
        trailScatterActive = false;
      } else if (trailScatterTimer < 1.8) {
        // Explosive skyward dispersion
        const p = easeOutCubic(trailScatterTimer / 1.8);
        trailScatterLift = p * 2.15;
        trailScatterRadBoost = 1.0 + p * 2.2;
        trailSpeedMult = 2.6;
        trailBrightnessBoost = 1.45;
      } else if (trailScatterTimer < 9.5) {
        // Wide luminous celestial arcs framing the starlight text
        const wave = Math.sin(((trailScatterTimer - 1.8) / 7.7) * Math.PI);
        trailScatterLift = 1.45 + wave * 0.75;
        trailScatterRadBoost = 2.3 + wave * 0.85;
        trailSpeedMult = 1.65;
        trailBrightnessBoost = 1.3;
      } else {
        // Smoothly glide back into flower orbits
        const back = 1 - easeInOutQuint((trailScatterTimer - 9.5) / 4.0);
        trailScatterLift = back * 1.45;
        trailScatterRadBoost = 1.0 + back * 1.3;
        trailSpeedMult = 1.0 + back * 0.65;
        trailBrightnessBoost = 1.0 + back * 0.3;
      }
    }

    for (let t = 0; t < trails.length; t++) {
      const tr = trails[t];
      const st = tr.hostFlower;
      const origin = st.worldPos;
      const posArr = tr.posAttr.array;

      const baseOpacity = expState.started
        ? Math.min(0.85, 0.12 + st.bloom * 0.55 + Math.sin(st.bloom * Math.PI) * 0.3 + beatPulse * 0.2)
        : 0.04 + clickCharge * 0.35;
      const targetOpacity = Math.min(0.95, baseOpacity * trailBrightnessBoost);
      tr.mat.uniforms.uOpacity.value +=
        (targetOpacity - tr.mat.uniforms.uOpacity.value) * Math.min(1, dt * 4.5);

      for (let s = 0; s < TRAIL_SEGS; s++) {
        const frac = s / (TRAIL_SEGS - 1); // 0 = tail, 1 = glowing head
        const trailLag = (1 - frac) * 0.95;
        const theta = (elapsed - trailLag) * tr.orbitSpeed * trailSpeedMult + tr.phase;
        const rad =
          tr.orbitRadius *
          (0.75 + 0.35 * Math.sin((elapsed - trailLag) * 0.7 + tr.phase)) *
          (1 + clickCharge * 0.28) *
          trailScatterRadBoost;
        const yWave =
          Math.sin((elapsed - trailLag) * 1.15 + tr.phase) * tr.heightSpan * 0.45 +
          frac * 0.25 +
          trailScatterLift * (0.65 + 0.55 * Math.sin(tr.phase + t));

        posArr[s * 3] = origin.x + Math.cos(theta) * rad;
        posArr[s * 3 + 1] = origin.y + 0.18 + yWave;
        posArr[s * 3 + 2] = origin.z + Math.sin(theta) * rad;
      }
      tr.posAttr.needsUpdate = true;
    }

    // 3. Update 3D Starlight Text Reveal ("YAVUZ SELIM" / "LOVES YOU")
    if (revealActive) {
      revealTimer += dt;
      if (revealTimer >= TEXT_REVEAL_DURATION) {
        revealActive = false;
        textPoints.visible = false;
      } else {
        const camQuat = camera ? camera.quaternion : null;

        for (let i = 0; i < TEXT_PARTICLE_COUNT; i++) {
          const i3 = i * 3;
          const seed = textSeeds[i];

          vLocalTarget.set(
            textTargetLocal[i3],
            textTargetLocal[i3 + 1],
            textTargetLocal[i3 + 2]
          );
          if (camQuat) {
            vLocalTarget.applyQuaternion(camQuat);
          }
          vWorldTarget.copy(vLocalTarget).add(textCenterPos);

          if (revealTimer < 1.45) {
            // Phase 1: Explosive skyward scatter
            const p = easeOutCubic(revealTimer / 1.45);
            const arc = Math.sin(p * Math.PI) * 0.55;
            textPositions[i3] = THREE.MathUtils.lerp(
              textStartPositions[i3],
              textScatterPositions[i3],
              p
            );
            textPositions[i3 + 1] =
              THREE.MathUtils.lerp(
                textStartPositions[i3 + 1],
                textScatterPositions[i3 + 1],
                p
              ) + arc;
            textPositions[i3 + 2] = THREE.MathUtils.lerp(
              textStartPositions[i3 + 2],
              textScatterPositions[i3 + 2],
              p
            );
            textAlphas[i] = Math.min(1.0, p * 1.4) * 0.85;
          } else if (revealTimer < 3.4) {
            // Phase 2: Magical swirl & coalescence into letters
            const p = easeInOutQuint((revealTimer - 1.45) / 1.95);
            const swirl = (1 - p) * 0.55;
            const ang = elapsed * 2.6 + seed;
            textPositions[i3] =
              THREE.MathUtils.lerp(textScatterPositions[i3], vWorldTarget.x, p) +
              Math.cos(ang) * swirl;
            textPositions[i3 + 1] =
              THREE.MathUtils.lerp(textScatterPositions[i3 + 1], vWorldTarget.y, p) +
              Math.sin(ang) * swirl * 0.4;
            textPositions[i3 + 2] =
              THREE.MathUtils.lerp(textScatterPositions[i3 + 2], vWorldTarget.z, p) +
              Math.sin(ang) * swirl;
            textAlphas[i] = 0.88 + p * 0.12;
          } else if (revealTimer < 11.4) {
            // Phase 3: Radiant hold & delicate 4D shimmer
            const shimmer = 0.004 + beatPulse * 0.005;
            textPositions[i3] = vWorldTarget.x + Math.sin(elapsed * 2.1 + seed) * shimmer;
            textPositions[i3 + 1] =
              vWorldTarget.y + Math.cos(elapsed * 1.8 + seed) * shimmer * 1.4;
            textPositions[i3 + 2] = vWorldTarget.z + Math.sin(elapsed * 1.5 + seed) * shimmer;
            textAlphas[i] = 0.88 + 0.12 * Math.sin(elapsed * 3.0 + seed);
          } else {
            // Phase 4: Serene upward cosmic dissolve
            const p = (revealTimer - 11.4) / (TEXT_REVEAL_DURATION - 11.4);
            const drift = p * p * 1.25;
            textPositions[i3] = vWorldTarget.x + Math.sin(elapsed * 1.4 + seed) * p * 0.45;
            textPositions[i3 + 1] = vWorldTarget.y + drift;
            textPositions[i3 + 2] = vWorldTarget.z + Math.cos(elapsed * 1.4 + seed) * p * 0.45;
            textAlphas[i] = Math.max(0, (1 - easeOutCubic(p)) * 0.95);
          }
        }

        textPosAttr.needsUpdate = true;
        textAlphaAttr.needsUpdate = true;
      }
    }
  }

  function setPixelRatio(pr) {
    mat.uniforms.uPixelRatio.value = pr;
    textMat.uniforms.uPixelRatio.value = pr;
    for (let t = 0; t < trails.length; t++) {
      trails[t].mat.uniforms.uPixelRatio.value = pr;
    }
  }

  return {
    group,
    update,
    triggerBurst,
    setClickCharge,
    triggerLoveSkyReveal,
    resetLoveSkyReveal,
    setPixelRatio,
  };
}
