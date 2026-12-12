import * as THREE from './three.module.min.js';

export function rockSurface() {
  const N = 256;
  const bufA = new Uint8Array(N * N * 4);
  const bufB = new Uint8Array(N * N * 4);

  const seed = (x, y) => {
    let h = ((x * 73856093 ^ y * 19349663) | 0) >>> 0;
    h ^= h >> 13; h = Math.imul(h, 0x2552ae9b);
    h ^= h >> 16; return (h >>> 0) / 4294967295;
  };

  const mod = (a, n) => ((a % n) + n) % n;

  const noise = (x, y, p) => {
    const gx = Math.floor(x), gy = Math.floor(y);
    const fx = x - gx, fy = y - gy;
    const s = fx * fx * (3 - 2 * fx), t = fy * fy * (3 - 2 * fy);
    const c0 = seed(mod(gx, p), mod(gy, p));
    const c1 = seed(mod(gx + 1, p), mod(gy, p));
    const c2 = seed(mod(gx, p), mod(gy + 1, p));
    const c3 = seed(mod(gx + 1, p), mod(gy + 1, p));
    return c0 * (1 - s) * (1 - t) + c1 * s * (1 - t) + c2 * (1 - s) * t + c3 * s * t;
  };

  const fb = (x, y, p, o) => {
    let v = 0, a = 0.5, f = 1, total = 0;
    for (let i = 0; i < o; i++) {
      v += noise(x * f, y * f, p) * a;
      total += a; a *= 0.5; f *= 2;
    }
    return v / total;
  };

  const clamp = (v) => Math.max(0, Math.min(v, 255));

  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4;
      const sx = x / N * 64, sy = y / N * 64;

      // Fine grain noise at period 64
      const g1 = fb(sx, sy, 64, 3);
      // Tiny pores/cracks — sparse sharp features
      const p1 = seed(x * 3 + 7, y * 5 + 11) > 0.82 ? 0 : 1;
      const pore = noise(sx * 4, sy * 4, 128);
      // Horizontal wispy fine veins (period 32, stretched in x)
      const vein = noise(sx * 0.25, sy * 2, 16);
      // Medium-scale micro variation
      const m2 = fb(sx * 0.5, sy * 1.5, 32, 2);

      // Albedo: neutral light grey with subtle warm tint
      const base = 204 + g1 * 47;
      const warm = (pore - 0.5) * 6;
      const r = clamp(base + warm + vein * 8 + m2 * 4);
      const g = clamp(base + warm * 0.3 + vein * 5 + m2 * 3);
      const b = clamp(base - warm * 0.1 + vein * 3 + m2 * 2);

      // Pore darkening (tiny holes)
      if (p1 && pore > 0.6) {
        bufA[i] = clamp(r - 18);
        bufA[i + 1] = clamp(g - 14);
        bufA[i + 2] = clamp(b - 10);
      } else {
        bufA[i] = r; bufA[i + 1] = g; bufA[i + 2] = b;
      }
      bufA[i + 3] = 255;

      // Bump: linear grayscale height field
      const hgt = g1 * 0.4 + vein * 0.25 + m2 * 0.2 + pore * 0.15;
      const bump = clamp(80 + hgt * 170);
      bufB[i] = bump; bufB[i + 1] = bump; bufB[i + 2] = bump; bufB[i + 3] = 255;
    }
  }

  const map = new THREE.DataTexture(bufA, N, N, THREE.RGBAFormat);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;

  const bumpMap = new THREE.DataTexture(bufB, N, N, THREE.RGBAFormat);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.minFilter = THREE.LinearMipmapLinearFilter;
  bumpMap.magFilter = THREE.LinearFilter;
  bumpMap.generateMipmaps = true;
  bumpMap.needsUpdate = true;

  return { map, bumpMap, bumpScale: 0.24 };
}
