import * as THREE from 'three';
import {
  BOUQUET_FLOWERS,
  BOUQUET_GRIP_POS,
  BOUQUET_STEM_BASE_POS,
  COLOR_KEYS,
  EXPERIENCE_TIMING,
  PALETTES,
} from '../config/bouquetConfig.js';
import {
  createLeafGeometry,
  createPetalGeometry,
  createRibbonTailGeometry,
  createSepalGeometry,
  createStamenClusterGeometry,
  createStemGeometry,
} from './peonyGeometry.js';

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function easeOutQuint(t) {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 5);
}

function easeInOutCubic(t) {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Builds a MeshPhysicalMaterial enhanced with custom GLSL vertex relaxation/breathing
 * and backlit subsurface scattering + bioluminescent awakening glow.
 */
function createPetalMaterial(palette, textures, sharedUniforms) {
  const mat = new THREE.MeshPhysicalMaterial({
    map: textures.petalAlbedo[palette.key],
    bumpMap: textures.petalBump,
    bumpScale: 0.016,
    roughnessMap: textures.petalRoughness,
    roughness: 0.52,
    metalness: 0.02,
    sheen: 0.85,
    sheenRoughness: 0.42,
    sheenColor: new THREE.Color(palette.sheen),
    clearcoat: 0.08,
    clearcoatRoughness: 0.45,
    side: THREE.DoubleSide,
  });

  const glowColor = new THREE.Color(palette.glow);
  const rimTint = new THREE.Color(palette.tip);

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedUniforms.uTime;
    shader.uniforms.uAudioEnergy = sharedUniforms.uAudioEnergy;
    shader.uniforms.uGlowColor = { value: glowColor };
    shader.uniforms.uRimTint = { value: rimTint };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float aOpen;
        attribute float aGlow;
        attribute float aPhase;
        uniform float uTime;
        uniform float uAudioEnergy;
        varying float vOpen;
        varying float vGlow;
        varying vec2 vPetalUv;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vOpen = aOpen;
        vGlow = aGlow;
        vPetalUv = uv;

        // Relax closed bud tip curl gently outward as the petal unfolds
        float tipMask = pow(uv.y, 1.85);
        transformed.z += aOpen * tipMask * 0.13;
        transformed.x *= mix(0.86, 1.05, aOpen);

        // Organic 4D breathing & music-responsive micro-flutter along petal edges
        float flutter = sin(uTime * 1.65 + aPhase + uv.x * 3.1) * 0.014;
        float audioLift = uAudioEnergy * 0.018 * sin(uTime * 4.2 + aPhase);
        transformed.z += (flutter + audioLift) * tipMask * (0.25 + 0.75 * aOpen);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uAudioEnergy;
        uniform vec3 uGlowColor;
        uniform vec3 uRimTint;
        varying float vOpen;
        varying float vGlow;
        varying vec2 vPetalUv;`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec3 pViewDir = normalize(vViewPosition);
        float pFresnel = pow(1.0 - clamp(abs(dot(normalize(normal), pViewDir)), 0.0, 1.0), 2.3);
        float marginMask = smoothstep(0.32, 1.0, vPetalUv.y);
        float heartMask = smoothstep(0.65, 0.0, vPetalUv.y);

        // Soft velvet rim & translucent backlit subsurface glow
        vec3 sssGlow = uRimTint * (0.03 + 0.09 * vOpen) * marginMask * (0.35 + 0.75 * pFresnel);
        // Inner bud awakening luminescence
        float pulse = 0.88 + 0.12 * sin(uTime * 2.4 + vPetalUv.y * 2.0) + uAudioEnergy * 0.18;
        vec3 heartLum = uGlowColor * vGlow * (0.20 * heartMask + 0.12 * pFresnel + 0.04) * pulse;

        totalEmissiveRadiance += sssGlow + heartLum;`
      );
  };

  mat.customProgramCacheKey = () => `peony-petal-${palette.key}`;
  return mat;
}

/**
 * Builds the 12-flower interactive peony bouquet with individual 3D petal unfolding,
 * sepals, compound foliage, curved stems, luxury ribbon wrap, crystal dewdrops,
 * and dynamic color-matched lighting.
 */
export function createPeonyBouquet(textures) {
  const group = new THREE.Group();
  group.name = 'PeonyBouquet';

  const sharedUniforms = {
    uTime: { value: 0 },
    uAudioEnergy: { value: 0 },
  };

  // Geometries
  const petalGeos = {
    outer: createPetalGeometry('outer'),
    mid: createPetalGeometry('mid'),
    inner: createPetalGeometry('inner'),
  };
  const sepalGeo = createSepalGeometry();
  const leafGeo = createLeafGeometry();
  const stamenGeo = createStamenClusterGeometry();

  // Materials per color & petal variant
  const petalMaterials = {};
  for (const key of COLOR_KEYS) {
    petalMaterials[key] = createPetalMaterial(
      { ...PALETTES[key], key },
      textures,
      sharedUniforms
    );
  }

  const foliageMat = new THREE.MeshPhysicalMaterial({
    map: textures.foliageAlbedo,
    bumpMap: textures.foliageBump,
    bumpScale: 0.018,
    roughness: 0.44,
    metalness: 0.02,
    clearcoat: 0.22,
    clearcoatRoughness: 0.35,
    sheen: 0.35,
    sheenColor: new THREE.Color('#4a7c4e'),
    side: THREE.DoubleSide,
  });

  const stemMat = new THREE.MeshStandardMaterial({
    color: '#1b3e20',
    roughness: 0.56,
    metalness: 0.02,
  });

  const stamenMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.45,
    emissive: new THREE.Color('#ffbe3b'),
    emissiveIntensity: 0.35,
  });

  const dewMat = new THREE.MeshPhysicalMaterial({
    color: '#eef8ff',
    roughness: 0.03,
    metalness: 0.05,
    transmission: 0.88,
    ior: 1.333,
    thickness: 0.15,
    transparent: true,
    opacity: 0.92,
  });

  // --- Define Whorl Architecture (~64 petals per peony across 6 whorls) ---
  const WHORLS = [
    { variant: 'outer', count: 9, radius: 0.12, closedPitch: -0.22, openPitch: 1.48, start: 0.04, end: 0.62, scale: [1.06, 1.06, 1.0] },
    { variant: 'outer', count: 11, radius: 0.105, closedPitch: -0.2, openPitch: 1.24, start: 0.14, end: 0.72, scale: [0.98, 1.0, 1.0] },
    { variant: 'mid', count: 12, radius: 0.09, closedPitch: -0.17, openPitch: 1.0, start: 0.24, end: 0.82, scale: [0.96, 0.98, 1.0] },
    { variant: 'mid', count: 12, radius: 0.075, closedPitch: -0.15, openPitch: 0.76, start: 0.35, end: 0.9, scale: [0.88, 0.92, 1.0] },
    { variant: 'inner', count: 11, radius: 0.055, closedPitch: -0.13, openPitch: 0.52, start: 0.46, end: 0.96, scale: [0.86, 0.88, 1.0] },
    { variant: 'inner', count: 9, radius: 0.036, closedPitch: -0.1, openPitch: 0.28, start: 0.56, end: 1.0, scale: [0.74, 0.78, 1.0] },
  ];

  // Collect per-batch petal definitions for InstancedMesh allocation
  const batchBuckets = {};
  for (const key of COLOR_KEYS) {
    batchBuckets[key] = { outer: [], mid: [], inner: [] };
  }

  const sepalRecords = [];
  const leafRecords = [];
  const dewRecords = [];
  const flowerStates = [];
  const hitProxies = [];

  const upVec = new THREE.Vector3(0, 1, 0);
  const hitGeo = new THREE.SphereGeometry(0.64, 14, 12);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const receptacleGeo = new THREE.SphereGeometry(0.14, 14, 10);
  receptacleGeo.scale(1.1, 0.65, 1.1);

  BOUQUET_FLOWERS.forEach((cfg, flowerIndex) => {
    const rng = seededRandom(cfg.seed);
    const flowerPivot = new THREE.Group();
    flowerPivot.position.set(...cfg.headPos);

    const aimVec = new THREE.Vector3(...cfg.aimDir).normalize();
    const baseQuat = new THREE.Quaternion().setFromUnitVectors(upVec, aimVec);
    flowerPivot.quaternion.copy(baseQuat);
    flowerPivot.scale.setScalar(cfg.scale);
    group.add(flowerPivot);

    // Receptacle cup
    const receptacle = new THREE.Mesh(receptacleGeo, stemMat);
    receptacle.position.y = -0.05;
    receptacle.castShadow = true;
    receptacle.receiveShadow = true;
    flowerPivot.add(receptacle);

    // Curved botanical stem from bouquet base through grip up to flower head
    const { geometry: stemGeo, curve: stemCurve } = createStemGeometry(
      BOUQUET_STEM_BASE_POS,
      BOUQUET_GRIP_POS,
      cfg.headPos,
      cfg.aimDir
    );
    const stemMesh = new THREE.Mesh(stemGeo, stemMat);
    stemMesh.castShadow = true;
    stemMesh.receiveShadow = true;
    group.add(stemMesh);

    // Stamen heart inside the peony (hidden until inner petals part)
    const stamenMesh = new THREE.Mesh(stamenGeo, stamenMat.clone());
    stamenMesh.scale.setScalar(0.01);
    stamenMesh.visible = false;
    flowerPivot.add(stamenMesh);

    // Soft inner heart point light (subtle for hero flowers) / core orb
    const heartCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 12, 10),
      new THREE.MeshBasicMaterial({
        color: PALETTES[cfg.colorKey].glow,
        transparent: true,
        opacity: 0.0,
      })
    );
    heartCore.position.y = 0.14;
    flowerPivot.add(heartCore);

    // Invisible raycast sphere for effortless hover/click interaction
    const hitProxy = new THREE.Mesh(hitGeo, hitMat);
    hitProxy.position.y = 0.2;
    hitProxy.userData.flowerIndex = flowerIndex;
    flowerPivot.add(hitProxy);
    hitProxies.push(hitProxy);

    // Build 6 calyx sepals wrapping the base of the bud
    for (let s = 0; s < 6; s++) {
      const az = (s / 6) * Math.PI * 2 + (rng() - 0.5) * 0.15;
      sepalRecords.push({
        flowerIndex,
        azimuth: az,
        radius: 0.115,
        yOffset: -0.02,
        closedPitch: -0.14,
        openPitch: 2.05 + (rng() - 0.5) * 0.2,
        scale: [0.95 + rng() * 0.16, 0.96 + rng() * 0.16, 1.0],
        stagger: s * 0.02,
      });
    }

    // Build ~64 petals across 6 phyllotaxis whorls
    let angleCursor = rng() * Math.PI * 2;
    WHORLS.forEach((whorl, wIdx) => {
      for (let i = 0; i < whorl.count; i++) {
        angleCursor += GOLDEN_ANGLE + (rng() - 0.5) * 0.12;
        const frac = i / whorl.count;
        const startOffset = frac * 0.12 + (rng() - 0.5) * 0.04;
        const pStart = clamp01(whorl.start + startOffset);
        const pEnd = clamp01(whorl.end + startOffset * 0.6);

        const rec = {
          flowerIndex,
          azimuth: angleCursor,
          radius: whorl.radius + (rng() - 0.5) * 0.008,
          yOffset: wIdx * 0.011,
          closedPitch: whorl.closedPitch + (rng() - 0.5) * 0.05,
          openPitch: whorl.openPitch + (rng() - 0.5) * 0.14,
          roll: (rng() - 0.5) * 0.14,
          start: pStart,
          end: Math.max(pStart + 0.25, pEnd),
          scale: [
            whorl.scale[0] * (0.93 + rng() * 0.14),
            whorl.scale[1] * (0.94 + rng() * 0.14),
            whorl.scale[2],
          ],
          phase: rng() * Math.PI * 2,
          whorlIdx: wIdx,
        };

        batchBuckets[cfg.colorKey][whorl.variant].push(rec);

        // Attach 3 tiny crystal dewdrops to select outer/mid petals per flower
        if ((wIdx === 1 || wIdx === 2) && i % 4 === 0 && dewRecords.length < 40) {
          dewRecords.push({
            flowerIndex,
            petalRec: rec,
            uOffset: (rng() - 0.5) * 0.14,
            vHeight: 0.36 + rng() * 0.18,
            dropScale: 0.016 + rng() * 0.011,
          });
        }
      }
    });

    // Attach 3 lush compound foliage leaflets along the upper stem below the flower
    for (let l = 0; l < 3; l++) {
      const tStem = 0.72 + l * 0.065;
      const pt = stemCurve.getPoint(tStem);
      const az = l * ((Math.PI * 2) / 3) + rng() * 0.5;
      leafRecords.push({
        position: pt.clone(),
        azimuth: az,
        pitch: 0.88 + rng() * 0.32,
        roll: (rng() - 0.5) * 0.25,
        scale: 0.85 + rng() * 0.25,
        phase: rng() * Math.PI * 2,
      });
    }

    flowerStates.push({
      cfg,
      index: flowerIndex,
      pivot: flowerPivot,
      baseQuat,
      stamenMesh,
      heartCore,
      bloom: 0,
      glow: 0,
      hoverGlow: 0,
      clickPulse: 0,
      worldPos: new THREE.Vector3(...cfg.headPos),
    });
  });

  // Add extra lush outer skirt leaves framing the bouquet silhouette
  const skirtRng = seededRandom(8899);
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2 + 0.18;
    const radius = 1.15 + skirtRng() * 0.45;
    leafRecords.push({
      position: new THREE.Vector3(
        Math.cos(angle) * radius * 0.48,
        -0.42 + skirtRng() * 0.35,
        Math.sin(angle) * radius * 0.48
      ),
      azimuth: angle + Math.PI * 0.5,
      pitch: 1.05 + skirtRng() * 0.3,
      roll: (skirtRng() - 0.5) * 0.2,
      scale: 1.12 + skirtRng() * 0.24,
      phase: skirtRng() * Math.PI * 2,
    });
  }

  // --- Create InstancedMeshes for all Petals ---
  const petalBatches = [];
  for (const colorKey of COLOR_KEYS) {
    for (const variant of ['outer', 'mid', 'inner']) {
      const records = batchBuckets[colorKey][variant];
      if (!records.length) continue;

      const geo = petalGeos[variant].clone();
      const count = records.length;
      const openArr = new Float32Array(count);
      const glowArr = new Float32Array(count);
      const phaseArr = new Float32Array(count);

      for (let i = 0; i < count; i++) {
        phaseArr[i] = records[i].phase;
      }

      const openAttr = new THREE.InstancedBufferAttribute(openArr, 1);
      openAttr.setUsage(THREE.DynamicDrawUsage);
      const glowAttr = new THREE.InstancedBufferAttribute(glowArr, 1);
      glowAttr.setUsage(THREE.DynamicDrawUsage);
      const phaseAttr = new THREE.InstancedBufferAttribute(phaseArr, 1);

      geo.setAttribute('aOpen', openAttr);
      geo.setAttribute('aGlow', glowAttr);
      geo.setAttribute('aPhase', phaseAttr);

      const inst = new THREE.InstancedMesh(geo, petalMaterials[colorKey], count);
      inst.castShadow = true;
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      group.add(inst);

      petalBatches.push({
        colorKey,
        variant,
        mesh: inst,
        records,
        openAttr,
        glowAttr,
      });
    }
  }

  // --- Instanced Sepals ---
  const sepalMesh = new THREE.InstancedMesh(sepalGeo, foliageMat, sepalRecords.length);
  sepalMesh.castShadow = true;
  sepalMesh.receiveShadow = true;
  sepalMesh.frustumCulled = false;
  group.add(sepalMesh);

  // --- Instanced Foliage Leaves ---
  const leafMesh = new THREE.InstancedMesh(leafGeo, foliageMat, leafRecords.length);
  leafMesh.castShadow = true;
  leafMesh.receiveShadow = true;
  leafMesh.frustumCulled = false;
  group.add(leafMesh);

  // --- Instanced Dewdrops ---
  const dewGeo = new THREE.SphereGeometry(1, 10, 8);
  const dewMesh = new THREE.InstancedMesh(dewGeo, dewMat, dewRecords.length);
  dewMesh.frustumCulled = false;
  group.add(dewMesh);

  // --- Luxury Florist Velvet Cuff & Silk Ribbon Tails ---
  const wrapGroup = new THREE.Group();
  const cuffGeo = new THREE.CylinderGeometry(0.175, 0.145, 0.42, 24, 1, true);
  const cuffMat = new THREE.MeshPhysicalMaterial({
    color: '#120c1c',
    roughness: 0.65,
    metalness: 0.08,
    sheen: 0.9,
    sheenColor: new THREE.Color('#4a3060'),
    side: THREE.DoubleSide,
  });
  const cuff = new THREE.Mesh(cuffGeo, cuffMat);
  cuff.position.set(0, -1.68, 0);
  cuff.castShadow = true;
  cuff.receiveShadow = true;
  wrapGroup.add(cuff);

  // Champagne-gold satin band & flowing ribbon tails
  const satinMat = new THREE.MeshPhysicalMaterial({
    color: '#d8b272',
    roughness: 0.28,
    metalness: 0.35,
    sheen: 0.85,
    sheenColor: new THREE.Color('#fff0cc'),
    side: THREE.DoubleSide,
  });
  const goldRing = new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.022, 12, 32), satinMat);
  goldRing.rotation.x = Math.PI / 2;
  goldRing.position.set(0, -1.66, 0);
  wrapGroup.add(goldRing);

  const tailLeft = new THREE.Mesh(
    createRibbonTailGeometry(
      [
        new THREE.Vector3(-0.08, -1.67, 0.14),
        new THREE.Vector3(-0.28, -2.02, 0.28),
        new THREE.Vector3(-0.46, -2.42, 0.12),
        new THREE.Vector3(-0.62, -2.85, 0.24),
      ],
      0.13
    ),
    satinMat
  );
  const tailRight = new THREE.Mesh(
    createRibbonTailGeometry(
      [
        new THREE.Vector3(0.08, -1.67, 0.14),
        new THREE.Vector3(0.26, -2.05, 0.24),
        new THREE.Vector3(0.44, -2.48, 0.34),
        new THREE.Vector3(0.55, -2.9, 0.18),
      ],
      0.13
    ),
    satinMat
  );
  wrapGroup.add(tailLeft, tailRight);
  group.add(wrapGroup);

  // --- 4 Color-Matched Dynamic Point Lights nestled inside the bouquet ---
  const colorLights = {};
  const colorCenters = {
    pink: new THREE.Vector3(0.05, 1.05, 0.32),
    yellow: new THREE.Vector3(-0.45, 0.95, 0.12),
    red: new THREE.Vector3(0.45, 0.95, 0.12),
    blue: new THREE.Vector3(0.0, 0.72, 0.28),
  };

  for (const key of COLOR_KEYS) {
    const light = new THREE.PointLight(PALETTES[key].lightColor, 0, 5.8, 1.7);
    light.position.copy(colorCenters[key]);
    group.add(light);
    colorLights[key] = light;
  }

  // Reusable math scratch objects (zero per-frame GC allocations)
  const dummyObj = new THREE.Object3D();
  const mFlower = new THREE.Matrix4();
  const mLocal = new THREE.Matrix4();
  const mWorld = new THREE.Matrix4();
  const qAz = new THREE.Quaternion();
  const qPitch = new THREE.Quaternion();
  const qRoll = new THREE.Quaternion();
  const qComb = new THREE.Quaternion();
  const vPos = new THREE.Vector3();
  const vScale = new THREE.Vector3();
  const axisX = new THREE.Vector3(1, 0, 0);
  const axisY = new THREE.Vector3(0, 1, 0);
  const axisZ = new THREE.Vector3(0, 0, 1);

  // Static placement for leaves initially (animated gently with sway every frame)
  function updateLeaves(elapsed, energy) {
    for (let i = 0; i < leafRecords.length; i++) {
      const r = leafRecords[i];
      const sway = Math.sin(elapsed * 0.95 + r.phase) * (0.025 + energy * 0.02);
      qAz.setFromAxisAngle(axisY, r.azimuth);
      qPitch.setFromAxisAngle(axisX, r.pitch + sway);
      qRoll.setFromAxisAngle(axisZ, r.roll);
      qComb.copy(qAz).multiply(qPitch).multiply(qRoll);

      dummyObj.position.copy(r.position);
      dummyObj.quaternion.copy(qComb);
      dummyObj.scale.setScalar(r.scale);
      dummyObj.updateMatrix();
      leafMesh.setMatrixAt(i, dummyObj.matrix);
    }
    leafMesh.instanceMatrix.needsUpdate = true;
  }

  /**
   * Updates all 12 peonies, petals, sepals, stamens, dewdrops, and color lights.
   *
   * @param {number} elapsed - Total render elapsed time (seconds)
   * @param {number} dt - Clamped frame delta (seconds)
   * @param {object} expState - { started: boolean, sequenceTime: number, hoveredIndex: number }
   * @param {object} audio - { bass, mid, treble, energy, beatPulse }
   */
  function update(elapsed, dt, expState, audio) {
    const seqT = expState.sequenceTime || 0;
    const energy = audio ? audio.energy : 0;
    const beatPulse = audio ? audio.beatPulse : 0;

    sharedUniforms.uTime.value = elapsed;
    sharedUniforms.uAudioEnergy.value = energy + beatPulse * 0.35;

    // Gentle living bouquet breathing sway
    group.rotation.y = Math.sin(elapsed * 0.22) * 0.035;
    group.rotation.z = Math.cos(elapsed * 0.17) * 0.015;
    group.position.y = Math.sin(elapsed * 0.45) * 0.03;

    const colorBloomSums = { pink: 0, yellow: 0, red: 0, blue: 0 };
    const colorCounts = { pink: 0, yellow: 0, red: 0, blue: 0 };

    // 1. Update each flower's bloom progress & glow state
    for (let f = 0; f < flowerStates.length; f++) {
      const st = flowerStates[f];
      const cfg = st.cfg;

      if (expState.started) {
        const awaken = smoothstep(0.0, EXPERIENCE_TIMING.budAwakenDuration, seqT);
        const rawBloom = clamp01((seqT - cfg.bloomStart) / cfg.bloomDuration);
        st.bloom = easeInOutCubic(rawBloom);

        // Glow swells during bud awakening, peaks mid-bloom, settles into serene radiance
        const midSwell = Math.sin(st.bloom * Math.PI) * 0.36;
        const steadyAura = st.bloom * 0.2;
        st.glow = awaken * 0.28 + midSwell + steadyAura;
      } else {
        // Pre-start mysterious closed buds with subtle breathing aura
        st.bloom = 0;
        st.glow = 0.08 + 0.04 * Math.sin(elapsed * 1.4 + f);
      }

      // Hover & click interactivity smoothing
      const isHovered = expState.hoveredIndex === f;
      st.hoverGlow += ((isHovered ? 0.65 : 0) - st.hoverGlow) * Math.min(1, dt * 8);
      st.clickPulse = Math.max(0, st.clickPulse - dt * 1.35);

      const totalGlow = st.glow + st.hoverGlow + st.clickPulse * 0.85 + beatPulse * 0.14;

      // Subtle individual flower micro-nod
      const nod = Math.sin(elapsed * 0.85 + cfg.seed) * 0.018;
      qRoll.setFromAxisAngle(axisX, nod);
      st.pivot.quaternion.copy(st.baseQuat).multiply(qRoll);
      st.pivot.updateMatrixWorld(true);

      // Reveal golden stamens as inner petals open
      const stamenFactor = smoothstep(0.45, 0.92, st.bloom);
      if (stamenFactor > 0.01) {
        st.stamenMesh.visible = true;
        st.stamenMesh.scale.setScalar(0.15 + stamenFactor * 0.95);
        st.stamenMesh.material.emissiveIntensity =
          0.25 + stamenFactor * 0.55 + beatPulse * 0.25 + st.clickPulse * 0.6;
      } else {
        st.stamenMesh.visible = false;
      }

      st.heartCore.material.opacity = clamp01(totalGlow * 0.16);
      st.heartCore.scale.setScalar(0.75 + st.bloom * 0.4 + beatPulse * 0.15);

      // Cache world position of flower head for particle emitters
      st.pivot.getWorldPosition(st.worldPos);

      colorBloomSums[cfg.colorKey] += st.bloom + totalGlow * 0.25;
      colorCounts[cfg.colorKey] += 1;
    }

    // 2. Update all instanced petal matrices & per-instance shader attributes
    for (let b = 0; b < petalBatches.length; b++) {
      const batch = petalBatches[b];
      const { mesh, records, openAttr, glowAttr } = batch;
      const openArr = openAttr.array;
      const glowArr = glowAttr.array;

      for (let i = 0; i < records.length; i++) {
        const r = records[i];
        const st = flowerStates[r.flowerIndex];
        const localOpen = easeOutQuint(
          clamp01((st.bloom - r.start) / Math.max(0.01, r.end - r.start))
        );

        const breath =
          Math.sin(elapsed * 1.35 + r.phase) * 0.018 * (0.2 + localOpen * 0.8) +
          beatPulse * 0.025 * localOpen;
        const pitch = THREE.MathUtils.lerp(r.closedPitch, r.openPitch, localOpen) + breath;

        // Radius gently expands slightly outward as flower opens to avoid petal clipping
        const rad = r.radius * (1 + localOpen * 0.32);
        const yOff = r.yOffset * (1 - localOpen * 0.25);

        qAz.setFromAxisAngle(axisY, r.azimuth);
        qPitch.setFromAxisAngle(axisX, pitch);
        qRoll.setFromAxisAngle(axisZ, r.roll);
        qComb.copy(qAz).multiply(qPitch).multiply(qRoll);

        vPos.set(Math.sin(r.azimuth) * rad, yOff, Math.cos(r.azimuth) * rad);
        vScale.set(r.scale[0], r.scale[1], r.scale[2]);

        mLocal.compose(vPos, qComb, vScale);
        mFlower.copy(st.pivot.matrixWorld);
        mWorld.multiplyMatrices(mFlower, mLocal);
        mesh.setMatrixAt(i, mWorld);

        openArr[i] = localOpen;
        glowArr[i] = st.glow + st.hoverGlow + st.clickPulse;
      }

      mesh.instanceMatrix.needsUpdate = true;
      openAttr.needsUpdate = true;
      glowAttr.needsUpdate = true;
    }

    // 3. Update calyx sepals (peel cleanly downward as flower starts opening)
    for (let i = 0; i < sepalRecords.length; i++) {
      const r = sepalRecords[i];
      const st = flowerStates[r.flowerIndex];
      const sepalOpen = easeOutQuint(clamp01((st.bloom - r.stagger) / 0.34));
      const pitch = THREE.MathUtils.lerp(r.closedPitch, r.openPitch, sepalOpen);
      const rad = r.radius * (1 + sepalOpen * 0.25);

      qAz.setFromAxisAngle(axisY, r.azimuth);
      qPitch.setFromAxisAngle(axisX, pitch);
      qComb.copy(qAz).multiply(qPitch);
      vPos.set(Math.sin(r.azimuth) * rad, r.yOffset, Math.cos(r.azimuth) * rad);
      vScale.set(r.scale[0], r.scale[1], r.scale[2]);

      mLocal.compose(vPos, qComb, vScale);
      mWorld.multiplyMatrices(st.pivot.matrixWorld, mLocal);
      sepalMesh.setMatrixAt(i, mWorld);
    }
    sepalMesh.instanceMatrix.needsUpdate = true;

    // 4. Update crystal dewdrops riding on select petals
    for (let i = 0; i < dewRecords.length; i++) {
      const d = dewRecords[i];
      const r = d.petalRec;
      const st = flowerStates[d.flowerIndex];
      const localOpen = easeOutQuint(
        clamp01((st.bloom - r.start) / Math.max(0.01, r.end - r.start))
      );
      const pitch = THREE.MathUtils.lerp(r.closedPitch, r.openPitch, localOpen);
      const rad = r.radius * (1 + localOpen * 0.32);

      qAz.setFromAxisAngle(axisY, r.azimuth);
      qPitch.setFromAxisAngle(axisX, pitch);
      qRoll.setFromAxisAngle(axisZ, r.roll);
      qComb.copy(qAz).multiply(qPitch).multiply(qRoll);

      // Position dewdrop softly on the inner/upper surface of the petal
      vPos.set(d.uOffset, d.vHeight * 0.55, 0.045);
      vPos.applyQuaternion(qComb);
      vPos.x += Math.sin(r.azimuth) * rad;
      vPos.y += r.yOffset * (1 - localOpen * 0.25);
      vPos.z += Math.cos(r.azimuth) * rad;

      vScale.setScalar(d.dropScale);
      mLocal.compose(vPos, qComb, vScale);
      mWorld.multiplyMatrices(st.pivot.matrixWorld, mLocal);
      dewMesh.setMatrixAt(i, mWorld);
    }
    dewMesh.instanceMatrix.needsUpdate = true;

    // 5. Update foliage leaves
    updateLeaves(elapsed, energy);

    // 6. Modulate the 4 color-matched bouquet point lights
    for (const key of COLOR_KEYS) {
      const avg = colorBloomSums[key] / (colorCounts[key] || 1);
      const targetIntensity =
        (expState.started ? 0.22 : 0.08) + avg * 0.92 + beatPulse * 0.28;
      colorLights[key].intensity +=
        (targetIntensity - colorLights[key].intensity) * Math.min(1, dt * 5);
    }
  }

  function triggerClickPulse(flowerIndex) {
    if (flowerStates[flowerIndex]) {
      flowerStates[flowerIndex].clickPulse = 1.0;
    }
  }

  function getOverallBloomProgress() {
    let sum = 0;
    for (let i = 0; i < flowerStates.length; i++) {
      sum += flowerStates[i].bloom;
    }
    return sum / flowerStates.length;
  }

  return {
    group,
    flowerStates,
    hitProxies,
    update,
    triggerClickPulse,
    getOverallBloomProgress,
  };
}
