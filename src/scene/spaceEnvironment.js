import * as THREE from 'three';

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Creates the Enchanted Deep Space background:
 * - Animated 3D FBM Nebula Sky Dome
 * - 4,200 spectral twinkling stars
 * - 3 distant spiral galaxies
 * - Volumetric-looking celestial light rays behind the bouquet
 * - Floating cosmic bokeh dust + whisper-subtle crystalline snow/ice sparkles
 */
export function createSpaceEnvironment() {
  const group = new THREE.Group();
  group.name = 'EnchantedSpaceEnvironment';

  const sharedUniforms = {
    uTime: { value: 0 },
    uLuminosity: { value: 0.36 },
    uAudioBass: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
  };

  // =========================================================================
  // 1. Procedural Deep-Space Nebula Sky Dome
  // =========================================================================
  const nebulaGeo = new THREE.SphereGeometry(95, 48, 32);
  const nebulaMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uLuminosity: sharedUniforms.uLuminosity,
      uAudioBass: sharedUniforms.uAudioBass,
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uLuminosity;
      uniform float uAudioBass;
      varying vec3 vWorldDir;

      float hash(vec3 p) {
        p = fract(p * vec3(443.897, 441.423, 437.195));
        p += dot(p, p.yzx + 19.19);
        return fract((p.x + p.y) * p.z);
      }

      float noise(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float n000 = hash(i + vec3(0,0,0));
        float n100 = hash(i + vec3(1,0,0));
        float n010 = hash(i + vec3(0,1,0));
        float n110 = hash(i + vec3(1,1,0));
        float n001 = hash(i + vec3(0,0,1));
        float n101 = hash(i + vec3(1,0,1));
        float n011 = hash(i + vec3(0,1,1));
        float n111 = hash(i + vec3(1,1,1));
        return mix(
          mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
          mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
          f.z
        );
      }

      float fbm(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 5; i++) {
          v += a * noise(p);
          p = p * 2.04 + vec3(1.7, 9.2, 4.3);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float t = uTime * 0.018;

        // Deep cosmic obsidian -> midnight blue -> royal violet gradient
        float horizon = smoothstep(-0.7, 0.75, dir.y);
        vec3 baseSpace = mix(vec3(0.004, 0.006, 0.018), vec3(0.012, 0.02, 0.065), horizon);

        // Domain-warped nebula clouds
        vec3 q = dir * 2.2 + vec3(t, -t * 0.6, t * 0.4);
        float warp = fbm(q);
        float cloudA = fbm(q + warp * 1.45 + vec3(2.1, 0.7, -1.3));
        float cloudB = fbm(q * 1.65 - warp * 1.1 + vec3(-3.4, 2.2, 1.8));

        // Galactic ribbon concentrated obliquely across the sky
        float band = exp(-pow((dir.y * 0.75 + dir.x * 0.35 + 0.08), 2.0) * 5.2);

        vec3 deepIndigo = vec3(0.035, 0.065, 0.22);
        vec3 royalViolet = vec3(0.11, 0.035, 0.22);
        vec3 roseNebula = vec3(0.19, 0.05, 0.14);
        vec3 iceBlue = vec3(0.06, 0.15, 0.34);

        float lum = mix(0.28, 0.58, uLuminosity) + uAudioBass * 0.08;
        vec3 nebula = vec3(0.0);
        nebula += deepIndigo * smoothstep(0.32, 0.78, cloudA) * (0.55 + 0.7 * band);
        nebula += royalViolet * smoothstep(0.38, 0.85, cloudB) * (0.5 + 0.8 * band);
        nebula += roseNebula * pow(smoothstep(0.5, 0.92, cloudA * cloudB * 2.1), 1.6) * 0.65;
        nebula += iceBlue * smoothstep(0.55, 0.95, warp) * 0.35 * band;

        vec3 color = baseSpace + nebula * lum;
        gl_FragColor = vec4(color, 1.0);
      }
    `,
  });
  const nebulaDome = new THREE.Mesh(nebulaGeo, nebulaMat);
  group.add(nebulaDome);

  // =========================================================================
  // 2. Multi-Layer Twinkling Starfield (4,200 stars)
  // =========================================================================
  const starCount = 4200;
  const starRng = seededRandom(12345);
  const starPos = new Float32Array(starCount * 3);
  const starCol = new Float32Array(starCount * 3);
  const starSize = new Float32Array(starCount);
  const starSeed = new Float32Array(starCount);

  const starPalette = [
    new THREE.Color('#ffffff'),
    new THREE.Color('#cce6ff'),
    new THREE.Color('#ffe9c4'),
    new THREE.Color('#e2d4ff'),
    new THREE.Color('#ffd6ea'),
  ];

  for (let i = 0; i < starCount; i++) {
    const u = starRng();
    const v = starRng();
    const theta = u * 2 * Math.PI;
    const phi = Math.acos(2 * v - 1);
    const radius = 34 + starRng() * 52;

    starPos[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = radius * Math.cos(phi);
    starPos[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);

    const tint = starPalette[Math.floor(starRng() * starPalette.length)];
    const bright = 0.65 + starRng() * 0.35;
    starCol[i * 3] = tint.r * bright;
    starCol[i * 3 + 1] = tint.g * bright;
    starCol[i * 3 + 2] = tint.b * bright;

    // Power-law size distribution: many crisp pinpoints + select hero twinkling stars
    const isHero = starRng() > 0.965;
    starSize[i] = isHero ? 16 + starRng() * 14 : 3.2 + Math.pow(starRng(), 2.2) * 8.5;
    starSeed[i] = starRng() * 100.0;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSize, 1));
  starGeo.setAttribute('aSeed', new THREE.BufferAttribute(starSeed, 1));

  const starMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uLuminosity: sharedUniforms.uLuminosity,
      uPixelRatio: sharedUniforms.uPixelRatio,
    },
    vertexShader: `
      attribute float aSize;
      attribute float aSeed;
      attribute vec3 color;
      uniform float uTime;
      uniform float uLuminosity;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vTwinkle;
      varying float vHero;

      void main() {
        vColor = color;
        float speed = 0.8 + fract(aSeed * 0.37) * 2.2;
        vTwinkle = 0.52 + 0.48 * sin(uTime * speed + aSeed);
        vTwinkle *= mix(0.65, 1.15, uLuminosity);
        vHero = step(14.0, aSize);

        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPixelRatio * (48.0 / -mvPosition.z) * (0.85 + 0.2 * vTwinkle);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vTwinkle;
      varying float vHero;

      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;

        float core = exp(-d * d * 42.0);
        float halo = exp(-d * 7.5) * 0.45;
        // Crisp 4-point diffraction cross on hero stars
        float crossX = exp(-abs(uv.y) * 32.0) * exp(-abs(uv.x) * 6.5);
        float crossY = exp(-abs(uv.x) * 32.0) * exp(-abs(uv.y) * 6.5);
        float spike = (crossX + crossY) * 0.55 * vHero;

        float alpha = clamp((core + halo + spike) * vTwinkle, 0.0, 1.0);
        gl_FragColor = vec4(vColor * (1.0 + spike), alpha);
      }
    `,
  });
  const starField = new THREE.Points(starGeo, starMat);
  group.add(starField);

  // =========================================================================
  // 3. Distant Spiral Galaxies (3 subtle deep-space galaxies)
  // =========================================================================
  const galaxies = new THREE.Group();
  const galaxyConfigs = [
    { pos: [-26, 14, -46], rot: [0.85, 0.35, 0.4], scale: 6.8, core: '#ffe2b8', arm: '#7b9cff', seed: 91 },
    { pos: [28, 16, -54], rot: [1.15, -0.45, -0.3], scale: 8.2, core: '#ffd1eb', arm: '#9f7aff', seed: 92 },
    { pos: [-14, -12, -52], rot: [0.65, 0.25, 0.9], scale: 5.5, core: '#d8f0ff', arm: '#5b86e5', seed: 93 },
  ];

  const galaxyMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uLuminosity: sharedUniforms.uLuminosity,
      uPixelRatio: sharedUniforms.uPixelRatio,
    },
    vertexShader: `
      attribute float aSize;
      attribute vec3 color;
      uniform float uPixelRatio;
      varying vec3 vColor;
      void main() {
        vColor = color;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPixelRatio * (52.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uLuminosity;
      varying vec3 vColor;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float glow = exp(-d * d * 24.0);
        gl_FragColor = vec4(vColor, glow * mix(0.32, 0.68, uLuminosity));
      }
    `,
  });

  galaxyConfigs.forEach((gc) => {
    const rng = seededRandom(gc.seed);
    const pts = 720;
    const pos = new Float32Array(pts * 3);
    const col = new Float32Array(pts * 3);
    const sz = new Float32Array(pts);

    const coreC = new THREE.Color(gc.core);
    const armC = new THREE.Color(gc.arm);
    const mixC = new THREE.Color();

    for (let i = 0; i < pts; i++) {
      const rNorm = Math.pow(rng(), 1.35);
      const r = rNorm * gc.scale;
      const armIndex = i % 2;
      const spinAngle = rNorm * 5.2 + armIndex * Math.PI;
      const scatter = (rng() - 0.5) * (0.28 + rNorm * 0.55);

      pos[i * 3] = Math.cos(spinAngle) * r + (rng() - 0.5) * scatter;
      pos[i * 3 + 1] = (rng() - 0.5) * (0.28 * (1 - rNorm * 0.7));
      pos[i * 3 + 2] = Math.sin(spinAngle) * r + (rng() - 0.5) * scatter;

      mixC.lerpColors(coreC, armC, clamp01(rNorm * 1.15));
      col[i * 3] = mixC.r;
      col[i * 3 + 1] = mixC.g;
      col[i * 3 + 2] = mixC.b;

      sz[i] = 3.0 + (1 - rNorm) * 6.5;
    }

    const gGeo = new THREE.BufferGeometry();
    gGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    gGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    gGeo.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));

    const gMesh = new THREE.Points(gGeo, galaxyMat);
    gMesh.position.set(...gc.pos);
    gMesh.rotation.set(...gc.rot);
    galaxies.add(gMesh);
  });
  group.add(galaxies);

  // =========================================================================
  // 4. Volumetric-Looking Celestial God Rays behind the Bouquet
  // =========================================================================
  const rayGeo = new THREE.PlaneGeometry(16, 16);
  const rayMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uLuminosity: sharedUniforms.uLuminosity,
      uAudioBass: sharedUniforms.uAudioBass,
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uLuminosity;
      uniform float uAudioBass;
      varying vec2 vUv;

      void main() {
        vec2 p = vUv - vec2(0.5, 0.46);
        float r = length(p);
        float angle = atan(p.y, p.x);

        float raysA = pow(0.5 + 0.5 * sin(angle * 7.0 + uTime * 0.14), 3.0);
        float raysB = pow(0.5 + 0.5 * cos(angle * 11.0 - uTime * 0.1), 4.0);
        float rays = raysA * 0.6 + raysB * 0.4;

        float radial = exp(-r * 4.8) * smoothstep(0.5, 0.08, r);
        float coreHalo = exp(-r * r * 16.0) * 0.35;

        float intensity = (radial * (0.25 + 0.75 * rays) + coreHalo) * mix(0.08, 0.24, uLuminosity);
        intensity *= (1.0 + uAudioBass * 0.18);

        vec3 warmGold = vec3(1.0, 0.84, 0.62);
        vec3 cosmicViolet = vec3(0.52, 0.44, 0.98);
        vec3 tint = mix(warmGold, cosmicViolet, smoothstep(0.05, 0.45, r));

        gl_FragColor = vec4(tint * intensity, intensity);
      }
    `,
  });
  const celestialRays = new THREE.Mesh(rayGeo, rayMat);
  celestialRays.position.set(0, 0.85, -3.8);
  group.add(celestialRays);

  // =========================================================================
  // 5. Floating Cosmic Dust & Whisper-Subtle Crystalline Snow Sparkles
  // =========================================================================
  const moteCount = 360;
  const moteRng = seededRandom(54321);
  const motePos = new Float32Array(moteCount * 3);
  const moteCol = new Float32Array(moteCount * 3);
  const moteSize = new Float32Array(moteCount);
  const moteSeed = new Float32Array(moteCount);
  const moteKind = new Float32Array(moteCount); // 0 = cosmic bokeh, 1 = subtle crystalline winter glint

  for (let i = 0; i < moteCount; i++) {
    const isSnowSparkle = i >= 240; // ~120 subtle snow-like sparkles, ~240 cosmic dust motes
    motePos[i * 3] = (moteRng() - 0.5) * 20;
    motePos[i * 3 + 1] = (moteRng() - 0.42) * 14;
    motePos[i * 3 + 2] = (moteRng() - 0.5) * 16 - 1.5;

    if (isSnowSparkle) {
      moteCol[i * 3] = 0.84;
      moteCol[i * 3 + 1] = 0.93;
      moteCol[i * 3 + 2] = 1.0;
      moteSize[i] = 7.0 + moteRng() * 8.0;
      moteKind[i] = 1.0;
    } else {
      const warm = moteRng() > 0.5;
      moteCol[i * 3] = warm ? 1.0 : 0.72;
      moteCol[i * 3 + 1] = warm ? 0.88 : 0.8;
      moteCol[i * 3 + 2] = warm ? 0.78 : 1.0;
      moteSize[i] = 10.0 + moteRng() * 16.0;
      moteKind[i] = 0.0;
    }
    moteSeed[i] = moteRng() * 100.0;
  }

  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('color', new THREE.BufferAttribute(moteCol, 3));
  moteGeo.setAttribute('aSize', new THREE.BufferAttribute(moteSize, 1));
  moteGeo.setAttribute('aSeed', new THREE.BufferAttribute(moteSeed, 1));
  moteGeo.setAttribute('aKind', new THREE.BufferAttribute(moteKind, 1));

  const moteMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uLuminosity: sharedUniforms.uLuminosity,
      uPixelRatio: sharedUniforms.uPixelRatio,
    },
    vertexShader: `
      attribute float aSize;
      attribute float aSeed;
      attribute float aKind;
      attribute vec3 color;
      uniform float uTime;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vKind;
      varying float vFade;

      void main() {
        vColor = color;
        vKind = aKind;

        vec3 p = position;
        if (aKind > 0.5) {
          // Ultra-gentle falling snow/ice crystal drift wrapped vertically
          float fall = mod(p.y - uTime * (0.14 + fract(aSeed) * 0.12) + 7.0, 14.0) - 7.0;
          p.y = fall;
          p.x += sin(uTime * 0.45 + aSeed) * 0.45;
          p.z += cos(uTime * 0.38 + aSeed * 1.3) * 0.35;
        } else {
          // Slow floating cosmic dust drift
          p.x += sin(uTime * 0.18 + aSeed) * 0.55;
          p.y += cos(uTime * 0.15 + aSeed * 1.7) * 0.4;
          p.z += sin(uTime * 0.12 + aSeed * 0.6) * 0.45;
        }

        vFade = 0.45 + 0.55 * sin(uTime * (0.7 + fract(aSeed) * 1.2) + aSeed);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = aSize * uPixelRatio * (18.0 / max(1.5, -mv.z));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uLuminosity;
      varying vec3 vColor;
      varying float vKind;
      varying float vFade;

      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;

        if (vKind > 0.5) {
          // Delicate translucent crystalline winter sparkle (extremely subtle)
          float core = exp(-d * d * 36.0);
          float glintX = exp(-abs(uv.y) * 26.0) * exp(-abs(uv.x) * 8.0);
          float glintY = exp(-abs(uv.x) * 26.0) * exp(-abs(uv.y) * 8.0);
          float alpha = (core * 0.6 + (glintX + glintY) * 0.35) * vFade * mix(0.2, 0.38, uLuminosity);
          gl_FragColor = vec4(vColor, alpha);
        } else {
          // Creamy bokeh dust mote
          float soft = smoothstep(0.5, 0.08, d);
          float alpha = pow(soft, 2.2) * vFade * mix(0.16, 0.32, uLuminosity);
          gl_FragColor = vec4(vColor, alpha);
        }
      }
    `,
  });
  const cosmicMotes = new THREE.Points(moteGeo, moteMat);
  group.add(cosmicMotes);

  function clamp01(v) {
    return Math.max(0, Math.min(1, v));
  }

  function update(elapsed, dt, targetLuminosity, audio, camera) {
    sharedUniforms.uTime.value = elapsed;
    sharedUniforms.uAudioBass.value = audio ? audio.bass : 0;
    sharedUniforms.uLuminosity.value +=
      (targetLuminosity - sharedUniforms.uLuminosity.value) * Math.min(1, dt * 1.8);

    // Majestically slow cosmic drift
    starField.rotation.y += dt * 0.0055;
    starField.rotation.x = Math.sin(elapsed * 0.02) * 0.02;
    galaxies.rotation.y += dt * 0.004;

    if (camera) {
      celestialRays.lookAt(camera.position);
    }
  }

  function setPixelRatio(pr) {
    sharedUniforms.uPixelRatio.value = pr;
  }

  return {
    group,
    update,
    setPixelRatio,
  };
}
