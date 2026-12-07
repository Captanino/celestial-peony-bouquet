import * as THREE from 'three';

/**
 * Creates a sculpted peony petal BufferGeometry with pivot origin (0,0,0) at its claw base.
 * Grows along +Y, spans across X, and bowls outward (+Z at mid-belly) with tip curling inward (-Z)
 * so concave inner surface faces -Z (toward flower heart) and convex back faces +Z.
 *
 * @param {'outer' | 'mid' | 'inner'} variant
 */
export function createPetalGeometry(variant = 'mid') {
  const segU = 14;
  const segV = 18;

  const specs = {
    outer: {
      length: 0.72,
      maxWidth: 0.62,
      clawWidth: 0.14,
      cupDepth: 0.145,
      inwardCurl: 0.17,
      ruffleAmp: 0.018,
      ruffleFreq: 3.0,
    },
    mid: {
      length: 0.64,
      maxWidth: 0.56,
      clawWidth: 0.11,
      cupDepth: 0.155,
      inwardCurl: 0.2,
      ruffleAmp: 0.028,
      ruffleFreq: 4.0,
    },
    inner: {
      length: 0.5,
      maxWidth: 0.44,
      clawWidth: 0.08,
      cupDepth: 0.135,
      inwardCurl: 0.21,
      ruffleAmp: 0.036,
      ruffleFreq: 5.0,
    },
  };

  const s = specs[variant] || specs.mid;
  const vertCount = (segU + 1) * (segV + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices = [];

  let ptr = 0;
  let uvPtr = 0;

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = base claw, 1 = upper rim
    // Smooth organic peony petal width envelope: narrow claw -> full rounded obovate belly -> soft scalloped top
    const belly = Math.sin(Math.pow(v, 0.76) * Math.PI * 0.94);
    const halfWidth =
      0.5 * (s.clawWidth * (1 - v) + s.maxWidth * Math.pow(Math.max(belly, 0), 0.72));

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU; // 0..1 across width
      const nx = u * 2 - 1; // -1..1

      // Delicate peony heart-notch and natural petal rim contour at tip
      const centerNotch = 0.045 * Math.pow(v, 3.2) * Math.exp(-nx * nx * 10.0);
      const edgeDrop = 0.055 * Math.pow(nx, 2.0) * Math.pow(v, 1.4);
      const y = v * s.length * (1.0 - centerNotch - edgeDrop);

      const x = nx * halfWidth;

      // Bowl cupping: convex back (+Z) in middle, concave (-Z) facing heart, curling inward at tip
      const transverseCup = (1.0 - nx * nx) * Math.sin(v * Math.PI) * s.cupDepth;
      const tipCurl = -Math.pow(v, 2.15) * s.inwardCurl;
      // Organic ruffled wave concentrated at upper half & edges (classic lush peony petals)
      const ruffleMask = Math.pow(v, 1.9) * (0.35 + 0.65 * Math.abs(nx));
      const ruffle =
        Math.sin(nx * Math.PI * s.ruffleFreq + v * 2.2) * s.ruffleAmp * ruffleMask;

      const z = transverseCup + tipCurl + ruffle;

      positions[ptr++] = x;
      positions[ptr++] = y;
      positions[ptr++] = z;

      uvs[uvPtr++] = u;
      uvs[uvPtr++] = v;
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Sculpted calyx sepal with pivot at base (0,0,0), wrapping tightly around a closed bud.
 */
export function createSepalGeometry() {
  const segU = 10;
  const segV = 12;
  const length = 0.44;
  const maxWidth = 0.25;

  const positions = new Float32Array((segU + 1) * (segV + 1) * 3);
  const uvs = new Float32Array((segU + 1) * (segV + 1) * 2);
  const indices = [];

  let ptr = 0;
  let uvPtr = 0;

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    // Pointed ovate sepal silhouette
    const widthFactor = Math.sin(Math.pow(v, 0.62) * Math.PI);
    const halfWidth = 0.5 * (0.09 * (1 - v) + maxWidth * widthFactor);

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const nx = u * 2 - 1;
      const x = nx * halfWidth;
      const y = v * length * (1 - 0.04 * nx * nx);
      const cup = (1 - nx * nx) * Math.sin(v * Math.PI) * 0.085;
      const curl = -Math.pow(v, 2.0) * 0.11;
      const z = cup + curl;

      positions[ptr++] = x;
      positions[ptr++] = y;
      positions[ptr++] = z;

      uvs[uvPtr++] = u;
      uvs[uvPtr++] = v;
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Sculpted pointed peony leaflet with central fold crease and gentle botanical arch.
 */
export function createLeafGeometry() {
  const segU = 10;
  const segV = 14;
  const length = 0.78;
  const maxWidth = 0.34;

  const positions = new Float32Array((segU + 1) * (segV + 1) * 3);
  const uvs = new Float32Array((segU + 1) * (segV + 1) * 2);
  const indices = [];

  let ptr = 0;
  let uvPtr = 0;

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const widthProfile = Math.sin(Math.pow(v, 0.72) * Math.PI);
    const halfWidth = 0.5 * maxWidth * widthProfile;

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const nx = u * 2 - 1;

      const x = nx * halfWidth;
      const y = v * length;
      // V-shaped midrib crease + gentle outward droop toward tip
      const crease = Math.abs(nx) * 0.032 * Math.sin(v * Math.PI);
      const arch = Math.pow(v, 1.8) * 0.16;
      const z = crease + arch;

      positions[ptr++] = x;
      positions[ptr++] = y;
      positions[ptr++] = z;

      uvs[uvPtr++] = u;
      uvs[uvPtr++] = v;
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Smooth organic curved stem connecting the lower bouquet base through the hand-tied grip up to the flower receptacle.
 */
export function createStemGeometry(basePos, gripPos, headPos, aimDir) {
  const p0 = new THREE.Vector3(...basePos);
  const p1 = new THREE.Vector3(...gripPos);
  const p3 = new THREE.Vector3(...headPos);
  const aim = new THREE.Vector3(...aimDir).normalize();

  // Control point just below the flower receptacle along reverse aim direction for natural neck curvature
  const p2 = p3.clone().addScaledVector(aim, -0.58);
  const curve = new THREE.CatmullRomCurve3([p0, p1, p2, p3]);
  const geo = new THREE.TubeGeometry(curve, 26, 0.034, 10, false);
  return { geometry: geo, curve };
}

/**
 * Creates a sculpted stamen filament + pollen anther cluster geometry for the peony center heart.
 */
export function createStamenClusterGeometry() {
  const positions = [];
  const normals = [];
  const colors = [];
  const indices = [];

  const count = 42;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  let vertOffset = 0;

  const baseColor = new THREE.Color('#c8760b');
  const tipColor = new THREE.Color('#ffea78');
  const tmpColor = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const radius = 0.035 + Math.sqrt(t) * 0.145;
    const angle = i * goldenAngle;
    const height = 0.17 + (1 - t) * 0.08;
    const lean = 0.04 + t * 0.1;

    const dirX = Math.cos(angle);
    const dirZ = Math.sin(angle);

    // Build a slim tapered quad-prism filament + glowing anther bulb at tip
    const segs = 4;
    const ringVerts = 4;
    for (let s = 0; s <= segs; s++) {
      const sv = s / segs;
      const rCenter = radius + sv * lean;
      const y = sv * height;
      const thickness = sv > 0.78 ? 0.015 : 0.0055 * (1 - sv * 0.35);

      tmpColor.lerpColors(baseColor, tipColor, Math.pow(sv, 1.3));

      for (let k = 0; k < ringVerts; k++) {
        const theta = (k / ringVerts) * Math.PI * 2;
        const ox = Math.cos(theta) * thickness;
        const oz = Math.sin(theta) * thickness;
        positions.push(dirX * rCenter + ox, y, dirZ * rCenter + oz);
        normals.push(Math.cos(theta), 0.2, Math.sin(theta));
        colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
      }
    }

    for (let s = 0; s < segs; s++) {
      for (let k = 0; k < ringVerts; k++) {
        const nextK = (k + 1) % ringVerts;
        const a = vertOffset + s * ringVerts + k;
        const b = vertOffset + s * ringVerts + nextK;
        const c = vertOffset + (s + 1) * ringVerts + k;
        const d = vertOffset + (s + 1) * ringVerts + nextK;
        indices.push(a, b, d, a, d, c);
      }
    }

    vertOffset += (segs + 1) * ringVerts;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a smooth flowing ribbon tail curve geometry for the bouquet wrap.
 */
export function createRibbonTailGeometry(points, width = 0.14) {
  const curve = new THREE.CatmullRomCurve3(points);
  const segs = 36;
  const positions = [];
  const uvs = [];
  const indices = [];

  const up = new THREE.Vector3(0, 1, 0);
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const pt = curve.getPoint(t);
    curve.getTangent(t, tangent);
    side.crossVectors(tangent, up).normalize();
    if (side.lengthSq() < 0.01) side.set(1, 0, 0);

    // Subtle flared swallowtail ribbon width
    const w = width * (0.68 + 0.36 * Math.sin(t * Math.PI * 0.85));
    const vTipNotch = t > 0.92 ? (t - 0.92) * 0.3 : 0;

    const left = pt.clone().addScaledVector(side, -w * 0.5);
    const right = pt.clone().addScaledVector(side, w * 0.5);
    const mid = pt.clone().addScaledVector(tangent, -vTipNotch * 0.4);

    positions.push(left.x, left.y, left.z);
    positions.push(mid.x, mid.y, mid.z);
    positions.push(right.x, right.y, right.z);

    uvs.push(0, t, 0.5, t, 1, t);
  }

  for (let i = 0; i < segs; i++) {
    const row = i * 3;
    const next = (i + 1) * 3;
    indices.push(row, row + 1, next + 1, row, next + 1, next);
    indices.push(row + 1, row + 2, next + 2, row + 1, next + 2, next + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
