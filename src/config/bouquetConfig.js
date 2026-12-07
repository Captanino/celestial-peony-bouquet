/**
 * Bouquet artistic palettes, 12-flower sculptural layout, and choreographed timing.
 */

export const PALETTES = {
  pink: {
    name: 'Soft Romantic Pink',
    base: '#b0325e',
    mid: '#f48bb1',
    tip: '#ffe6f0',
    sheen: '#ffd1e6',
    glow: '#ff98c4',
    particlePrimary: '#ffb3d9',
    particleSecondary: '#fff0f7',
    lightColor: '#ff8fbe',
  },
  yellow: {
    name: 'Golden Yellow',
    base: '#c46d08',
    mid: '#f7c336',
    tip: '#fff5bd',
    sheen: '#ffe68a',
    glow: '#ffd24c',
    particlePrimary: '#ffdf66',
    particleSecondary: '#fff8d1',
    lightColor: '#ffca3a',
  },
  red: {
    name: 'Deep Red',
    base: '#3b0310',
    mid: '#a60c2d',
    tip: '#e8385c',
    sheen: '#ff6b8b',
    glow: '#ff2952',
    particlePrimary: '#ff3860',
    particleSecondary: '#ff9eb3',
    lightColor: '#ff2e55',
  },
  blue: {
    name: 'Elegant Blue',
    base: '#12215e',
    mid: '#3976e6',
    tip: '#cdeeff',
    sheen: '#a6dcff',
    glow: '#64c2ff',
    particlePrimary: '#75d6ff',
    particleSecondary: '#e6f8ff',
    lightColor: '#5cb8ff',
  },
};

export const COLOR_KEYS = Object.keys(PALETTES);

/**
 * Helper to normalize a 3D aim direction tuple.
 */
function norm(x, y, z) {
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}

/**
 * 12 peonies (3 per color) sculpted into a lush asymmetric florist dome.
 * Timings align with the ~3.0s rhythmic swells of "Self Aware.mp3".
 */
export const BOUQUET_FLOWERS = [
  // --- Center Crown (3 hero peonies) ---
  {
    id: 'crown-pink',
    colorKey: 'pink',
    headPos: [0.02, 1.38, 0.22],
    aimDir: norm(0.02, 0.94, 0.34),
    scale: 1.18,
    bloomStart: 3.2,
    bloomDuration: 7.4,
    seed: 101,
  },
  {
    id: 'crown-yellow',
    colorKey: 'yellow',
    headPos: [-0.88, 1.16, 0.08],
    aimDir: norm(-0.34, 0.88, 0.33),
    scale: 1.1,
    bloomStart: 6.2,
    bloomDuration: 7.6,
    seed: 202,
  },
  {
    id: 'crown-red',
    colorKey: 'red',
    headPos: [0.88, 1.12, 0.04],
    aimDir: norm(0.35, 0.88, 0.32),
    scale: 1.12,
    bloomStart: 9.2,
    bloomDuration: 7.6,
    seed: 303,
  },

  // --- Mid Ring (5 lush peonies framing the crown) ---
  {
    id: 'mid-blue-front',
    colorKey: 'blue',
    headPos: [-0.46, 0.62, 0.88],
    aimDir: norm(-0.22, 0.68, 0.7),
    scale: 1.04,
    bloomStart: 12.2,
    bloomDuration: 7.4,
    seed: 404,
  },
  {
    id: 'mid-pink-right',
    colorKey: 'pink',
    headPos: [0.58, 0.58, 0.82],
    aimDir: norm(0.28, 0.66, 0.69),
    scale: 1.02,
    bloomStart: 4.8,
    bloomDuration: 7.2,
    seed: 505,
  },
  {
    id: 'mid-blue-back',
    colorKey: 'blue',
    headPos: [0.04, 1.04, -0.78],
    aimDir: norm(0.02, 0.84, -0.54),
    scale: 1.0,
    bloomStart: 14.0,
    bloomDuration: 7.2,
    seed: 606,
  },
  {
    id: 'mid-yellow-back-left',
    colorKey: 'yellow',
    headPos: [-0.88, 0.78, -0.58],
    aimDir: norm(-0.56, 0.7, -0.44),
    scale: 0.98,
    bloomStart: 7.8,
    bloomDuration: 7.4,
    seed: 707,
  },
  {
    id: 'mid-red-back-right',
    colorKey: 'red',
    headPos: [0.92, 0.76, -0.56],
    aimDir: norm(0.58, 0.69, -0.43),
    scale: 1.0,
    bloomStart: 10.8,
    bloomDuration: 7.4,
    seed: 808,
  },

  // --- Outer Lush Skirt (4 cascading peonies) ---
  {
    id: 'outer-red-left',
    colorKey: 'red',
    headPos: [-1.42, 0.44, 0.34],
    aimDir: norm(-0.74, 0.54, 0.4),
    scale: 0.95,
    bloomStart: 15.2,
    bloomDuration: 7.2,
    seed: 909,
  },
  {
    id: 'outer-yellow-right',
    colorKey: 'yellow',
    headPos: [1.44, 0.42, 0.32],
    aimDir: norm(0.75, 0.53, 0.39),
    scale: 0.96,
    bloomStart: 13.4,
    bloomDuration: 7.2,
    seed: 1010,
  },
  {
    id: 'outer-blue-right',
    colorKey: 'blue',
    headPos: [1.14, 0.24, -0.96],
    aimDir: norm(0.64, 0.46, -0.61),
    scale: 0.9,
    bloomStart: 16.5,
    bloomDuration: 7.0,
    seed: 1111,
  },
  {
    id: 'outer-pink-left',
    colorKey: 'pink',
    headPos: [-1.14, 0.28, -0.94],
    aimDir: norm(-0.63, 0.48, -0.61),
    scale: 0.92,
    bloomStart: 16.0,
    bloomDuration: 7.2,
    seed: 1212,
  },
];

export const EXPERIENCE_TIMING = {
  budAwakenDuration: 3.4,
  fullBloomTime: 23.8,
  messageRevealTime: 24.4,
};

export const BOUQUET_GRIP_POS = [0, -1.68, 0];
export const BOUQUET_STEM_BASE_POS = [0, -2.55, 0];
