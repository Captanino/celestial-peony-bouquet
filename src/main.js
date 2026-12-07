import './styles/main.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { AudioController } from './audio/audioController.js';
import { EXPERIENCE_TIMING } from './config/bouquetConfig.js';
import { createMagicParticles } from './scene/magicParticles.js';
import { createPeonyBouquet } from './scene/peonyBouquet.js';
import {
  buildCosmicEnvironmentTexture,
  createCinematicLighting,
  createPostProcessing,
} from './scene/postProcessing.js';
import { createSpaceEnvironment } from './scene/spaceEnvironment.js';
import { createBouquetTextures } from './textures/petalTextures.js';

const FINAL_QUOTE =
  'Some flowers bloom only once, but you make every moment beautiful.';

// --- DOM References ---
const canvas = document.getElementById('scene-canvas');
const openingOverlay = document.getElementById('opening-overlay');
const openBouquetBtn = document.getElementById('open-bouquet-btn');
const finalMessageEl = document.getElementById('final-message');
const finalMessageTextEl = document.getElementById('final-message-text');
const floatingControls = document.getElementById('floating-controls');
const musicToggleBtn = document.getElementById('music-toggle-btn');
const musicToggleLabel = document.getElementById('music-toggle-label');
const replayBtn = document.getElementById('replay-btn');
const audioFallbackBar = document.getElementById('audio-fallback-bar');
const audioFallbackHint = document.getElementById('audio-fallback-hint');
const audioFileInput = document.getElementById('audio-file-input');
const dismissFallbackBtn = document.getElementById('dismiss-fallback-btn');

// Prepare word-by-word spans for graceful final text reveal
const quoteWords = FINAL_QUOTE.split(' ');
finalMessageTextEl.innerHTML = quoteWords
  .map((word) => `<span class="word">${word}</span>`)
  .join(' ');
const wordSpans = Array.from(finalMessageTextEl.querySelectorAll('.word'));

// --- Three.js Core Setup ---
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
  alpha: false,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.96;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#02030a');
scene.environment = buildCosmicEnvironmentTexture(renderer);
scene.environmentIntensity = 0.52;

function getPortraitScale(aspect) {
  return aspect < 0.85 ? Math.min(1.58, 0.92 / Math.max(0.45, aspect)) : 1.0;
}

let portraitScale = getPortraitScale(window.innerWidth / window.innerHeight);

const camera = new THREE.PerspectiveCamera(
  40,
  window.innerWidth / window.innerHeight,
  0.1,
  180
);
camera.position.set(0.35, 1.55, 8.9 * portraitScale);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.045;
controls.enablePan = false;
controls.minDistance = 3.2;
controls.maxDistance = 12.8 * portraitScale;
controls.minPolarAngle = 0.35;
controls.maxPolarAngle = Math.PI * 0.68;
controls.target.set(0, 0.55, 0);
controls.update();

// --- Build Scene Layers ---
createCinematicLighting(scene);
const spaceEnv = createSpaceEnvironment();
scene.add(spaceEnv.group);

const bouquetTextures = createBouquetTextures();
const bouquet = createPeonyBouquet(bouquetTextures);
scene.add(bouquet.group);

const magicParticles = createMagicParticles(bouquet);
scene.add(magicParticles.group);

const postProcessing = createPostProcessing(renderer, scene, camera);

// --- Audio Controller ---
const audioController = new AudioController({
  onStatusChange: ({ isPlaying }) => {
    musicToggleBtn.classList.toggle('is-playing', isPlaying);
    musicToggleLabel.textContent = isPlaying ? 'Pause' : 'Play';
  },
  onNeedFallback: (message) => {
    audioFallbackHint.textContent = message;
    audioFallbackBar.classList.remove('hidden');
  },
});

// --- Experience State & Camera Choreography ---
const expState = {
  started: false,
  sequenceTime: 0,
  messageShown: false,
  hoveredIndex: -1,
  userInteracting: false,
  userTookControl: false,
};

controls.addEventListener('start', () => {
  expState.userInteracting = true;
  expState.userTookControl = true;
});
controls.addEventListener('end', () => {
  expState.userInteracting = false;
});

// Smooth camera waypoints across the ~24s opening choreography
const camWaypoints = [
  { t: 0.0, pos: new THREE.Vector3(0.35, 1.55, 8.9), target: new THREE.Vector3(0, 0.55, 0) },
  { t: 3.4, pos: new THREE.Vector3(0.05, 1.72, 5.75), target: new THREE.Vector3(0, 0.72, 0.05) },
  { t: 9.5, pos: new THREE.Vector3(1.55, 2.22, 5.85), target: new THREE.Vector3(0, 0.74, 0.0) },
  { t: 16.5, pos: new THREE.Vector3(-1.35, 2.05, 6.05), target: new THREE.Vector3(0, 0.7, 0.0) },
  { t: 23.8, pos: new THREE.Vector3(0.0, 1.88, 6.75), target: new THREE.Vector3(0, 0.62, 0.0) },
];

const desiredCamPos = new THREE.Vector3();
const desiredCamTarget = new THREE.Vector3();
const pointerNdc = new THREE.Vector2(99, 99);
const smoothPointer = new THREE.Vector2(0, 0);
const raycaster = new THREE.Raycaster();

function sampleCameraDirector(seqT, elapsed) {
  if (!expState.started) {
    // Serene pre-opening orbit around the mysterious closed buds
    const angle = elapsed * 0.1;
    desiredCamPos.set(
      Math.sin(angle) * 1.15,
      1.5 + Math.sin(elapsed * 0.25) * 0.14,
      (8.75 + Math.cos(angle) * 0.45) * portraitScale
    );
    desiredCamTarget.set(0, 0.55, 0);
    return;
  }

  // Interpolate smoothly along choreographed camera curve
  let seg = 0;
  while (seg < camWaypoints.length - 2 && seqT > camWaypoints[seg + 1].t) {
    seg++;
  }
  const a = camWaypoints[seg];
  const b = camWaypoints[Math.min(seg + 1, camWaypoints.length - 1)];
  const span = Math.max(0.001, b.t - a.t);
  const raw = Math.max(0, Math.min(1, (seqT - a.t) / span));
  const smooth = raw * raw * (3 - 2 * raw);

  desiredCamPos.lerpVectors(a.pos, b.pos, smooth);
  desiredCamTarget.lerpVectors(a.target, b.target, smooth);
  desiredCamPos.z *= portraitScale;

  // Subtle living camera float after choreography settles
  if (seqT > 23.8) {
    const settle = Math.min(1, (seqT - 23.8) / 3.0);
    desiredCamPos.x += Math.sin(elapsed * 0.16) * 0.45 * settle;
    desiredCamPos.y += Math.cos(elapsed * 0.21) * 0.12 * settle;
  }

  // Subtle responsive pointer parallax
  desiredCamPos.x += smoothPointer.x * 0.42;
  desiredCamPos.y += smoothPointer.y * 0.26;
}

// --- Final Message Reveal ---
function revealFinalMessage() {
  if (expState.messageShown) return;
  expState.messageShown = true;
  finalMessageEl.classList.add('is-visible');
  wordSpans.forEach((span, idx) => {
    setTimeout(() => {
      span.classList.add('is-in');
    }, idx * 145);
  });
}

function hideFinalMessage() {
  expState.messageShown = false;
  finalMessageEl.classList.remove('is-visible');
  wordSpans.forEach((span) => span.classList.remove('is-in'));
}

// --- UI Event Listeners ---
openBouquetBtn.addEventListener('click', async () => {
  if (expState.started) return;
  expState.started = true;
  expState.sequenceTime = 0;
  expState.userTookControl = false;

  openingOverlay.classList.add('is-hidden');
  floatingControls.classList.remove('hidden');

  await audioController.start();
});

musicToggleBtn.addEventListener('click', () => {
  audioController.togglePlayPause();
});

replayBtn.addEventListener('click', () => {
  expState.started = true;
  expState.sequenceTime = 0;
  expState.userTookControl = false;
  flowerClickCount = 0;
  magicParticles.resetLoveSkyReveal();
  hideFinalMessage();
  audioController.restart();
});

audioFileInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const ok = await audioController.loadUserFile(file);
  if (ok) {
    audioFallbackBar.classList.add('hidden');
  }
});

dismissFallbackBtn.addEventListener('click', () => {
  audioFallbackBar.classList.add('hidden');
});

// --- Pointer Hover & Click Interactivity on Peonies ---
let pointerDownPos = { x: 0, y: 0 };
let flowerClickCount = 0;
let lastFlowerClickTime = -10;
const CLICK_RESET_WINDOW = 4.5;
const CLICK_TRIGGER_COUNT = 7;

window.addEventListener('pointermove', (e) => {
  pointerNdc.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointerNdc.y = -(e.clientY / window.innerHeight) * 2 + 1;
});

canvas.addEventListener('pointerdown', (e) => {
  pointerDownPos = { x: e.clientX, y: e.clientY };
});

canvas.addEventListener('pointerup', (e) => {
  const dragDist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
  if (dragDist > 8) return; // Ignore orbit drags

  pointerNdc.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointerNdc.y = -(e.clientY / window.innerHeight) * 2 + 1;

  raycaster.setFromCamera(pointerNdc, camera);
  const hits = raycaster.intersectObjects(bouquet.hitProxies, false);
  if (hits.length > 0) {
    const idx = hits[0].object.userData.flowerIndex;
    const now = clock.elapsedTime;
    if (now - lastFlowerClickTime > CLICK_RESET_WINDOW) {
      flowerClickCount = 0;
    }
    flowerClickCount += 1;
    lastFlowerClickTime = now;

    bouquet.triggerClickPulse(idx);
    magicParticles.triggerBurst(idx, 95);
    magicParticles.setClickCharge(Math.min(1, flowerClickCount / CLICK_TRIGGER_COUNT));

    if (flowerClickCount >= CLICK_TRIGGER_COUNT) {
      flowerClickCount = 0;
      magicParticles.setClickCharge(0);
      bouquet.flowerStates.forEach((_, i) => bouquet.triggerClickPulse(i));
      magicParticles.triggerLoveSkyReveal(idx);
    }
  }
});

// --- Responsive Resize ---
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const pr = Math.min(window.devicePixelRatio, 2);

  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  portraitScale = getPortraitScale(camera.aspect);
  controls.maxDistance = 12.8 * portraitScale;

  renderer.setPixelRatio(pr);
  renderer.setSize(w, h);
  postProcessing.resize(w, h, pr);
  spaceEnv.setPixelRatio(pr);
  magicParticles.setPixelRatio(pr);
});

// --- Main 60 FPS Animation Loop ---
const clock = new THREE.Clock();
let hoverBurstCooldown = 0;

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  if (expState.started) {
    expState.sequenceTime += dt;
    if (
      !expState.messageShown &&
      expState.sequenceTime >= EXPERIENCE_TIMING.messageRevealTime
    ) {
      revealFinalMessage();
    }
  }

  // Update Audio
  const audio = audioController.update(dt);

  // Smooth pointer parallax
  if (Math.abs(pointerNdc.x) <= 1 && Math.abs(pointerNdc.y) <= 1) {
    smoothPointer.x += (pointerNdc.x - smoothPointer.x) * Math.min(1, dt * 3.5);
    smoothPointer.y += (pointerNdc.y - smoothPointer.y) * Math.min(1, dt * 3.5);
  }

  // Raycast hover detection on the 12 peonies
  hoverBurstCooldown = Math.max(0, hoverBurstCooldown - dt);
  if (Math.abs(pointerNdc.x) <= 1 && Math.abs(pointerNdc.y) <= 1) {
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(bouquet.hitProxies, false);
    const nextHover = hits.length > 0 ? hits[0].object.userData.flowerIndex : -1;
    if (nextHover !== expState.hoveredIndex && nextHover >= 0 && hoverBurstCooldown <= 0) {
      magicParticles.triggerBurst(nextHover, 28);
      hoverBurstCooldown = 0.25;
    }
    expState.hoveredIndex = nextHover;
    canvas.style.cursor = nextHover >= 0 ? 'pointer' : expState.userInteracting ? 'grabbing' : 'grab';
  }

  // Update Camera Director (yields smoothly when user drags OrbitControls)
  if (!expState.userTookControl) {
    sampleCameraDirector(expState.sequenceTime, elapsed);
    camera.position.lerp(desiredCamPos, Math.min(1, dt * 2.1));
    controls.target.lerp(desiredCamTarget, Math.min(1, dt * 2.5));
  }
  controls.update();

  // Compute overall bloom luminosity for cosmic environment & HDR bloom
  const bloomRatio = bouquet.getOverallBloomProgress();
  const targetCosmosLum = expState.started ? 0.38 + bloomRatio * 0.55 : 0.24;
  const targetHdrBloom = expState.started ? 0.28 + bloomRatio * 0.1 : 0.24;

  // Decay rapid-click orbit charge if user pauses clicking
  if (flowerClickCount > 0 && elapsed - lastFlowerClickTime > CLICK_RESET_WINDOW) {
    flowerClickCount = 0;
    magicParticles.setClickCharge(0);
  }

  // Update 3D subsystems
  bouquet.update(elapsed, dt, expState, audio);
  spaceEnv.update(elapsed, dt, targetCosmosLum, audio, camera);
  magicParticles.update(elapsed, dt, expState, audio, camera);
  postProcessing.update(elapsed, targetHdrBloom, audio);

  postProcessing.composer.render();
}

animate();
