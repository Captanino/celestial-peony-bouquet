import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

/**
 * Generates a studio-cosmic PMREM environment map so petals, silk ribbons,
 * and crystal dewdrops reflect realistic warm champagne & cool starlight accents.
 */
export function buildCosmicEnvironmentTexture(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#040510');

  const panels = [
    { color: '#ffe5c4', intensity: 3.4, pos: [4, 5, 4], scale: [4, 4, 1] },
    { color: '#8ab8ff', intensity: 2.8, pos: [-5, 3, -4], scale: [5, 4, 1] },
    { color: '#ff9ec8', intensity: 2.0, pos: [4, -1, -5], scale: [4, 3, 1] },
    { color: '#a27bff', intensity: 2.2, pos: [-4, 6, 2], scale: [4, 3, 1] },
  ];

  for (const p of panels) {
    const geo = new THREE.PlaneGeometry(1, 1);
    const col = new THREE.Color(p.color).multiplyScalar(p.intensity);
    const mat = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...p.pos);
    mesh.scale.set(...p.scale);
    mesh.lookAt(0, 0, 0);
    envScene.add(mesh);
  }

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

/**
 * Sets up the cinematic lighting rig around the peony bouquet.
 */
export function createCinematicLighting(scene) {
  const hemi = new THREE.HemisphereLight('#9ab4ff', '#160a1e', 0.42);
  scene.add(hemi);

  // Key warm champagne directional light casting crisp soft shadows across petals
  const keyLight = new THREE.DirectionalLight('#ffeed8', 1.55);
  keyLight.position.set(3.8, 6.2, 4.6);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 1.0;
  keyLight.shadow.camera.far = 18.0;
  keyLight.shadow.camera.left = -3.8;
  keyLight.shadow.camera.right = 3.8;
  keyLight.shadow.camera.top = 3.8;
  keyLight.shadow.camera.bottom = -3.8;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.022;
  scene.add(keyLight);

  // Cool celestial ice-blue rim light from behind to illuminate translucent petal rims
  const rimLight = new THREE.DirectionalLight('#9fd4ff', 1.05);
  rimLight.position.set(-4.2, 4.5, -5.2);
  scene.add(rimLight);

  // Gentle rose-lavender side fill
  const fillLight = new THREE.DirectionalLight('#ebbaff', 0.45);
  fillLight.position.set(-4.6, 1.4, 3.2);
  scene.add(fillLight);

  // Subtle upward bounce from below so lower skirt petals show rich color depth
  const underFill = new THREE.PointLight('#8b78ff', 0.3, 8.5, 1.8);
  underFill.position.set(0, -1.5, 1.8);
  scene.add(underFill);

  return {
    hemi,
    keyLight,
    rimLight,
    fillLight,
    underFill,
  };
}

/**
 * Custom GLSL shader combining radial optical Depth-of-Field edge softness,
 * subtle edge chromatic dispersion, cinematic vignette, and anti-banding film grain.
 */
const CinematicShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1920, 1080) },
    uTime: { value: 0 },
    uDofAmount: { value: 1.0 },
    uVignette: { value: 0.42 },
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
    uniform vec2 uResolution;
    uniform float uTime;
    uniform float uDofAmount;
    uniform float uVignette;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      vec2 aspectCorrected = vec2(centered.x * (uResolution.x / max(1.0, uResolution.y)), centered.y);
      float dist = length(aspectCorrected);

      // Keep the center hero bouquet razor sharp; softly blur peripheral cosmos & foreground edges
      float blurMask = smoothstep(0.26, 0.78, dist) * uDofAmount;
      vec2 texel = (1.0 / uResolution) * (1.2 + blurMask * 2.8);

      // Subtle optical chromatic dispersion at outer frame
      vec2 dir = dist > 0.0001 ? normalize(centered) : vec2(0.0);
      float ca = blurMask * 0.0011;

      vec3 colCenter;
      colCenter.r = texture2D(tDiffuse, vUv + dir * ca).r;
      colCenter.g = texture2D(tDiffuse, vUv).g;
      colCenter.b = texture2D(tDiffuse, vUv - dir * ca).b;

      // 8-tap Poisson-like soft optical DoF ring
      vec3 blurAccum = colCenter;
      if (blurMask > 0.01) {
        blurAccum += texture2D(tDiffuse, vUv + vec2(texel.x, 0.0)).rgb;
        blurAccum += texture2D(tDiffuse, vUv - vec2(texel.x, 0.0)).rgb;
        blurAccum += texture2D(tDiffuse, vUv + vec2(0.0, texel.y)).rgb;
        blurAccum += texture2D(tDiffuse, vUv - vec2(0.0, texel.y)).rgb;
        blurAccum += texture2D(tDiffuse, vUv + texel * 0.72).rgb;
        blurAccum += texture2D(tDiffuse, vUv - texel * 0.72).rgb;
        blurAccum += texture2D(tDiffuse, vUv + vec2(texel.x, -texel.y) * 0.72).rgb;
        blurAccum += texture2D(tDiffuse, vUv + vec2(-texel.x, texel.y) * 0.72).rgb;
        blurAccum /= 9.0;
      }

      vec3 col = mix(colCenter, blurAccum, blurMask * 0.72);

      // Graceful luxury vignette
      float vig = 1.0 - smoothstep(0.36, 0.92, dist) * uVignette;
      col *= vig;

      // Whisper-fine filmic dither to prevent dark cosmic gradient banding
      float grain = (rand(vUv + fract(uTime * 0.13)) - 0.5) * 0.014;
      col = max(vec3(0.0), col + grain);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

/**
 * Builds the EffectComposer HDR post-processing pipeline.
 */
export function createPostProcessing(renderer, scene, camera) {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const pixelRatio = Math.min(window.devicePixelRatio, 2);

  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(pixelRatio);
  composer.setSize(width, height);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    0.34, // strength
    0.52, // radius
    0.88 // threshold (only true HDR highlights & bright particles bloom)
  );
  composer.addPass(bloomPass);

  const cinematicPass = new ShaderPass(CinematicShader);
  cinematicPass.uniforms.uResolution.value.set(width * pixelRatio, height * pixelRatio);
  composer.addPass(cinematicPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  function update(elapsed, bloomIntensityTarget, audio) {
    cinematicPass.uniforms.uTime.value = elapsed;
    const beatBoost = audio ? audio.beatPulse * 0.06 : 0;
    const targetStrength = bloomIntensityTarget + beatBoost;
    bloomPass.strength += (targetStrength - bloomPass.strength) * 0.08;
  }

  function resize(w, h, pr) {
    composer.setPixelRatio(pr);
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
    cinematicPass.uniforms.uResolution.value.set(w * pr, h * pr);
  }

  return {
    composer,
    bloomPass,
    cinematicPass,
    update,
    resize,
  };
}
