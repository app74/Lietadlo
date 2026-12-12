import * as THREE from './three.module.min.js';

export function loft(axis, rows, n = 16, material) {
  const pos = [], idx = [];
  for (const r of rows) {
    const [axial, cu, cv, rU, rV] = r;
    const ru=Math.max(.006,rU), rv=Math.max(.006,rV);
    for (let j = 0; j < n; j++) {
      const a = 2 * Math.PI * j / n;
      const u = cu + ru * Math.cos(a), v = cv + rv * Math.sin(a);
      const xyz = axis === 'z' ? [u, v, axial] : axis === 'x' ? [axial, v, u] : [u, axial, v];
      pos.push(...xyz);
    }
  }
  const nr = rows.length;
  for (let i = 0; i < nr - 1; i++) {
    for (let j = 0; j < n; j++) {
      const nx = (j + 1) % n;
      const a = i * n + j, b = i * n + nx, c = (i + 1) * n + j, d = (i + 1) * n + nx;
      idx.push(a, b, c, b, d, c);
    }
  }
  const base = nr * n;
  // cap centers as actual vertices
  const c0 = axis === 'z' ? [rows[0][1], rows[0][2], rows[0][0]] :
             axis === 'x' ? [rows[0][0], rows[0][2], rows[0][1]] :
             [rows[0][1], rows[0][0], rows[0][2]];
  const cL = axis === 'z' ? [rows[nr-1][1], rows[nr-1][2], rows[nr-1][0]] :
            axis === 'x' ? [rows[nr-1][0], rows[nr-1][2], rows[nr-1][1]] :
            [rows[nr-1][1], rows[nr-1][0], rows[nr-1][2]];
  pos.push(...c0, ...cL);
  for (let j = 0; j < n; j++) {
    const nx = (j + 1) % n;
    idx.push(base, nx, j);
    idx.push(base + 1, (nr - 1) * n + j, (nr - 1) * n + nx);
  }
  if ((axis!=='z') !== (rows[nr-1][0]<rows[0][0])) for(let k=0;k<idx.length;k+=3) [idx[k+1],idx[k+2]]=[idx[k+2],idx[k+1]];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, material || new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }));
}

export function ribbon(rows, mat) {
  const pos = [], idx = [];
  for (const r of rows) pos.push(...r[0], ...r[1]);
  for (let i = 0; i < rows.length - 1; i++) {
    const a = i * 2, b = i * 2 + 1, c = (i + 1) * 2, d = (i + 1) * 2 + 1;
    idx.push(a, b, c, b, d, c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat || new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }));
}
