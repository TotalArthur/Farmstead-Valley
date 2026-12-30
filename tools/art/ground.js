// Bakes the whole island (sand slabs, grass, boardwalks, foam) from the ASCII map in layout.json.
import { C, THREE, bar, box, group, mesh, pick, rnd, setSeed } from './kit.js';
import { plank, rock } from './models.js';
import data from '../../src/core/data/world.json';

export const isTerrace = c => c === 'S' || c === 'G';
const isLand = c => !!c && !'.#'.includes(c);
export const world = data;

/** Distance field for a set of tiles: rounded squares melted together, so joins keep a small notch. */
export function field(cells, half, r, k = 0.16) {
  return (x, z) => {
    let d = 9;
    const cx = Math.floor(x), cz = Math.floor(z);
    for (let j = cz - 1; j <= cz + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) {
      if (!cells(i, j)) continue;
      const qx = Math.abs(x - i - 0.5) - half + r, qz = Math.abs(z - j - 0.5) - half + r;
      const b = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - r;
      const h = Math.max(k - Math.abs(d - b), 0) / k;
      d = Math.min(d, b) - (h * h * k) / 4;
    }
    return d + 0.022 * Math.sin(x * 5.1 + z * 2.3) + 0.016 * Math.sin(z * 7.7 - x * 3.9);
  };
}
/** Marching squares at an iso level, returned as closed loops. */
export function contour(f, iso, W, H, step = 0.0625) {
  const nx = Math.round((W + 4) / step), nz = Math.round((H + 4) / step), v = new Float32Array((nx + 1) * (nz + 1));
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) v[j * (nx + 1) + i] = f(i * step - 2, j * step - 2) - iso;
  const next = new Map(), P = new Map(), at = (i, j) => v[j * (nx + 1) + i];
  const edge = (i, j, horiz) => {
    const key = `${i},${j},${+horiz}`;
    if (!P.has(key)) { const a = at(i, j), b = horiz ? at(i + 1, j) : at(i, j + 1), t = a / (a - b); P.set(key, [(i + (horiz ? t : 0)) * step - 2, (j + (horiz ? 0 : t)) * step - 2]); }
    return key;
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const c = (at(i, j) < 0) | ((at(i + 1, j) < 0) << 1) | ((at(i + 1, j + 1) < 0) << 2) | ((at(i, j + 1) < 0) << 3);
    if (!c || c === 15) continue;
    const T = edge.bind(0, i, j, true), R = edge.bind(0, i + 1, j, false), B = edge.bind(0, i, j + 1, true), L = edge.bind(0, i, j, false);
    const S = { 1: [[L, T]], 2: [[T, R]], 3: [[L, R]], 4: [[R, B]], 5: [[L, T], [R, B]], 6: [[T, B]], 7: [[L, B]], 8: [[B, L]], 9: [[B, T]], 10: [[T, R], [B, L]], 11: [[B, R]], 12: [[R, L]], 13: [[R, T]], 14: [[T, L]] }[c];
    for (const [a, b] of S) next.set(a(), b());
  }
  const loops = [];
  while (next.size) {
    const start = next.keys().next().value, loop = [];
    for (let k = start; next.has(k);) { loop.push(P.get(k)); const n = next.get(k); next.delete(k); k = n; }
    if (loop.length > 8) loops.push(loop.filter((_, i) => i % 2 === 0));
  }
  return loops;
}
const area = l => l.reduce((s, [x, y], i) => { const [a, b] = l[(i + 1) % l.length]; return s + x * b - a * y; }, 0) / 2;
const inside = ([x, y], l) => l.reduce((c, [ax, ay], i) => { const [bx, by] = l[(i + 1) % l.length]; return (ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !c : c; }, false);
export function shapes(loops) {
  const big = loops.reduce((a, b) => (Math.abs(area(a)) > Math.abs(area(b)) ? a : b)), sign = Math.sign(area(big));
  const outer = loops.filter(l => Math.sign(area(l)) === sign), holes = loops.filter(l => Math.sign(area(l)) !== sign);
  return outer.map(o => { const s = new THREE.Shape(o.map(p => new THREE.Vector2(...p))); s.holes = holes.filter(h => inside(h[0], o)).map(h => new THREE.Path(h.map(p => new THREE.Vector2(...p)))); return s; });
}
/** Extrude loops lying on the ground plane from y0 up to y1 with a soft lip. */
export function extrude(loops, y0, y1, color, opts = {}) {
  const bevel = opts.bevel ?? 0.05;
  const g = new THREE.ExtrudeGeometry(shapes(loops), { depth: y1 - y0 - bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 1 });
  g.rotateX(Math.PI / 2); g.scale(1, -1, 1); g.translate(0, y0, 0);
  const idx = g.attributes.position; // mirrored above, so flip the winding back
  for (let i = 0; i < idx.count; i += 3) { const a = [idx.getX(i), idx.getY(i), idx.getZ(i)]; idx.setXYZ(i, idx.getX(i + 1), idx.getY(i + 1), idx.getZ(i + 1)); idx.setXYZ(i + 1, ...a); }
  return mesh(g, color, opts);
}

/** One square of the harbour road. Over water it gets beams and posts. */
export function boardwalk(i, j, y, water, foam) {
  const kids = Array.from({ length: 4 }, (_, k) => plank(rnd(1.0, 1.1), 0.215, { p: [i + 0.5 + rnd(-0.03, 0.03), y, j + 0.125 + k * 0.25], r: [0, rnd(-0.035, 0.035), 0] }));
  if (!water) return kids;
  for (const s of [0.1, 0.9]) kids.push(box(0.09, 0.09, 1.02, C.woodDark, { p: [i + s, y - 0.09, j + 0.5] }));
  for (const s of [-0.06, 1.06]) {
    kids.push(bar([i + s, -0.3, j + 0.5], [i + s, y + 0.3, j + 0.5], 0.085, C.post, { n: 8 }));
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.13, 10).rotateX(-Math.PI / 2), foam); m.position.set(i + s, 0.006, j + 0.5); kids.push(m);
  }
  return kids;
}

/** The map as a new player sees it: their own parcels, with the harbour road carried over open water. */
const homeMap = data.map.map((row, z) => [...row].map((c, x) => {
  const p = Math.floor(z / data.parcel) * data.columns + Math.floor(x / data.parcel);
  return z < data.parcel * data.columns && data.start.land.includes(p) ? c : c === 'r' || c === '#' ? '#' : '.';
}).join(''));

export function buildGround(layout, home = false) {
  setSeed(42);
  const map = home ? homeMap : data.map, H = map.length, W = map[0].length, at = (i, j) => map[j]?.[i];
  const [, G, T] = layout.heights, kids = [];
  const land = field((i, j) => isLand(at(i, j)), 0.54, 0.26), terr = field((i, j) => isTerrace(at(i, j)), 0.54, 0.26);

  const foam = new THREE.MeshBasicMaterial({ color: '#66e6b8', side: THREE.DoubleSide, toneMapped: false });
  const ringAt = (loops, y, material) => { const g = new THREE.ShapeGeometry(shapes(loops)); g.rotateX(Math.PI / 2); g.translate(0, y, 0); const m = new THREE.Mesh(g, material); kids.push(m); };
  ringAt(contour(land, 0.085, W, H), 0.005, foam);
  const sand = { paint: 0.05, scale: 2.4 };
  kids.push(extrude(contour(land, 0, W, H), 0, G, C.sand, sand), extrude(contour(terr, 0, W, H), G - 0.05, T, C.sand, sand));

  const grass = (cells, y) => {
    const h = field(cells, 0.8, 0.34, 0.42); // oversized tiles, cut back so neighbours merge but the rim stays inset
    const clean = iso => contour(h, iso, W, H).filter(l => Math.abs(area(l)) > 0.4); // drops pinholes at tile seams
    const rim = clean(-0.35), top = clean(-0.39);
    kids.push(extrude(rim, y - 0.02, y + 0.02, C.grassRim, { bevel: 0, paint: 0 }), extrude(top, y - 0.02, y + 0.035, C.grass, { bevel: 0, paint: 0.02, scale: 1.5, checker: C.grassDark }));
    for (const loop of rim) for (let i = 0; i < loop.length; i++) if (rnd() < 0.2) {
      const [x, z] = loop[i], n = 1 + Math.floor(rnd(0, 3)), pts = [];
      for (let k = 0; k < n; k++) { const a = x + rnd(-0.06, 0.06), b = z + rnd(-0.06, 0.06), hh = rnd(0.07, 0.17), w = 0.032; pts.push(a - w, y, b + w, a + w, y, b - w, a + rnd(-0.04, 0.04), y + hh, b); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      const m = mesh(geo, pick([C.grass, C.grassDark, C.blade]), { paint: 0 });
      const nrm = geo.attributes.normal ?? m.geometry.attributes.normal; for (let q = 0; q < nrm.count; q++) nrm.setXYZ(q, 0, 1, 0);
      m.castShadow = false; kids.push(m);
    }
  };
  grass((i, j) => at(i, j) === 'g', G);
  grass((i, j) => at(i, j) === 'G', T);

  // the harbour road and its bridge, the only path that is part of the land itself
  map.forEach((row, j) => [...row].forEach((c, i) => { if (c === 'r' || c === '#') kids.push(...boardwalk(i, j, c === '#' ? G - 0.02 : G + 0.005, c === '#', foam)); }));
  for (const [x, z, r] of home ? [] : layout.seaRocks) {
    const g = group([rock(r, r * 0.55, pick([C.rock, C.rock2]))], { p: [x, -0.02, z] }); kids.push(g);
    const m = new THREE.Mesh(new THREE.CircleGeometry(r + 0.07, 14).rotateX(-Math.PI / 2), foam); m.position.set(x, 0.004, z); m.scale.z = 0.88; g.userData.sea = true; kids.push(m);
  }
  return group(kids);
}
