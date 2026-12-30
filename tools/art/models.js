// Every object in the game, built from code. 1 unit = 1 tile, y is up, the camera looks from +x +z.
import { sizeOf } from '../../src/core/land.ts';
import { THREE, C, ball, bar, box, cyl, group, hull, lathe, leaf, mesh, pick, ring, rnd } from './kit.js';
const PI = Math.PI;
const spread = (n, r, f) => Array.from({ length: n }, (_, i) => { const a = i * 2.4 + 0.6, d = r * Math.sqrt((i + 0.5) / n); return f(Math.cos(a) * d, Math.sin(a) * d, i); });
const four = (d, f) => [[-d, -d], [d, -d], [-d, d], [d, d]].map(([x, z], i) => f(x + rnd(-0.03, 0.03), z + rnd(-0.03, 0.03), i));

// ---------- scenery ----------
function palm(h, lean, turn) {
  const n = 6, k = [], pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n; pts.push([lean * t * t, h * t, 0]); }
  for (let i = 0; i < n; i++) k.push(bar(pts[i], [pts[i + 1][0], pts[i + 1][1] + 0.02, 0], 0.15 - i * 0.017, i % 2 ? C.trunk : C.trunk2, { r1: 0.17 - i * 0.017, n: 7 }));
  const top = pts[n];
  k.push(group(ring(6, i => leaf(0.95, 0.46, i % 2 ? C.leaf : C.leaf2, { rise: 0.17, drop: 0.62, seg: 5 }), 0.3), { p: top }));
  k.push(...[0, 2.1, 4.2].map(a => ball(0.085, C.brown, { d: 0, p: [top[0] + Math.cos(a) * 0.12, top[1] - 0.09, Math.sin(a) * 0.12] })));
  return group(k, { r: [0, turn, 0] });
}
const rock = (r, h, color) => mesh(hull(Array.from({ length: 26 }, () => { const a = rnd(0, 6.3), v = rnd(), q = Math.sqrt(1 - v * v * 0.85); return [Math.cos(a) * r * q, v * h, Math.sin(a) * r * 0.85 * q]; })), color, { paint: 0.07 });
const bush = (color, bits) => group([ball(0.24, color, { jit: 0.12, p: [0, 0.18, 0] }), ball(0.18, C.leaf3, { jit: 0.12, p: [0.2, 0.13, 0.08] }), ball(0.17, color, { jit: 0.12, p: [-0.16, 0.13, 0.14] }),
  bits && spread(7, 0.26, (x, z) => ball(0.045, bits, { d: 0, p: [x + 0.05, 0.36 - (x * x + z * z) * 2, z + 0.06] }))]);
const pot = (r = 0.27, h = 0.34) => group([
  lathe([[0, 0], [r * 0.72, 0], [r * 0.98, h * 0.5], [r * 0.9, h * 0.78]], C.terraDark), lathe([[r * 0.9, h * 0.72], [r * 1.08, h * 0.76], [r * 1.08, h * 0.98], [r * 0.86, h], [r * 0.8, h * 0.84]], C.terra),
  cyl(r * 0.84, r * 0.84, 0.02, C.soil, { p: [0, h * 0.84, 0], n: 9 })]);
const inPot = (...k) => group([pot(), group(k, { p: [0, 0.29, 0] })]);
const sprout = (s = 1, col = C.leaf) => group([...ring(3, i => leaf(0.2, 0.12, i ? col : C.leaf2, { rise: 0.3, drop: 0.3, seg: 3 }), rnd(0, 2)), bar([0, 0, 0], [0, 0.1, 0], 0.02, C.leaf3)], { s });

const plank = (l, w, o) => box(l, 0.05, w, pick([C.wood, C.wood2, C.wood3]), { c: 0.014, ...o });
const crate = (fill) => group([
  box(0.46, 0.04, 0.34, C.woodDark), ...[-0.16, 0.16].flatMap(z => [0.05, 0.15].map(y => box(0.48, 0.085, 0.03, y > 0.1 ? C.wood3 : C.wood, { p: [0, y, z] }))),
  ...[-0.23, 0.23].flatMap(x => [0.05, 0.15].map(y => box(0.03, 0.085, 0.34, C.wood2, { p: [x, y, 0] }))), group(fill, { p: [0, 0.14, 0] })]);

// ---------- produce, shared by crops, crates and icons ----------
const F = {
  wheatHead: (s = 1) => group([...[0, 1, 2, 3].map(i => ball(0.05 - i * 0.004, i % 2 ? C.yellow : C.gold, { d: 0, s: [1.25, 1.1, 1.25], p: [0, i * 0.062, 0], r: [0, i, 0] })), cyl(0.022, 0.002, 0.1, C.yellow, { p: [0, 0.22, 0], n: 5 })], { s }),
  corn: (s = 1) => group([lathe([[0, 0], [0.065, 0.03], [0.075, 0.12], [0.055, 0.24], [0, 0.32]], C.yellow, { n: 8, paint: 0.06, scale: 22 }), ...ring(3, () => leaf(0.24, 0.12, C.leaf3, { rise: 0.3, drop: 0, seg: 3, r: [0, 0, 0.7], p: [0.02, -0.01, 0] }))], { s }),
  carrot: (s = 1) => group([lathe([[0, -0.3], [0.03, -0.24], [0.085, -0.06], [0.08, 0.01], [0, 0.03]], C.orange, { n: 7 }), ...ring(4, i => leaf(0.24, 0.1, i % 2 ? C.leaf3 : C.leaf, { rise: 0.6, drop: 0.1, seg: 3 }))], { s }),
  tomato: (s = 1) => group([ball(0.12, C.red, { s: [1, 0.85, 1] }), ...ring(5, () => leaf(0.1, 0.05, C.leaf, { rise: 0.1, drop: 0.3, seg: 2, p: [0, 0.1, 0] })), bar([0, 0.09, 0], [0.01, 0.15, 0], 0.013, C.leaf2)], { s }),
  pineapple: (s = 1) => group([...[0, 1, 2, 3].map(i => cyl(0.1 + [0, 0.02, 0.015, -0.01][i], 0.115 + [0, 0.015, 0, -0.03][i], 0.085, i % 2 ? C.gold : C.yellow, { p: [0, i * 0.078, 0], r: [0, i * 0.4, 0], n: 7 })),
    ...ring(5, i => leaf(0.17, 0.08, i % 2 ? C.leaf : C.leaf2, { rise: 0.7, drop: -0.2, seg: 3, p: [0, 0.31, 0] })), cyl(0.04, 0.0, 0.17, C.leaf, { p: [0, 0.32, 0], n: 5 })], { s }),
  mango: (s = 1) => group([ball(0.11, C.orange, { s: [1, 1.15, 0.9] }), leaf(0.13, 0.07, C.leaf, { seg: 2, p: [0, 0.11, 0] })], { s }),
  fruit: (s = 1) => group([ball(0.11, C.magenta, { s: [1, 1.05, 1] }), leaf(0.12, 0.06, C.leaf, { seg: 2, p: [0, 0.1, 0] })], { s }),
  cane: (h, s = 1, col = C.lime) => group([...Array.from({ length: Math.round(h / 0.13) }, (_, i) => cyl(0.032, 0.038, 0.125, i % 2 ? col : C.leaf3, { p: [0, i * 0.13, 0], n: 6 }))], { s }),
  egg: (s = 1) => ball(0.12, C.white, { s: [s * 0.9, s * 1.2, s * 0.9] }),
};

// ---------- fields ----------
const bed = () => {
  const pts = (r, y) => Array.from({ length: 16 }, (_, i) => { const a = (i + 0.5) / 16 * PI * 2, c = Math.cos(a), s = Math.sin(a), k = r / Math.max(Math.abs(c), Math.abs(s)) ** 0.72; return [c * k * 0.98, y, s * k * 0.98]; });
  return group([mesh(hull([...pts(0.4, 0), ...pts(0.45, 0.07), ...pts(0.43, 0.13)]), C.terra), mesh(hull([...pts(0.36, 0.05), ...pts(0.36, 0.137)]), C.soilDark, { paint: 0.08, scale: 9 }),
    ...[-0.24, 0, 0.24].map(z => mesh(hull([-0.34, 0.34].flatMap(x => [[x, 0.13, z - 0.09], [x, 0.13, z + 0.09], [x * 0.94, 0.19, z - 0.03], [x * 0.94, 0.19, z + 0.03]])), C.soil, { paint: 0.09, scale: 9 }))]);
};
const Y = 0.17; // soil height, crops stand on this
const rows = f => [-0.24, 0, 0.24].flatMap((z, j) => [-0.24, 0, 0.24].map((x, i) => f(x + rnd(-0.03, 0.03), z, i + j * 3)));
const crops = {
  seed: () => group(rows((x, z) => group([sprout(0.62)], { p: [x, Y, z], r: [0, rnd(0, 6), 0] }))),
  wheat1: () => group(rows((x, z) => group(ring(4, () => leaf(0.3, 0.07, pick([C.lime, C.leaf3]), { rise: 0.75, drop: 0, seg: 3 }), rnd(0, 2)), { p: [x, Y, z] }))),
  wheat2: () => group(rows((x, z) => { const l = rnd(-0.05, 0.05), h = rnd(0.34, 0.46); return group([[0, 0, 0], [0.07, -0.05, 0.05], [-0.06, -0.08, -0.05]].map(([a, d, b]) => [bar([a * 0.4, 0, b * 0.4], [a + l, h + d, b], 0.016, C.gold), group([F.wheatHead(1.3)], { p: [a + l, h + d - 0.04, b], r: [0, 0, -l * 3] })]), { p: [x, Y, z] }); })),
  corn1: () => group(four(0.2, (x, z) => group([bar([0, 0, 0], [0, 0.34, 0], 0.028, C.leaf3), ...ring(5, i => leaf(0.34, 0.1, i % 2 ? C.leaf : C.leaf3, { rise: 0.45, drop: 0.35, p: [0, 0.08 + i * 0.04, 0] }), x)], { p: [x, Y, z] }))),
  corn2: () => group(four(0.2, (x, z, i) => group([bar([0, 0, 0], [0, 0.82, 0], 0.03, C.leaf3), ...ring(6, j => leaf(0.4, 0.11, j % 2 ? C.leaf : C.leaf3, { rise: 0.42, drop: 0.45, p: [0, 0.1 + j * 0.08, 0] }), i), group([F.corn(1.05)], { p: [0.06, 0.34, 0.05], r: [0.15, 0, -0.3] }), group([F.corn(0.9)], { p: [-0.05, 0.46, 0.06], r: [0.3, 1, 0.25] }), ...ring(3, () => leaf(0.14, 0.03, C.gold, { rise: 0.9, drop: 0, seg: 2, p: [0, 0.78, 0] }))], { p: [x, Y, z] }))),
  carrot1: () => group(rows((x, z) => group(ring(4, i => leaf(0.2, 0.08, i % 2 ? C.leaf : C.leaf3, { rise: 0.6, drop: 0.2, seg: 3 }), rnd(0, 2)), { p: [x, Y, z] }))),
  carrot2: () => group(rows((x, z) => group([F.carrot(1.15)], { p: [x, Y + 0.1, z], r: [rnd(-0.15, 0.15), rnd(0, 3), rnd(-0.15, 0.15)] }))),
  sugarcane1: () => group(four(0.2, (x, z) => group([[0, 0], [0.07, 0.05]].map(([a, b]) => group([F.cane(0.26), ...ring(4, () => leaf(0.24, 0.06, C.leaf3, { rise: 0.6, drop: 0.3, p: [0, 0.24, 0] }))], { p: [a, 0, b] })), { p: [x, Y, z] }))),
  sugarcane2: () => group(four(0.2, (x, z, k) => group([[0, 0, 0.8], [0.09, 0.05, 0.66], [-0.07, 0.07, 0.56]].map(([a, b, h], i) => group([F.cane(h, 1.05, i % 2 ? C.lime : '#d3cc55'), ...ring(5, j => leaf(0.34, 0.075, j % 2 ? C.leaf3 : C.leaf, { rise: 0.6, drop: 0.55, p: [0, h, 0] }), i + k)], { p: [a, 0, b], r: [b * 0.6, 0, -a * 0.7] })), { p: [x, Y, z] }))),
  tomato1: () => group(four(0.2, (x, z) => group([bar([0, 0, 0], [0, 0.42, 0], 0.018, C.wood), ball(0.12, C.leaf, { jit: 0.15, p: [0, 0.14, 0] }), ball(0.09, C.leaf3, { jit: 0.15, p: [0.03, 0.27, 0.02] })], { p: [x, Y, z] }))),
  tomato2: () => group(four(0.2, (x, z) => group([bar([0, 0, 0], [0, 0.66, 0], 0.02, C.wood), ball(0.16, C.leaf2, { jit: 0.14, p: [0, 0.16, 0] }), ball(0.14, C.leaf, { jit: 0.14, p: [0.02, 0.34, 0] }), ball(0.1, C.leaf3, { jit: 0.14, p: [0, 0.5, 0] }), ...[[0.12, 0.2, 0.1], [-0.05, 0.3, 0.15], [0.15, 0.38, 0], [0.02, 0.12, 0.17], [0.07, 0.49, 0.08]].map(q => ball(0.068, C.red, { p: q }))], { p: [x, Y, z] }))),
  pineapple1: () => group(four(0.2, (x, z) => group(ring(7, i => leaf(0.27, 0.08, i % 2 ? C.leaf : C.leaf2, { rise: 0.45, drop: 0.2, seg: 3 }), rnd(0, 2)), { p: [x, Y, z] }))),
  pineapple2: () => group(four(0.2, (x, z) => group([...ring(7, i => leaf(0.3, 0.09, i % 2 ? C.leaf : C.leaf2, { rise: 0.35, drop: 0.35, seg: 3 }), rnd(0, 2)), group([F.pineapple(0.92)], { p: [0, 0.12, 0] })], { p: [x, Y, z] }))),
};

// ---------- buildings ----------
/** Gable roof whose ridge runs along x, made from overlapping rows of chunky shingles. */
function gable(w, d, rise, cols, { y = 0, over = 0.14, n = 4, thick = 0.07 } = {}) {
  const run = d / 2 + over, len = Math.hypot(run, rise * (run / (d / 2))), ang = Math.atan2(rise, d / 2), kids = [];
  for (const side of [-1, 1]) for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, z = side * run * t, yy = y + rise - Math.tan(ang) * run * t;
    let x = -w / 2 - over;
    const end = w / 2 + over;
    while (x < end - 0.02) {
      let l = Math.min(rnd(0.26, 0.42), end - x); if (end - x - l < 0.14) l = end - x;
      kids.push(box(l - 0.012, thick, (len / n) * 1.16, cols[(i + Math.floor(rnd(0, 1.5))) % cols.length], { c: 0.018, p: [x + l / 2, yy + 0.02 + rnd(0, 0.014), z], r: [side * ang + side * 0.05, 0, 0] }));
      x += l;
    }
  }
  kids.push(bar([-w / 2 - over - 0.03, y + rise + 0.06, 0], [w / 2 + over + 0.03, y + rise + 0.06, 0], 0.055, cols[0], { n: 6 }));
  return group(kids);
}
/** Walls plus triangular gable ends for the roof above. */
function walls(w, d, h, rise, color, flare = 1.06) {
  const k = flare, X = w / 2, Z = d / 2, R = rise - 0.03;
  return mesh(hull([[-X, 0, -Z], [X, 0, -Z], [-X, 0, Z], [X, 0, Z], [-X * k, h, -Z * k], [X * k, h, -Z * k], [-X * k, h, Z * k], [X * k, h, Z * k], [-X * k, h + R, 0], [X * k, h + R, 0]]), color, { paint: 0.04, scale: 2.6 });
}
const base = (w, d, color = C.rock) => box(w, 0.1, d, color, { c: 0.03, jit: 0.015, paint: 0.08 });
// Fittings face +x. Turn them by -PI/2 to face +z.
const face = (kids, side, a, y, out) => group(kids, side === 'x' ? { p: [out, y, -a] } : { p: [a, y, out], r: [0, -PI / 2, 0] });
const door = (color, h = 0.5, w = 0.32) => [box(0.05, h + 0.06, w + 0.1, C.wood3), box(0.075, h, w, color, { p: [0, 0, 0] }), box(0.09, 0.035, w, C.woodDark, { p: [0, h * 0.62, 0] }), box(0.09, 0.035, w, C.woodDark, { p: [0, h * 0.2, 0] }), ball(0.025, C.gold, { d: 0, p: [0.05, h * 0.45, w * 0.3] })];
const win = (w = 0.24, h = 0.24, glass = C.blue) => [box(0.05, h + 0.08, w + 0.08, C.white), box(0.07, h, w, glass, { p: [0, 0.04, 0] }), box(0.085, h, 0.03, C.white, { p: [0, 0.04, 0] }), box(0.085, 0.03, w, C.white, { p: [0, 0.04 + h / 2, 0] })];
const flowerBox = (w = 0.34) => [box(0.1, 0.08, w, C.woodDark, { p: [0.04, -0.09, 0] }), ...[-1, 0, 1].map(i => ball(0.05, [C.magenta, C.yellow, C.pink][i + 1], { d: 0, p: [0.05, 0.02, i * w * 0.3] }))];
const lamp = () => group([bar([0, 0, 0], [0, 0.62, 0], 0.03, C.woodDark), box(0.13, 0.15, 0.13, C.yellow, { p: [0, 0.6, 0] }), box(0.18, 0.05, 0.18, C.terraDark, { p: [0, 0.75, 0], top: 0.4 })]);
const barrel = (o) => group([lathe([[0, 0], [0.12, 0], [0.155, 0.15], [0.12, 0.3], [0, 0.3]], C.wood2), ...[0.06, 0.21].map(y => cyl(0.15, 0.15, 0.03, C.plum, { p: [0, y, 0], n: 9 }))], o);
const chimney = (x, z, y0, h) => group([box(0.24, h, 0.24, C.terraDark, { paint: 0.12, scale: 9 }), box(0.31, 0.08, 0.31, C.terra, { p: [0, h, 0] })], { p: [x, y0, z] });

/** A roof that has seen better days: bare boards and rafters with only some of its shingles left. */
function brokenGable(w, d, rise, cols, { y = 0, over = 0.1, keep = 0.55, n = 3 } = {}) {
  const Z = d / 2 + over * 0.6, X = w / 2 + over * 0.5, roof = gable(w, d, rise, cols, { y, over, n, thick: 0.05 });
  roof.children.slice(0, -1).forEach(k => { if (rnd() > keep) k.removeFromParent(); });
  roof.children.at(-1).removeFromParent(); // the ridge pole went long ago
  const under = mesh(hull([[-X, y - 0.02, -Z], [X, y - 0.02, -Z], [-X, y - 0.02, Z], [X, y - 0.02, Z], [-X, y + rise - 0.05, 0], [X, y + rise - 0.05, 0]]), C.brown, { paint: 0.1, scale: 6 });
  const rafters = [-1, 1].flatMap(s => [-0.42, -0.14, 0.14, 0.42].map(t => bar([w * t, y + 0.02, s * Z], [w * t, y + rise + 0.03, 0], 0.028, C.woodDark)));
  return group([under, ...rafters, roof]);
}
const weeds = spots => spots.map(([x, z]) => group(ring(4, i => leaf(0.2, 0.06, i % 2 ? C.leaf3 : C.blade, { rise: 0.75, drop: 0, seg: 2 }), x), { p: [x, 0, z] }));
/** Bits of old timber lying about. */
const debris = spots => spots.map(([x, z, a]) => plank(0.46, 0.11, { p: [x, 0.01, z], r: [0, a, 0.03] }));
/** Upright boards on a wall that faces +z, with gaps and odd lengths. */
const boarding = (w, h, z, n, gap = 0) => Array.from({ length: n }, (_, i) => rnd() < gap ? null : box(w / n - 0.018, h * rnd(gap ? 0.8 : 0.97, 1), 0.035, pick([C.wood, C.wood2, C.woodDark]), { p: [-w / 2 + (i + 0.5) * (w / n), 0.02, z], r: [0, 0, gap ? rnd(-0.04, 0.04) : 0], c: 0.008 }));
const crossed = (w, h) => [box(0.05, h, w, C.dark), ...[-1, 1].map(s => box(0.07, 0.07, w * 1.6, s > 0 ? C.wood3 : C.wood, { p: [0.02, h / 2 - 0.03, 0], r: [s * 0.5, 0, 0] }))];

/** One look for each Farmhouse level: a ruin, then a little more house every time. */
function farmhouse(level) {
  if (level < 3) { // what the last owner left behind, then the same shack made weatherproof
    const ruin = level === 1, w = 1.12, d = 0.96, h = 0.52, O = d / 2 + 0.03, X = w / 2 + 0.03, roof = [C.terraDark, C.terra];
    return group([base(w + 0.22, d + 0.24, C.rock2), group([
      walls(w, d, h, 0.46, ruin ? C.woodDark : C.wood2, 1.02), ...boarding(w, h, O - 0.01, 8, ruin ? 0.12 : 0), group(boarding(d, h, X - 0.01, 7, ruin ? 0.12 : 0), { r: [0, PI / 2, 0] }),
      ruin ? brokenGable(w, d * 1.05, 0.46, roof, { y: h, keep: 0.5 }) : gable(w, d * 1.05, 0.46, [...roof, C.wood2], { y: h, n: 3, over: 0.1 }),
      face(ruin ? crossed(0.2, 0.2) : win(0.2, 0.2), 'z', 0.32, 0.2, O + 0.01), face(ruin ? crossed(0.22, 0.2) : win(0.24, 0.2), 'x', 0, 0.2, X + 0.01),
      ruin ? group([face([box(0.05, 0.42, 0.28, C.dark)], 'z', -0.2, 0, O + 0.01), box(0.28, 0.42, 0.045, C.teal, { p: [-0.34, 0, O + 0.12], r: [0, 0.75, 0.1] })]) : face(door(C.teal, 0.42, 0.28), 'z', -0.2, 0, O),
    ], { p: [0, 0.08, 0], r: [0, 0, ruin ? 0.035 : 0] }),
    ruin ? group([box(0.24, 0.5, 0.24, C.terraDark, { paint: 0.14, scale: 9, top: 0.9 }), box(0.13, 0.12, 0.2, C.terra, { p: [-0.05, 0.48, 0] })], { p: [-0.34, 0.62, -0.2], r: [0, 0, 0.09] }) : chimney(-0.32, -0.2, 0.62, 0.5),
    ruin ? debris([[0.62, 0.78, 0.5], [0.78, 0.6, -0.5], [-0.72, 0.62, 1.2], [0.86, -0.3, 1.5]]) : group([barrel({ p: [-0.62, 0, 0.62] }), ...[0, 1, 2].map(i => plank(0.6, 0.12, { p: [0.62, 0.02 + i * 0.05, 0.72] }))]),
    ...weeds(ruin ? [[-0.52, 0.72], [0.3, 0.8], [0.76, 0.2], [0.8, -0.58], [-0.74, 0.3], [-0.1, 0.9]] : [[-0.76, 0.24], [0.8, -0.3]]),
    ruin && ball(0.1, C.rock, { jit: 0.15, p: [-0.3, 0.05, 0.86] })], { s: 1.2 });
  }
  const big = level >= 4, w = big ? 1.72 : 1.42, d = big ? 1.34 : 1.18, h = level >= 8 ? 0.84 : big ? 0.76 : 0.64, rise = big ? 0.66 : 0.56;
  const wall = level >= 8 ? C.white : level >= 5 ? C.cream : C.wood3, roof = level >= 9 ? [C.magenta, C.red] : level >= 7 ? [C.red, C.terra] : [C.terra, C.orange];
  const O = d / 2 + 0.035, X = w / 2 + 0.035, sideX = level >= 4 ? 0.5 : 0.44;
  const k = [base(w + 0.25, d + 0.25), group([walls(w, d, h, rise, wall), gable(w, d * 1.06, rise, roof, { y: h, n: 4 })], { p: [0, 0.1, 0] })];
  const pane = () => [...win(), ...(big ? flowerBox() : [])];
  k.push(face(door(C.teal, 0.52, 0.34), 'z', 0, 0.1, O), face(pane(), 'z', -sideX, 0.36, O), face(pane(), 'z', sideX, 0.36, O), face(win(0.3, 0.26), 'x', 0, 0.34, X));
  const wing = level >= 6;
  if (big) k.push(wing ? face(win(0.15, 0.14, C.yellow), 'x', 0.09, h + 0.27, X + 0.02) : face(win(0.2, 0.2, C.yellow), 'x', 0, 0.94, X + 0.02)); // sits above the wing's roof
  if (level === 3) k.push(box(0.6, 0.07, 0.3, C.woodDark, { p: [0, 0.02, O + 0.14] }), box(0.62, 0.05, 0.26, roof[0], { p: [0, 0.76, O + 0.12], r: [0.35, 0, 0] })); // just a step and a lid over the door
  else k.push(...[-0.46, 0.46].map(x => bar([x, 0.05, O + 0.44], [x, 0.76, O + 0.44], 0.042, level >= 8 ? C.white : C.post)), box(1.12, 0.08, 0.52, C.woodDark, { p: [0, 0.02, O + 0.25] }), ...[0, 1, 2].map(i => box(1.2, 0.05, 0.23, roof[i % 2], { p: [0, 0.88 - i * 0.055, O + 0.08 + i * 0.175], r: [0.3, 0, 0] })), box(0.6, 0.06, 0.2, C.wood2, { p: [0, 0, O + 0.62] }));
  k.push(chimney(-w * 0.28, -0.25, h + 0.35, 0.62));
  if (wing) { // lower than the house, so the window above it can be seen
    const g = [base(0.95, 1.0), group([walls(0.8, 0.85, 0.46, 0.32, wall), gable(0.8, 0.9, 0.32, roof, { y: 0.46, n: 3, over: 0.1 })], { p: [0, 0.1, 0] }), face(win(0.26, 0.2), 'x', 0, 0.24, 0.44), face(win(0.26, 0.2), 'z', 0, 0.24, 0.46)];
    k.push(group(g, { p: [w / 2 + 0.42, 0, 0.06] }));
  }
  if (level >= 7) for (const x of level >= 8 ? [0.45, -0.12] : [0.42]) k.push(group([walls(0.36, 0.3, 0.2, 0.18, wall), gable(0.36, 0.32, 0.18, roof, { y: 0.2, n: 2, over: 0.05, thick: 0.04 }), face(win(0.16, 0.16, C.yellow), 'x', 0, 0.04, 0.19)], { p: [x, h + 0.32, 0.42], r: [0, -PI / 2, 0] })); // attic rooms
  if (level >= 5) { // flowers under the gable window, which move out front once the wing is there
    const [x, z, turn] = level >= 6 ? [w / 2 + 0.44, 0.7, 0] : [w / 2 + 0.24, 0, PI / 2];
    k.push(group([box(0.8, 0.1, 0.2, C.woodDark), box(0.74, 0.03, 0.15, C.soil, { p: [0, 0.085, 0] }), ...[0, 1, 2, 3, 4].map(i => [ball(0.09, C.leaf3, { p: [-0.3 + i * 0.15, 0.14, 0] }), ball(0.06, [C.magenta, C.yellow, C.white, C.pink][i % 4], { d: 0, p: [-0.3 + i * 0.15, 0.23, 0.03] })])], { p: [x, 0, z], r: [0, turn, 0] }));
  }
  if (level >= 9) { // tower, which gets its flag at the very end
    const top = level === 10;
    k.push(group([box(0.62, 1.55, 0.62, C.white, { c: 0.05 }), face(win(0.2, 0.26, C.yellow), 'x', 0, 1.1, 0.32), face(win(0.2, 0.26, C.yellow), 'z', 0, 1.1, 0.32), cyl(0.58, 0.02, 0.62, C.magenta, { p: [0, 1.55, 0], n: 4, r: [0, PI / 4, 0] }),
      top && [box(0.72, 0.06, 0.72, C.gold, { p: [0, 1.5, 0] }), bar([0, 2.1, 0], [0, 2.52, 0], 0.02, C.woodDark), box(0.02, 0.17, 0.32, C.yellow, { p: [0, 2.33, 0.17] })]], { p: [-w / 2 - 0.12, 0, -0.2] }));
  }
  if (level === 10) k.push(...[-0.62, 0.62].map(x => group([lamp()], { p: [x, 0, O + 0.44], s: 0.8 })), ball(0.08, C.gold, { d: 0, p: [w / 2 + 0.16, h + rise + 0.2, 0] }));
  k.push(barrel({ p: [-w / 2 + 0.05, 0, O + 0.25] }), group([bush(C.leaf, big ? C.magenta : null)], { p: [w / 2 - 0.1, 0, O + 0.25], s: 0.8 }));
  return group(k);
}

/** Barn looks: a shed that is falling down, up to the pride of the island. */
function barn(look) {
  if (look < 3) {
    const ruin = look === 1, w = 1.0, d = 0.92, h = 0.46, X = w / 2 + 0.03, O = d / 2 + 0.03;
    return group([group([walls(w, d, h, 0.4, ruin ? C.woodDark : C.wood, 1.02), ...boarding(w, h, O, 8, ruin ? 0.12 : 0), group(boarding(d, h, X, 7, ruin ? 0.1 : 0), { r: [0, PI / 2, 0] }),
      ruin ? brokenGable(w, d * 1.05, 0.4, [C.plum, C.woodDark], { y: h, keep: 0.45 }) : gable(w, d * 1.05, 0.4, [C.plum, C.plum, C.woodDark], { y: h, n: 3, over: 0.1 }),
      group([box(0.05, 0.42, 0.5, C.dark), ...(ruin ? [box(0.05, 0.4, 0.26, C.red, { p: [0.07, 0, 0.32], r: [0.12, 0.5, 0] })] : [-1, 1].map(s => box(0.08, 0.42, 0.24, C.red, { p: [0, 0, s * 0.125] })))], { p: [X + 0.02, 0, 0] })], { p: [0, 0.03, 0], r: [ruin ? -0.04 : 0, 0, 0] }),
    ruin ? debris([[0.42, 0.74, 0.3], [0.8, 0.5, 1.1]]) : mesh(barrelGeo(), C.straw, { p: [0.5, 0.16, 0.7], r: [PI / 2, 0, 0] }), ...weeds(ruin ? [[-0.4, 0.66], [0.1, 0.7], [0.74, -0.34], [0.72, 0.28]] : [[-0.42, 0.64]])], { s: 1.18 });
  }
  const w = 1.45, X = w / 2 * 1.04 + 0.03, grand = look === 5, trim = grand ? C.gold : C.white;
  const prof = [[-0.7, 0], [0.7, 0], [0.74, 0.7], [0.45, 1.12], [0, 1.32], [-0.45, 1.12], [-0.74, 0.7]], g = mesh(hull(prof.flatMap(([z, y]) => [[-w / 2, y, z], [w / 2, y, z]])), look === 3 ? C.terra : C.red, { p: [0, 0.08, 0] });
  const seg = [[0.86, 0.6], [0.47, 1.14], [0, 1.34]], roof = [-1, 1].flatMap(s => [0, 1].map(i => { const [z0, y0] = seg[i], [z1, y1] = seg[i + 1], L = Math.hypot(z1 - z0, y1 - y0); return box(w + 0.24, 0.08, L + 0.06, i ? C.plum : '#9d6a8c', { p: [0, (y0 + y1) / 2 + 0.09, s * (z0 + z1) / 2], r: [s * Math.atan2(y1 - y0, z0 - z1), 0, 0] }); }));
  return group([base(w + 0.2, 1.6), g, ...roof, group([box(0.06, 0.72, 0.8, C.white, { p: [X, 0.1, 0] }), box(0.08, 0.64, 0.7, C.terraDark, { p: [X, 0.1, 0] }), ...[-1, 1].map(s => box(0.1, 0.85, 0.05, C.white, { p: [X, 0.13, s * -0.29], r: [s * 0.74, 0, 0] })), look > 3 && [box(0.06, 0.3, 0.32, C.white, { p: [X, 0.98, 0] }), box(0.08, 0.22, 0.24, C.dark, { p: [X, 1.02, 0] })]]),
    ...(look > 3 ? [-0.4, 0.05, 0.5] : [0.05]).map(x => group(win(0.18, 0.2, C.yellow), { p: [x, 0.36, 0.745], r: [0, -PI / 2, 0] })), ...(look > 3 ? [[0.95, 0.55, 0.16], [0.95, 0.88, 0.14]] : [[0.95, 0.7, 0.14]]).map(([x, z, r]) => mesh(barrelGeo(), C.straw, { p: [x - 0.1, r, z], r: [PI / 2, 0, 0], s: r / 0.16 })),
    grand && [group([box(0.42, 0.34, 0.42, C.white), face(win(0.16, 0.16, C.yellow), 'x', 0, 0.08, 0.215), face(win(0.16, 0.16, C.yellow), 'z', 0, 0.08, 0.215), cyl(0.4, 0.02, 0.3, C.plum, { n: 4, p: [0, 0.34, 0], r: [0, PI / 4, 0] }), bar([0, 0.6, 0], [0, 0.95, 0], 0.018, C.gold), box(0.3, 0.05, 0.03, C.gold, { p: [0, 0.78, 0] }), ball(0.06, C.gold, { d: 0, p: [0.13, 0.86, 0] })], { p: [0, 1.36, 0] }), box(0.1, 0.07, 0.95, trim, { p: [X, 0.84, 0] })]]);
}

/** Silo looks, from a broken crib to a tall one with a gold cap. */
function silo(look) {
  if (look < 3) {
    const ruin = look === 1, N = 11, r = 0.42, H = ruin ? 0.62 : 0.86;
    return group([cyl(0.54, 0.52, 0.1, C.rock2, { n: 10 }), cyl(r - 0.05, r - 0.05, ruin ? 0.34 : H, ruin ? C.brown : C.woodDark, { n: 10, p: [0, 0.08, 0] }), ruin && cyl(r - 0.07, 0.12, 0.1, C.gold, { n: 9, p: [0, 0.4, 0] }),
      ...ring(N, i => ruin && [2, 5, 6].includes(i) ? group([box(0.05, 0.24, 0.21, C.woodDark, { p: [r, 0.08, 0], top: 0.7 })]) : box(0.05, H * (ruin ? rnd(0.75, 1.08) : 1), 0.22, pick([C.wood, C.wood2, C.woodDark]), { p: [r, 0.08, 0], r: [0, 0, ruin ? rnd(-0.08, 0.02) : 0] })),
      ...(ruin ? [0.3] : [0.24, 0.72]).map(y => cyl(r + 0.045, r + 0.045, 0.05, C.terraDark, { n: 11, p: [0, y, 0] })),
      ruin ? group([cyl(0.5, 0.05, 0.3, C.terraDark, { n: 9 })], { p: [0.58, 0.12, 0.42], r: [0.4, 0, -1.15], s: 0.8 }) : cyl(0.56, 0.03, 0.42, C.terra, { n: 10, p: [0, 0.92, 0] }), !ruin && sack(C.gold, { p: [0.5, 0, 0.42], s: 0.8 }),
      ...(ruin ? [...debris([[-0.2, 0.68, 0.4]]), ...weeds([[-0.46, 0.5], [0.12, 0.62], [0.62, -0.2]])] : weeds([[-0.4, 0.52]]))], { s: 1.15 });
  }
  const rows = [3, 5, 6][look - 3], top = 0.1 + rows * 0.29, grand = look === 5, band = grand ? C.gold : C.terra;
  return group([cyl(0.62, 0.6, 0.12, C.rock, { n: 10 }), ...Array.from({ length: rows }, (_, i) => cyl(0.47, 0.47, 0.29, i % 2 ? C.cream : C.white, { n: 10, p: [0, 0.1 + i * 0.29, 0] })), ...Array.from({ length: rows - 1 }, (_, i) => cyl(0.49, 0.49, 0.045, band, { n: 10, p: [0, 0.37 + i * 0.29, 0] })),
    lathe([[0.54, 0], [0.5, 0.1], [0.34, 0.3], [0.12, 0.42], [0, 0.44]], grand ? C.magenta : C.terra, { n: 10, p: [0, top, 0] }), ball(grand ? 0.1 : 0.06, C.gold, { p: [0, top + 0.47, 0], d: 0 }), group(door(C.terraDark, 0.36, 0.26), { p: [0.45, 0.1, 0] }),
    ...[0.2, 0.34].map(z => box(0.03, top - 0.25, 0.03, C.woodDark, { p: [Math.sqrt(0.24 - z * z), 0.12, z] })), ...Array.from({ length: Math.round((top - 0.4) / 0.16) }, (_, i) => box(0.03, 0.025, 0.17, C.woodDark, { p: [0.4, 0.3 + i * 0.16, 0.27], r: [0, -0.6, 0] })),
    sack(C.gold, { p: [0.45, 0, 0.45], s: 0.8 }), grand && sack(C.orange, { p: [0.16, 0, 0.6], s: 0.75 })]);
}
const sail = () => group([0, 1, 2, 3].map(i => group([box(0.045, 1.0, 0.05, C.woodDark), box(0.03, 0.72, 0.24, C.white, { p: [0, 0.24, 0.12] }), ...[0.32, 0.52, 0.72, 0.9].map(y => box(0.05, 0.03, 0.26, C.wood, { p: [0.005, y, 0.12] }))], { r: [(i * PI) / 2, 0, 0] })));
const sack = (col, o) => group([lathe([[0, 0], [0.13, 0], [0.16, 0.12], [0.1, 0.24], [0.045, 0.27], [0.08, 0.33], [0, 0.31]], C.cream, { n: 7 }), ball(0.06, col, { d: 0, p: [0.1, 0.13, 0.08], s: [0.6, 1, 0.6] })], o);
const looks = (name, n, make) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${name}${i + 1}`, () => make(i + 1)]));
const buildings = {
  ...looks('farmhouse', 10, farmhouse), ...looks('barn', 5, barn), ...looks('silo', 5, silo),
  feedMill: () => group([base(1.5, 1.5), cyl(0.62, 0.46, 1.25, C.cream, { n: 9, p: [0, 0.08, 0] }), cyl(0.64, 0.61, 0.16, C.terra, { n: 9, p: [0, 0.08, 0] }), cyl(0.52, 0.5, 0.1, C.woodDark, { n: 9, p: [0, 1.2, 0] }),
    ...[0, 1, 2].map(i => cyl(0.64 - i * 0.2, 0.4 - i * 0.18, 0.25, i % 2 ? C.orange : C.terra, { n: 9, p: [0, 1.3 + i * 0.2, 0], r: [0, i * 0.3, 0] })), ball(0.07, C.gold, { p: [0, 1.97, 0], d: 0 }),
    group([...door(C.leaf2, 0.48, 0.32)], { p: [0.05, 0.1, 0.57], r: [0, -PI / 2, 0] }), group(win(0.2, 0.2), { p: [0.51, 0.72, 0.2], r: [0, -0.35, 0] }),
    bar([0.4, 1.12, -0.05], [0.78, 1.12, -0.05], 0.05, C.woodDark), ball(0.09, C.terraDark, { p: [0.8, 1.12, -0.05] }), group([sail()], { p: [0.74, 1.12, -0.05], r: [0.42, 0, 0] }),
    sack(C.gold, { p: [-0.5, 0.08, 0.6] }), sack(C.leaf3, { p: [-0.25, 0.08, 0.74], s: 0.85 }), sack(C.orange, { p: [0.62, 0.08, 0.56], s: 0.9 })]),
  bakery: () => { const w = 1.45, d = 1.15, O = d / 2 + 0.035; return group([base(w + 0.25, d + 0.35), group([walls(w, d, 0.72, 0.56, C.cream), gable(w, d * 1.06, 0.56, [C.orange, C.gold], { y: 0.72 })], { p: [0, 0.1, 0] }), chimney(-0.42, -0.2, 0.9, 0.85),
    face(door(C.terraDark, 0.52, 0.32), 'z', -0.44, 0.1, O), face(win(0.62, 0.3, C.yellow), 'z', 0.26, 0.24, O), ...Array.from({ length: 6 }, (_, i) => box(0.145, 0.05, 0.36, i % 2 ? C.white : C.red, { p: [-0.1 + i * 0.145, 0.66, O + 0.16], r: [0.42, 0, 0] })),
    face(win(0.28, 0.28), 'x', 0, 0.36, w / 2 + 0.035), group([ball(0.2, C.wood2, { s: [0.55, 0.62, 1.25] }), ...[-1, 0, 1].map(i => box(0.04, 0.03, 0.14, C.cream, { p: [0.095, 0.05, i * 0.13], r: [0.5, 0, 0] }))], { p: [w / 2 + 0.1, 1.0, 0] }),
    box(0.6, 0.06, 0.2, C.wood2, { p: [0.26, 0.2, O + 0.12] }), ...[0, 1, 2].map(i => ball(0.075, i % 2 ? C.gold : C.woodDark, { s: [1.3, 0.8, 0.9], p: [0.08 + i * 0.18, 0.3, O + 0.13] })), barrel({ p: [0.76, 0, 0.62] })]); },
  sugarMill: () => group([base(1.6, 1.5), cyl(0.68, 0.72, 0.74, C.white, { n: 10, p: [0, 0.08, 0] }), ...ring(10, () => box(0.05, 0.74, 0.07, C.pinkDark, { p: [0.68, 0.08, 0] })), ...[0, 1, 2, 3].map(i => cyl(0.9 - i * 0.21, 0.66 - i * 0.2, 0.22, i % 2 ? C.pink : C.magenta, { n: 10, p: [0, 0.8 + i * 0.18, 0], r: [0, i * 0.3, 0] })), ball(0.13, C.white, { p: [0, 1.62, 0] }),
    group(door(C.magenta, 0.48, 0.34), { p: [0, 0.1, 0.68], r: [0, -PI / 2, 0] }), group(win(0.24, 0.24, C.yellow), { p: [0.68, 0.32, 0] }),
    group([box(0.5, 0.3, 0.34, C.woodDark), bar([-0.15, 0.36, -0.2], [-0.15, 0.36, 0.2], 0.09, C.metal, { n: 8 }), bar([0.12, 0.36, -0.2], [0.12, 0.36, 0.2], 0.09, C.metal, { n: 8 })], { p: [-0.58, 0, 0.72], r: [0, 0.3, 0] }),
    group([0, 1, 2, 3, 4].map(i => group([F.cane(0.62)], { p: [(i % 3) * 0.08, 0.05 + Math.floor(i / 3) * 0.08, 0], r: [PI / 2, 0, 0] })), { p: [0.72, 0.03, 0.3] })]),
  dairy: () => { const w = 1.4, d = 1.15, O = d / 2 + 0.035; const churn = o => group([lathe([[0, 0], [0.11, 0], [0.12, 0.22], [0.065, 0.3], [0.085, 0.36], [0, 0.38]], C.metal, { n: 8 })], o); return group([base(w + 0.25, d + 0.35), group([walls(w, d, 0.66, 0.6, C.white), gable(w, d * 1.06, 0.6, [C.blue, C.blueDark], { y: 0.66 })], { p: [0, 0.1, 0] }),
    face(door(C.blueDark, 0.54, 0.5), 'z', 0.05, 0.1, O), face(win(0.2, 0.2), 'z', -0.46, 0.38, O), face(win(0.2, 0.2), 'z', 0.52, 0.38, O), face(win(0.28, 0.26), 'x', 0, 0.36, w / 2 + 0.035),
    ...[[0.3, 0.5, 0.2], [-0.25, 0.62, 0.17], [0.05, 0.85, 0.13]].map(([a, y, r]) => ball(r, C.dark, { p: [w / 2 + 0.0, y, a], s: [0.12, 0.8, 1], jit: 0.2 })), churn({ p: [0.72, 0, 0.72] }), churn({ p: [0.5, 0, 0.86], s: 0.85 }), churn({ p: [-0.62, 0, 0.8], s: 1.05 }), group([cyl(0.26, 0.2, 0.18, C.metal, { n: 8 })], { p: [0, 1.32, 0] })]); },
  site: () => group([base(1.6, 1.5, C.rock2), ...[[-0.62, -0.55], [0.62, -0.55], [-0.62, 0.55], [0.62, 0.55]].map(([x, z]) => bar([x, 0, z], [x, 1.25, z], 0.045, C.post)), ...[0.55, 1.1].flatMap(y => [bar([-0.7, y, 0.55], [0.7, y, 0.55], 0.03, C.wood2), bar([0.62, y, -0.63], [0.62, y, 0.63], 0.03, C.wood2), bar([-0.7, y, -0.55], [0.7, y, -0.55], 0.03, C.wood2), bar([-0.62, y, -0.63], [-0.62, y, 0.63], 0.03, C.wood2)]), bar([-0.6, 0.1, 0.57], [0.6, 1.08, 0.57], 0.025, C.wood3), box(0.9, 0.4, 0.8, C.cream, { p: [-0.1, 0.08, -0.05] }), ...[0, 1, 2].map(i => plank(0.75, 0.16, { p: [0.1, 0.56, -0.36 + i * 0.2] })), ...[0, 1, 2, 3].map(i => plank(0.8, 0.13, { p: [0.15, 0.04 + Math.floor(i / 2) * 0.055, 0.84 + (i % 2) * 0.15] })), cone(-0.68, 0.86), cone(0.86, 0.45)]),
  lot: () => group([...[[-0.7, -0.62], [0.7, -0.62], [-0.7, 0.62], [0.7, 0.62]].map(([x, z]) => bar([x, 0, z], [x, 0.26, z], 0.04, C.post)), ...[[[-0.7, -0.62], [0.7, -0.62]], [[-0.7, 0.62], [0.7, 0.62]], [[-0.7, -0.62], [-0.7, 0.62]], [[0.7, -0.62], [0.7, 0.62]]].map(([a, b]) => bar([a[0], 0.2, a[1]], [b[0], 0.2, b[1]], 0.014, C.white)), bar([0, 0, 0], [0, 0.6, 0], 0.045, C.post), box(0.6, 0.36, 0.06, C.wood3, { p: [0.03, 0.38, 0.05], r: [0, 0.35, 0.05] }), group([box(0.24, 0.07, 0.02, C.terraDark, { p: [0, -0.035, 0] }), box(0.07, 0.24, 0.02, C.terraDark, { p: [0, -0.12, 0] })], { p: [0.06, 0.57, 0.09], r: [0, 0.35, 0.05] })]),
  board: () => group([...[-0.42, 0.42].map(z => bar([0, 0, z], [0, 1.0, z], 0.05, C.post)), box(0.07, 0.66, 1.0, C.woodDark, { p: [0, 0.32, 0] }), box(0.09, 0.56, 0.9, C.wood3, { p: [0, 0.37, 0] }), ...[[-0.27, 0.52, 0.08], [0.02, 0.45, -0.06], [0.28, 0.54, 0.05]].map(([z, y, a], i) => group([box(0.02, 0.3, 0.22, [C.white, C.cream, C.white][i]), box(0.03, 0.06, 0.06, [C.red, C.teal, C.magenta][i], { p: [0.005, 0.25, 0] }), box(0.026, 0.03, 0.15, C.woodDark, { p: [0, 0.16, 0] }), box(0.026, 0.03, 0.11, C.woodDark, { p: [0, 0.1, 0] })], { p: [0.05, y, z], r: [a, 0, 0] })), ...[-1, 1].map(s => box(0.34, 0.06, 1.2, s > 0 ? C.terra : C.red, { p: [s * 0.12, 1.02, 0], r: [0, 0, -s * 0.6] }))]),
};
function cone(x, z) { return group([box(0.2, 0.03, 0.2, C.orange), cyl(0.075, 0.015, 0.24, C.orange, { p: [0, 0.03, 0], n: 7 }), cyl(0.058, 0.042, 0.06, C.white, { p: [0, 0.11, 0], n: 7 })], { p: [x, 0, z] }); }
function barrelGeo() { return cyl(0.16, 0.16, 0.28, C.straw, { n: 9 }).geometry; }

// ---------- pens: back half sits behind the animals, front half before them ----------
const fence = (a, b, n) => { const k = [], P = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; for (let i = 0; i <= n; i++) { const [x, z] = P(i / n); k.push(box(0.09, 0.42 + rnd(0, 0.05), 0.09, C.post, { p: [x, 0, z] })); } for (const y of [0.14, 0.3]) for (let i = 0; i < n; i++) { const A = P(i / n), B = P((i + 1) / n); k.push(bar([A[0], y + rnd(-0.015, 0.015), A[1]], [B[0], y + rnd(-0.015, 0.015), B[1]], 0.028, pick([C.wood, C.wood3]))); } return k; };
const R = 1.32;
const penBack = () => [...fence([-R, -R], [R, -R], 4), ...fence([-R, R], [-R, -R], 4)];
const penFront = () => group([...fence([-R, R], [R, R], 4), ...fence([R, -R], [R, R], 4)]);
const trough = (fill, o) => group([box(0.6, 0.16, 0.26, C.woodDark), box(0.5, 0.03, 0.18, fill, { p: [0, 0.145, 0] })], o);
const pens = {
  henBack: () => group([...penBack(), group([...[[-0.35, -0.3], [0.35, -0.3], [-0.35, 0.3], [0.35, 0.3]].map(([x, z]) => bar([x, 0, z], [x, 0.3, z], 0.04, C.post)), group([walls(0.85, 0.75, 0.42, 0.34, C.yellow), gable(0.85, 0.8, 0.34, [C.red, C.terra], { y: 0.42, n: 3, over: 0.09, thick: 0.055 })], { p: [0, 0.28, 0] }), cyl(0.13, 0.13, 0.03, C.dark, { p: [0.05, 0.5, 0.375], r: [PI / 2, 0, 0], n: 8 }), box(0.18, 0.03, 0.62, C.wood2, { p: [0.05, 0.13, 0.62], r: [0.52, 0, 0] })], { p: [-0.65, 0, -0.65] }), ...spread(5, 0.25, (x, z) => ball(0.09, C.straw, { d: 0, s: [1.3, 0.4, 1], p: [x + 0.7, 0.03, z - 0.85] }))]),
  henFront: penFront,
  cowBack: () => group([...penBack(), group([...[[-0.55, -0.3], [0.55, -0.3], [-0.55, 0.35], [0.55, 0.35]].map(([x, z]) => bar([x, 0, z], [x, z < 0 ? 0.95 : 0.75, z], 0.05, C.post)), ...[0, 1, 2, 3].map(i => box(1.35, 0.06, 0.28, i % 2 ? C.blue : C.blueDark, { p: [0, 0.98 - i * 0.07, -0.35 + i * 0.24], r: [0.3, 0, 0] })), trough(C.straw, { p: [0, 0, -0.05] })], { p: [-0.55, 0, -0.8] })]),
  cowFront: penFront,
  pigBack: () => group([...penBack(), mesh(hull(Array.from({ length: 14 }, (_, i) => [Math.cos(i * 0.45) * (0.62 + rnd(0, 0.12)), i % 2 ? 0.02 : 0, Math.sin(i * 0.45) * (0.45 + rnd(0, 0.1))])), C.soil, { p: [0.3, 0, 0.35] }), group([walls(0.8, 0.7, 0.36, 0.3, C.wood2), gable(0.8, 0.74, 0.3, [C.leaf, C.leaf2], { y: 0.36, n: 3, over: 0.09, thick: 0.055 }), box(0.32, 0.3, 0.05, C.dark, { p: [0, 0, 0.35] })], { p: [-0.7, 0, -0.7] }), trough(C.orange, { p: [0.55, 0, -0.95] })]),
  pigFront: penFront,
};

// ---------- animals, facing +x ----------
const eye = (x, y, z, r = 0.024) => ball(r, C.dark, { d: 0, p: [x, y, z] });
const animals = {
  hen: () => group([ball(0.17, C.white, { s: [1.15, 1, 0.92], p: [0, 0.22, 0] }), ball(0.11, C.white, { p: [0.13, 0.38, 0] }), ...[-0.4, 0, 0.4].map(a => leaf(0.2, 0.11, C.cream, { rise: 0.5, drop: -0.1, seg: 2, p: [-0.12, 0.24, 0], r: [0, PI + a, 0.4] })), cyl(0.04, 0, 0.1, C.orange, { n: 4, p: [0.22, 0.37, 0], r: [0, 0, -PI / 2] }), ...[0.1, 0.15, 0.2].map((x, i) => ball(0.04, C.red, { d: 0, p: [x - 0.02, 0.49 + (i === 1 ? 0.02 : 0), 0] })), ball(0.03, C.red, { d: 0, p: [0.22, 0.31, 0] }), eye(0.2, 0.41, 0.065), eye(0.2, 0.41, -0.065), ...[-1, 1].map(s => ball(0.1, C.cream, { s: [1.1, 0.7, 0.4], p: [-0.02, 0.23, s * 0.15] })), ...[-0.05, 0.05].map(z => bar([0, 0, z], [0, 0.1, z], 0.015, C.orange))]),
  cow: () => group([box(0.62, 0.36, 0.36, C.white, { c: 0.09, p: [0, 0.2, 0] }), ...[[-0.21, -0.12], [0.21, -0.12], [-0.21, 0.12], [0.21, 0.12]].map(([x, z]) => box(0.1, 0.24, 0.1, C.white, { p: [x, 0, z] })), ...[[-0.21, -0.12], [0.21, -0.12], [-0.21, 0.12], [0.21, 0.12]].map(([x, z]) => box(0.11, 0.07, 0.11, C.dark, { p: [x, 0, z] })), ball(0.14, C.dark, { s: [1.1, 0.9, 0.3], p: [-0.12, 0.42, 0.165], jit: 0.2 }), ball(0.11, C.dark, { s: [1, 0.35, 1], p: [0.08, 0.545, -0.02], jit: 0.2 }), ball(0.1, C.dark, { s: [0.9, 1, 0.3], p: [0.16, 0.34, 0.17], jit: 0.2 }),
    group([box(0.24, 0.28, 0.26, C.white, { c: 0.06, p: [0, -0.1, 0] }), box(0.13, 0.15, 0.24, C.pink, { c: 0.04, p: [0.13, -0.11, 0] }), eye(0.125, 0.08, 0.07, 0.028), eye(0.125, 0.08, -0.07, 0.028), ...[-1, 1].map(s => [cyl(0.03, 0.008, 0.11, C.cream, { n: 5, p: [0, 0.15, s * 0.09], r: [s * 0.4, 0, 0] }), ball(0.06, C.dark, { s: [0.6, 0.6, 1.3], d: 0, p: [-0.03, 0.1, s * 0.18] })]), eye(0.2, -0.02, 0.05, 0.016), eye(0.2, -0.02, -0.05, 0.016)], { p: [0.4, 0.52, 0] }), bar([-0.32, 0.5, 0], [-0.4, 0.26, 0.03], 0.018, C.white), ball(0.04, C.dark, { d: 0, p: [-0.4, 0.24, 0.03] }), ball(0.08, C.pink, { p: [-0.1, 0.2, 0] })]),
  pig: () => group([ball(0.24, C.pink, { s: [1.3, 0.95, 1], p: [0, 0.29, 0] }), ball(0.17, C.pink, { p: [0.28, 0.36, 0] }), cyl(0.075, 0.07, 0.09, C.pinkDark, { n: 8, p: [0.4, 0.33, 0], r: [0, 0, -PI / 2] }), eye(0.492, 0.345, 0.028, 0.013), eye(0.492, 0.345, -0.028, 0.013), eye(0.41, 0.43, 0.08), eye(0.41, 0.43, -0.08), ...[-1, 1].map(s => mesh(hull([[0, 0, 0], [0.09, 0.0, s * 0.07], [0, 0.0, s * 0.12], [0.05, 0.13, s * 0.08]]), C.pinkDark, { p: [0.24, 0.48, 0] })), ...[[-0.17, -0.12], [0.17, -0.12], [-0.17, 0.12], [0.17, 0.12]].map(([x, z]) => cyl(0.05, 0.06, 0.14, C.pinkDark, { n: 6, p: [x, 0, z] })), bar([-0.3, 0.34, 0], [-0.38, 0.4, 0.04], 0.016, C.pinkDark), bar([-0.38, 0.4, 0.04], [-0.35, 0.46, -0.01], 0.014, C.pinkDark)]),
};

// ---------- truck, facing +z ----------
const truck = () => group([
  ...[[-0.24, 0.42], [0.24, 0.42], [-0.24, -0.38], [0.24, -0.38]].map(([x, z]) => group([cyl(0.14, 0.14, 0.1, C.dark, { n: 9 }), cyl(0.07, 0.07, 0.12, C.cream, { n: 7, p: [0, -0.01, 0] })], { p: [x - 0.05, 0.14, z], r: [0, 0, -PI / 2] })),
  box(0.5, 0.1, 1.25, C.dark, { p: [0, 0.14, 0] }), box(0.54, 0.26, 0.3, C.teal, { c: 0.06, p: [0, 0.2, 0.5] }), box(0.54, 0.52, 0.34, C.teal, { c: 0.06, top: 0.92, p: [0, 0.2, 0.2] }), box(0.42, 0.2, 0.05, C.blue, { p: [0, 0.45, 0.355] }), ...[-1, 1].map(s => box(0.04, 0.18, 0.2, C.blue, { p: [s * 0.255, 0.45, 0.2] })), box(0.46, 0.05, 0.36, C.white, { p: [0, 0.71, 0.2] }), ...[-1, 1].map(s => ball(0.05, C.yellow, { d: 0, p: [s * 0.18, 0.34, 0.66] })), box(0.56, 0.07, 0.06, C.white, { p: [0, 0.18, 0.66] }),
  box(0.58, 0.05, 0.72, C.wood2, { p: [0, 0.24, -0.35] }), ...[-1, 1].flatMap(s => [0.29, 0.39].map(y => box(0.035, 0.085, 0.72, y > 0.3 ? C.wood3 : C.wood, { p: [s * 0.28, y, -0.35] }))), ...[0.29, 0.39].map(y => box(0.58, 0.085, 0.035, C.wood, { p: [0, y, -0.7] }))]);
const cargo = () => group([[-0.13, -0.2], [0.13, -0.22], [-0.12, -0.5], [0.13, -0.5]].map(([x, z], i) => [box(0.24, 0.2, 0.24, i % 2 ? C.wood3 : C.woodDark, { p: [x, 0.29, z] }), group([[F.pineapple, F.fruit, F.mango, F.tomato][i](0.85)], { p: [x, 0.53, z] })]));

// ---------- icons ----------
const SMOOTH = { d: 2, paint: 0.02 }; // food reads better with soft, rounded shapes
/** A tin loaf with a puffy top. The near end is cut, so the crumb shows. */
const loaf = (crust, top, crumb) => {
  const side = (k, x) => [[-0.2, 0], [0.2, 0], [0.21, 0.24], [0.27, 0.3], [0.26, 0.4], [0.16, 0.5], [0, 0.53], [-0.16, 0.5], [-0.26, 0.4], [-0.27, 0.3], [-0.21, 0.24]].map(([z, y]) => [x, y * k + (1 - k) * 0.2, z * k]);
  const part = (f, x0, x1, col, k = 1) => mesh(hull([...side(k, x0).filter(f), ...side(k, x1).filter(f)]), col, { paint: 0.02 });
  const low = p => p[1] < 0.31, high = p => p[1] > 0.23;
  const slice = (x, r) => group([part(low, -0.045, 0.045, crust), part(high, -0.045, 0.045, top), part(low, 0.045, 0.055, crumb, 0.84), part(high, 0.045, 0.055, crumb, 0.84)], { p: [x, 0, 0], r: [0, 0, r] });
  return group([part(low, -0.42, 0.2, crust), part(high, -0.44, 0.2, top), part(low, 0.2, 0.21, crumb, 0.84), part(high, 0.2, 0.21, crumb, 0.84), slice(0.31, -0.13), slice(0.46, -0.3)]);
};
/** A stalk of plump grains in pairs, with a grain and whiskers at the tip. */
const wheatEar = () => group([bar([0, 0, 0], [0, 0.62, 0], 0.017, C.gold), ...[0, 1, 2, 3].flatMap(i => [-1, 1].map(s => ball(0.066, (i + (s > 0)) % 2 ? C.yellow : C.gold, { d: 1, paint: 0, s: [0.68, 1.35, 0.8], p: [s * 0.055, 0.5 + i * 0.105, 0.01], r: [0, 0, -s * 0.5] }))),
  ball(0.062, C.yellow, { paint: 0, s: [0.7, 1.45, 0.8], p: [0, 0.95, 0] }), ...[-0.22, 0, 0.22].map(a => bar([0, 0.94, 0], [Math.sin(a) * 0.28, 1.2, 0], 0.009, C.gold, { r1: 0.002 }))]);
/** One husk leaf: wraps the cob at the bottom, then peels away to a point. */
const husk = (len, wrap, peel, color) => {
  const N = 9, M = 4, at = (i, j) => { const t = i / N, e = (j / M) * 2 - 1, r = 0.07 + 0.145 * Math.sin(Math.min(1, t * 6) * PI / 2) + peel * Math.max(0, t - 0.4) ** 1.5, a = e * wrap * (1 - t ** 2.2); return [Math.cos(a) * r, len * (t - 0.16 * peel * t ** 3), Math.sin(a) * r * (1 + t * 0.2)]; };
  const v = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const [a, b, c, d] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]; v.push(...a, ...b, ...c, ...a, ...c, ...d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  return mesh(g, color, { paint: 0.02 });
};
/** Straight rows of kernels that close to a point, held in peeled husk. */
const cornCob = () => {
  const H = 1.04, r = t => 0.17 * (t < 0.5 ? 0.92 + 0.16 * t : Math.sqrt(Math.max(0, 1 - ((t - 0.5) / 0.52) ** 2.6))), rows = 15, round = 12;
  return group([lathe([0.1, 0.15, 0.3, 0.5, 0.7, 0.85, 0.95, 1].map(t => [Math.max(0, r(t) - 0.012), t * H]), C.gold, { n: 12, paint: 0 }),
    ...Array.from({ length: rows }, (_, j) => { const t = 0.12 + (j / (rows - 1)) * 0.85, R = r(t), k = Math.max(0.42, R / 0.17); return ring(round, i => ball(0.047, i % 4 === 1 ? C.gold : C.yellow, { d: 1, paint: 0, s: [0.62, 0.82, 0.98 * k], p: [R, t * H, 0] })); }),
    ball(0.045, C.yellow, { d: 1, paint: 0, p: [0, H * 0.99, 0] }),
    ...[[0.15, 0.86, 1.05, 0.95, C.leaf3], [-1.75, 0.9, 1.05, 0.95, C.leaf], [1.7, 0.95, 1.0, 0.6, C.leaf2], [3.0, 0.9, 1.0, 0.6, C.leaf], [-0.75, 0.5, 1.0, 0.4, C.leaf3]].map(([a, l, w, q, c]) => group([husk(l, w, q, c)], { r: [0, a, 0] })), cyl(0.05, 0.075, 0.16, C.leaf3, { p: [0, -0.13, 0], n: 8 })]);
};
const bigPine = () => group([lathe([[0, 0], [0.2, 0.02], [0.27, 0.16], [0.28, 0.34], [0.23, 0.52], [0, 0.6]], C.gold, { n: 12 }), ...[0.08, 0.18, 0.28, 0.38, 0.48].map((y, j) => ring(9, i => ball(0.052, (i + j) % 3 ? C.yellow : C.orange, { d: 0, paint: 0, s: [0.6, 1, 1], p: [[0.235, 0.268, 0.276, 0.262, 0.232][j], y, 0] }), (j % 2) * 0.35)),
  ...ring(6, i => leaf(0.36, 0.13, i % 2 ? C.leaf : C.leaf2, { rise: 0.5, drop: 0.1, seg: 3, p: [0, 0.56, 0] })), ...ring(4, i => leaf(0.34, 0.15, i % 2 ? C.leaf3 : C.leaf, { rise: 0.95, drop: -0.35, seg: 3, p: [0, 0.6, 0] }), 0.4)]);
const cake = (body, icing, bits) => group([cyl(0.38, 0.38, 0.05, C.white, { n: 12 }), cyl(0.3, 0.3, 0.13, body, { n: 11, p: [0, 0.05, 0] }), cyl(0.31, 0.31, 0.04, icing, { n: 11, p: [0, 0.17, 0] }), cyl(0.3, 0.29, 0.12, body, { n: 11, p: [0, 0.21, 0] }), cyl(0.32, 0.29, 0.07, icing, { n: 11, p: [0, 0.32, 0] }), group(bits, { p: [0, 0.39, 0] })]);
const jar = (fill, lid) => group([lathe([[0, 0], [0.2, 0], [0.23, 0.08], [0.23, 0.32], [0.16, 0.42], [0, 0.42]], fill, { n: 9 }), cyl(0.18, 0.18, 0.09, lid, { n: 9, p: [0, 0.42, 0] }), cyl(0.234, 0.234, 0.15, C.white, { n: 9, p: [0, 0.12, 0] })]);
const feedSack = (bits) => group([lathe([[0, 0], [0.26, 0], [0.32, 0.2], [0.27, 0.42], [0.31, 0.5], [0.24, 0.46]], C.cream, { n: 8 }), cyl(0.26, 0.26, 0.03, C.straw, { n: 8, p: [0, 0.42, 0] }), group(bits, { p: [0, 0.46, 0] })]);
const star = (r, color, th = 0.16) => mesh((() => { const p = [], t = []; for (let i = 0; i < 10; i++) { const a = PI / 2 + (i * PI) / 5, q = i % 2 ? r * 0.52 : r; p.push([Math.cos(a) * q, Math.sin(a) * q]); } for (let i = 0; i < 10; i++) { const a = p[i], b = p[(i + 1) % 10]; t.push(0, 0, th, a[0], a[1], 0.03, b[0], b[1], 0.03, a[0], a[1], 0.03, a[0], a[1], -0.05, b[0], b[1], -0.05, a[0], a[1], 0.03, b[0], b[1], -0.05, b[0], b[1], 0.03); } const g = hull([[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]]); g.deleteAttribute('normal'); g.setAttribute('position', new g.attributes.position.constructor(new Float32Array(t), 3)); return g; })(), color, { p: [0, 0.35, 0], r: [-0.3, PI / 4 + 0.35, 0], paint: 0 });
const icons = {
  wheat: () => group([...[-0.46, 0.46, -0.24, 0.24, 0].map((a, i) => group([group([wheatEar()], { p: [0, -0.24, 0] }), bar([0, -0.24, 0], [0, -0.52, 0], 0.017, C.gold)], { r: [0, 0, -a], p: [0, 0.3, i * 0.045] })), box(0.27, 0.1, 0.24, C.red, { p: [0, 0.27, 0.09] })], { r: [0, PI / 4, 0] }),
  corn: () => group([group([cornCob()], { r: [0, 0, -0.42] })], { r: [0, PI / 4, 0] }),
  carrot: () => group([group([lathe([[0, -0.78], [0.05, -0.66], [0.14, -0.3], [0.19, -0.04], [0.15, 0.05], [0, 0.07]], C.orange, { n: 10, paint: 0.02 }), ...[[-0.1, 0.4], [-0.24, 1.5], [-0.36, 0.8], [-0.5, 1.2]].map(([y, a]) => group([box(0.02, 0.022, 0.13, C.terra, { p: [0.18 + y * 0.18, y, 0] })], { r: [0, -a, 0] })), ...ring(5, i => leaf(0.46, 0.18, i % 2 ? C.leaf3 : C.leaf, { rise: 0.72, drop: -0.05, seg: 3, p: [0, 0.04, 0] }))], { r: [0, 0, -0.6] })], { r: [0, PI / 4, 0] }),
  tomato: () => F.tomato(2.4), pineapple: bigPine,
  sugarcane: () => group([-0.14, 0, 0.14].map((x, i) => group([F.cane(0.65, 1.5, i % 2 ? '#d3cc55' : C.lime), ...ring(4, () => leaf(0.3, 0.09, C.leaf, { rise: 0.6, drop: 0.4, p: [0, 0.96, 0] }), i)], { p: [x, 0, i * 0.06], r: [0, 0, -x * 0.8] })).concat(box(0.44, 0.09, 0.22, C.red, { p: [0, 0.4, 0.06] })), { r: [0, PI / 4, 0] }),
  chickenFeed: () => feedSack(spread(9, 0.2, (x, z) => ball(0.05, C.yellow, { d: 0, p: [x, 0, z] }))), cowFeed: () => feedSack([...spread(5, 0.18, (x, z) => ball(0.055, C.leaf3, { d: 0, p: [x, 0, z] })), group([F.corn(0.9)], { r: [0, 0, 0.5] })]), pigFeed: () => feedSack([group([F.carrot(1)], { p: [-0.05, 0.1, 0.05], r: [0, 0, 0.5] }), group([F.carrot(1)], { p: [0.1, 0.08, -0.05], r: [0, 0, -0.5] })]),
  egg: () => group([...ring(14, i => bar([0.2, 0.05 + (i % 3) * 0.035, -0.13], [0.36, 0.1 + (i % 3) * 0.05, 0.14], 0.034, i % 2 ? C.straw : C.gold, { n: 5 })), cyl(0.3, 0.32, 0.1, C.straw, { n: 12 }), ...[[-0.12, 0.05, C.white, 0.2], [0.14, -0.06, C.wood3, -0.24], [0.06, 0.17, C.cream, 0.05]].map(([x, z, col, a]) => ball(0.15, col, { ...SMOOTH, s: [0.95, 1.28, 0.95], p: [x, 0.25, z], r: [a * 0.5, 0, -a] }))]), milk: () => group([lathe([[0, 0], [0.19, 0], [0.2, 0.36], [0.09, 0.52], [0.09, 0.62], [0, 0.62]], C.white, { n: 9 }), cyl(0.11, 0.1, 0.07, C.blue, { n: 9, p: [0, 0.6, 0] }), cyl(0.203, 0.205, 0.14, C.blue, { n: 9, p: [0, 0.12, 0] })]),
  truffle: () => group([ball(0.26, C.brown, { d: 2, jit: 0.07, p: [-0.08, 0.22, -0.08], paint: 0.14, scale: 12 }), group([mesh(hull(Array.from({ length: 24 }, (_, i) => { const a = (i / 12) * PI * 2, r = i < 12 ? 0.23 : 0.17; return [i < 12 ? 0 : -0.12, Math.sin(a) * r, Math.cos(a) * r]; })), C.brown), cyl(0.2, 0.2, 0.02, C.cream, { n: 12, r: [0, 0, -PI / 2] }), ...[[0.1, 0.03, 0.045], [0.02, -0.09, 0.05], [-0.09, 0.05, 0.05], [0.03, 0.1, 0.032], [-0.1, -0.07, 0.03], [-0.01, 0.0, 0.026]].map(([y, z, r], i) => ball(r, C.brown, { d: 1, paint: 0, s: [0.3, 1, 1.5], p: [0.02, y, z], r: [i, 0, 0] }))], { p: [0.3, 0.2, 0.2], r: [0, -0.7, 0.35] })]),
  bread: () => loaf(C.woodDark, C.terra, C.white), cornbread: () => group([cyl(0.5, 0.52, 0.05, C.white, { n: 14 }), ...[[-0.05, 0.05, 0, 0.1], [0.04, 0.27, -0.02, -0.25]].map(([x, y, z, a]) => group([box(0.52, 0.17, 0.5, C.yellow, { c: 0.035, paint: 0.09, scale: 11 }), box(0.53, 0.06, 0.51, C.woodDark, { c: 0.025, p: [0, 0.165, 0] }), ...[[-0.14, 0.255], [0.02, 0.26], [0.17, 0.255]].map(([q, o]) => ball(0.03, C.orange, { d: 0, p: [q, 0.09, o] })), ...[-0.12, 0.1].map(q => ball(0.03, C.orange, { d: 0, p: [0.265, 0.08, q] }))], { p: [x, y, z], r: [0, a, 0] })), box(0.2, 0.075, 0.18, C.white, { p: [0.04, 0.49, -0.02], r: [0, 0.3, 0], c: 0.02 })]),
  carrotCake: () => cake(C.orange, C.white, [group([F.carrot(0.9)], { p: [0, 0.2, 0] })]), pineappleCake: () => cake(C.gold, C.cream, [group([F.pineapple(0.75)])]), tomatoTart: () => group([cyl(0.33, 0.42, 0.16, C.wood2, { n: 12 }), cyl(0.36, 0.36, 0.02, C.red, { n: 12, p: [0, 0.15, 0] }), ...spread(7, 0.27, (x, z) => ball(0.08, i2(x) ? C.red : C.cream, { s: [1, 0.5, 1], p: [x, 0.19, z] })), leaf(0.18, 0.1, C.leaf, { p: [0, 0.22, 0], seg: 2 })]),
  sugar: () => { const cube = (x, y, z, a) => box(0.24, 0.24, 0.24, C.white, { p: [x, y, z], r: [0, a, 0], c: 0.03, paint: 0.02 }); return group([lathe([[0, 0], [0.3, 0], [0.34, 0.05], [0.5, 0.13], [0.48, 0.16], [0, 0.08]], C.magenta, { n: 14, paint: 0.02 }), cube(-0.17, 0.09, 0.1, 0.2), cube(0.15, 0.09, 0.17, -0.3), cube(0.05, 0.09, -0.17, 0.5), cube(0.01, 0.33, 0.05, 0.75)]); }, syrup: () => jar(C.orange, C.red),
  cream: () => group([lathe([[0, 0], [0.18, 0], [0.26, 0.24], [0.22, 0.25]], C.blue, { n: 9 }), ball(0.2, C.white, { s: [1, 0.6, 1], p: [0, 0.27, 0] }), ball(0.13, C.white, { s: [1, 0.7, 1], p: [0, 0.38, 0] }), cyl(0.06, 0, 0.12, C.white, { p: [0, 0.44, 0], n: 6 })]), butter: () => group([box(0.6, 0.05, 0.42, C.blue), box(0.42, 0.2, 0.26, C.yellow, { p: [-0.03, 0.05, 0] }), box(0.05, 0.19, 0.26, C.gold, { p: [0.24, 0.05, 0], r: [0, 0, -0.4] })]),
  cheese: () => group([mesh(hull([[-0.32, 0, 0.2], [-0.32, 0.26, 0.2], [0.32, 0, 0.26], [0.32, 0.26, 0.26], [0.18, 0, -0.34], [0.18, 0.26, -0.34]]), C.yellow), ...[[0, 0.15, 0.235, 0.05], [0.2, 0.08, 0.25, 0.035], [-0.18, 0.08, 0.215, 0.035]].map(([x, y, z, r]) => ball(r, C.gold, { p: [x, y, z], s: [1, 1, 0.3] })), ball(0.05, C.gold, { p: [0.12, 0.26, 0], s: [1, 0.3, 1] })]),
  coin: () => group([cyl(0.36, 0.36, 0.1, C.gold, { n: 14 }), cyl(0.28, 0.28, 0.025, C.yellow, { n: 14, p: [0, 0.095, 0] }), group([F.wheatHead(1.1)], { p: [0, 0.13, 0.15], r: [-PI / 2, 0, 0] })], { r: [PI / 2 - 0.35, 0, -0.5], p: [0, 0.4, 0] }),
  gem: () => mesh(hull([...Array.from({ length: 6 }, (_, i) => [Math.cos(i * PI / 3) * 0.34, 0.36, Math.sin(i * PI / 3) * 0.34]), ...Array.from({ length: 6 }, (_, i) => [Math.cos(i * PI / 3 + 0.5) * 0.2, 0.52, Math.sin(i * PI / 3 + 0.5) * 0.2]), [0, 0, 0]]), C.magenta, { paint: 0 }),
  xp: () => star(0.4, C.yellow), builder: () => group([group([bar([0, 0, 0], [0, 0.62, 0], 0.045, C.wood2, { n: 7 }), box(0.42, 0.2, 0.2, C.metal, { p: [0.03, 0.55, 0], c: 0.04 }), box(0.06, 0.22, 0.22, C.plum, { p: [0.0, 0.54, 0] })], { r: [0, 0.5, -0.5] })]),
  build: () => group([group([walls(0.6, 0.5, 0.3, 0.26, C.cream), gable(0.6, 0.53, 0.26, [C.red, C.terra], { y: 0.3, n: 3, over: 0.08, thick: 0.05 })]), box(0.16, 0.24, 0.05, C.teal, { p: [0, 0, 0.26] })]),
  barnIcon: () => buildings.barn4(), siloIcon: () => buildings.silo4(), ...Object.fromEntries([...Object.keys(buildings).filter(b => /^(farmhouse|barn|silo)/.test(b)), 'feedMill', 'bakery', 'sugarMill', 'dairy'].map(b => [b, () => buildings[b]()])), hen: () => animals.hen(), cow: () => animals.cow(), pig: () => animals.pig(), orders: () => group([truck(), cargo()], { r: [0, 0.5, 0] }),
};
function i2(x) { return Math.round(x * 100) % 2 === 0; }

const boat = () => group([mesh(hull([[-0.3, 0.3, -0.45], [0.3, 0.3, -0.45], [-0.34, 0.3, 0.2], [0.34, 0.3, 0.2], [0, 0.34, 0.66], [-0.2, 0, -0.4], [0.2, 0, -0.4], [-0.2, 0, 0.2], [0.2, 0, 0.2], [0, 0.02, 0.5]]), C.wood2), mesh(hull([[-0.23, 0.305, -0.38], [0.23, 0.305, -0.38], [-0.26, 0.305, 0.17], [0.26, 0.305, 0.17], [0, 0.335, 0.52]]), C.brown), box(0.54, 0.05, 0.14, C.wood3, { p: [0, 0.29, -0.2] }), box(0.54, 0.05, 0.14, C.wood3, { p: [0, 0.29, 0.14] })], { p: [0, -0.1, 0] });

// ---------- pieces the player lays or places ----------
const leafy = (cols, bits) => group([bar([0, 0, 0], [0.03, 0.62, 0], 0.1, C.trunk2, { r1: 0.07, n: 7 }), bar([0.02, 0.4, 0], [0.2, 0.68, 0.06], 0.045, C.trunk2),
  ...[[0, 1.02, 0, 0.42], [0.28, 0.84, 0.1, 0.29], [-0.26, 0.86, 0.12, 0.3], [0.04, 0.82, 0.3, 0.27], [0.05, 1.32, 0.02, 0.27]].map(([x, y, z, r], i) => ball(r, cols[i % cols.length], { jit: 0.1, p: [x, y, z] })),
  bits && [[0.3, 1.12, 0.26], [-0.05, 1.05, 0.42], [0.45, 0.9, 0.22], [-0.3, 1.0, 0.36], [0.2, 1.4, 0.2], [0.12, 0.76, 0.52], [0.4, 1.28, 0.02], [-0.1, 1.42, 0.22]].map(p => ball(0.055, bits, { d: 0, p }))]);
const boards = along => group([0, 1, 2, 3].map(k => { const o = -0.375 + k * 0.25, j = rnd(-0.03, 0.03); return plank(rnd(1.0, 1.08), 0.215, { p: along === 'x' ? [o, 0, j] : [j, 0, o], r: [0, (along === 'x' ? PI / 2 : 0) + rnd(-0.035, 0.035), 0] }); }));
const flags = () => group([[-0.27, -0.25, 0.25], [0.2, -0.29, 0.22], [0.31, 0.12, 0.2], [-0.05, 0.05, 0.22], [-0.33, 0.22, 0.17], [0.08, 0.36, 0.17], [0.41, -0.42, 0.09], [-0.12, 0.42, 0.09], [-0.42, -0.02, 0.08], [0.36, 0.41, 0.12]].map(([x, z, r]) => {
  const n = 6 + Math.floor(rnd(0, 2)), off = rnd(0, 2), k = Array.from({ length: n }, () => rnd(0.85, 1.12));
  const at = (q, y) => k.map((v, i) => [Math.cos(off + (i / n) * PI * 2) * r * v * q, y, Math.sin(off + (i / n) * PI * 2) * r * v * q]);
  return mesh(hull([...at(1.06, 0), ...at(1.06, 0.035), ...at(0.9, 0.055)]), pick([C.rock, '#cbb294', '#d9c6a0']), { p: [x, 0, z], paint: 0.06 });
}));
// Steps climb 0.56 to the terrace behind the cell, towards -x or -z.
const steps = turn => group([0, 1, 2, 3].map(k => box(0.27, 0.14 * (4 - k) - 0.02, 0.96, pick([C.wood, C.wood2, C.wood3]), { p: [-0.375 + k * 0.25, 0, 0], c: 0.02 })), { r: [0, turn, 0] });
const PLACED = {
  flowers: () => group([box(0.8, 0.12, 0.6, C.woodDark), box(0.7, 0.03, 0.5, C.soil, { p: [0, 0.11, 0] }), ...spread(11, 0.33, (x, z, i) => [bar([x, 0.12, z * 0.7], [x, 0.26 + (i % 3) * 0.03, z * 0.7], 0.013, C.leaf3), ball(0.07, [C.magenta, C.yellow, C.pink, C.white][i % 4], { d: 0, p: [x, 0.3 + (i % 3) * 0.03, z * 0.7] }), leaf(0.13, 0.07, C.leaf, { seg: 2, p: [x, 0.14, z * 0.7], r: [0, i, 0] })])]),
  scarecrow: () => group([bar([0, 0, 0], [0, 1.0, 0], 0.035, C.post), bar([-0.36, 0.68, 0], [0.36, 0.68, 0], 0.03, C.post), box(0.34, 0.36, 0.2, C.blue, { p: [0, 0.4, 0], top: 0.85 }), ...[-1, 1].map(s => [box(0.2, 0.13, 0.15, C.blue, { p: [s * 0.25, 0.62, 0] }), ball(0.07, C.straw, { d: 0, p: [s * 0.38, 0.68, 0] })]), box(0.12, 0.12, 0.03, C.yellow, { p: [0.06, 0.46, 0.1] }), ball(0.16, C.straw, { p: [0, 0.94, 0] }), cyl(0.27, 0.25, 0.035, C.terra, { n: 9, p: [0, 1.03, 0] }), cyl(0.15, 0.09, 0.17, C.terra, { n: 8, p: [0, 1.06, 0] }), ...[-0.05, 0.05].map(z => ball(0.022, C.dark, { d: 0, p: [0.145, 0.95, z] })), ...ring(6, () => leaf(0.14, 0.05, C.straw, { seg: 2, drop: 0.8, p: [0.1, 0.4, 0] }))], { r: [0, -0.6, 0] }),
  well: () => group([cyl(0.36, 0.34, 0.32, C.rock, { n: 10, paint: 0.1, scale: 9 }), cyl(0.38, 0.38, 0.06, C.rock2, { n: 10, p: [0, 0.32, 0] }), cyl(0.27, 0.27, 0.02, C.blue, { n: 10, p: [0, 0.37, 0] }), ...[-0.32, 0.32].map(x => bar([x, 0.3, 0], [x, 0.95, 0], 0.035, C.post)), bar([-0.36, 0.72, 0], [0.36, 0.72, 0], 0.03, C.woodDark), box(0.13, 0.13, 0.13, C.wood2, { p: [0.02, 0.48, 0], top: 1.15 }), gable(0.62, 0.5, 0.24, [C.red, C.terra], { y: 0.92, n: 2, over: 0.08, thick: 0.05 })]),
};
/** The same building facing the other way. Swapping x and z keeps the door and windows in view and leaves the light alone. */
const flip = f => () => { const o = group([f()], { r: [0, PI / 2, 0] }); return group([o], { s: [1, 1, -1] }); };
const facing = (f, turn) => () => group([f()], { r: [0, turn, 0] });
const laden = () => group([truck(), cargo()]);
export const PATHS = {
  path_plank_x1: () => boards('x'), path_plank_x2: () => boards('x'), path_plank_z1: () => boards('z'), path_plank_z2: () => boards('z'),
  path_stone_1: flags, path_stone_2: () => group([flags()], { r: [0, PI / 2, 0] }), path_stone_3: () => group([flags()], { r: [0, PI, 0] }),
  steps_x: () => steps(0), steps_z: () => steps(-PI / 2),
};

// ---------- fitting things to the grid ----------
/** Squares along each side that a sprite may cover, or 0 if it isn't tied to the grid. */
export const squares = name => {
  if (name.endsWith('_t')) return squares(name.slice(0, -2));
  const id = name.replace(/(\d+|Back|Front)$/, '');
  if (name === 'site3') return 3;
  if (/^(path|steps|truck|laden)_/.test(name) || ['boat', 'cloud1', 'cloud2', 'hen', 'cow', 'pig', 'board', 'lot'].includes(name)) return 0;
  return name in buildings || name in pens ? sizeOf(id) : 1;
};
/** Ground a model covers: [min x, min z, max x, max z] of everything within a quarter of a unit of the floor. */
export function footprint(o) {
  const b = [Infinity, Infinity, -Infinity, -Infinity], v = new THREE.Vector3();
  o.updateMatrixWorld(true);
  o.traverse(m => {
    const at = m.isMesh && m.geometry.attributes.position;
    for (let i = 0; at && i < at.count; i++) {
      v.fromBufferAttribute(at, i).applyMatrix4(m.matrixWorld);
      if (v.y < 0.25) { b[0] = Math.min(b[0], v.x); b[1] = Math.min(b[1], v.z); b[2] = Math.max(b[2], v.x); b[3] = Math.max(b[3], v.z); }
    }
  });
  return b;
}
const GROW = { silo3: 1.2, silo4: 1.3, silo5: 1.36 }; // these looked lost on their plots
/** Centre a model on its squares and shrink it if it would spill over the edge. */
const fit = (name, make) => () => {
  const o = make(), [x0, z0, x1, z1] = footprint(o), s = Math.min(GROW[name.replace('_t', '')] ?? 1, (squares(name) - 0.08) / Math.max(x1 - x0, z1 - z0));
  return group([o], { s, p: [(-s * (x0 + x1)) / 2, 0, (-s * (z0 + z1)) / 2] });
};

const raw = {
  tree1: () => leafy([C.leaf, C.leaf3, C.leaf2]), tree2: () => leafy([C.pink, '#f7b3ae', C.pinkDark], C.white), ...PLACED, ...PATHS,
  palm1: () => palm(1.55, 0.35, 0.6), palm2: () => palm(1.1, 0.22, 3.6), palm3: () => palm(1.9, 0.5, -1.1),
  rock1: () => group([rock(0.4, 0.42, C.rock), group([rock(0.2, 0.2, C.rock2)], { p: [0.38, 0, 0.22] })]), rock2: () => group([rock(0.46, 0.34, C.rock2)]),
  bush1: () => bush(C.leaf, C.magenta), bush2: () => bush(C.leaf2, C.yellow),
  potSprout: () => inPot(sprout(1.5)), potPineapple: () => inPot(...ring(6, i => leaf(0.3, 0.12, i % 2 ? C.leaf : C.leaf2, { rise: 0.3, drop: 0.4 })), group([F.pineapple(1.05)], { p: [0, 0.08, 0] })),
  potMango: () => inPot(bar([0, 0, 0], [0.03, 0.42, 0], 0.045, C.trunk), group(ring(5, i => leaf(0.42, 0.24, i % 2 ? C.leaf : C.leaf2, { rise: 0.2, drop: 0.45 })), { p: [0.03, 0.4, 0] }), group([F.mango(0.8)], { p: [0.14, 0.24, 0.12] }), group([F.mango(0.7)], { p: [-0.1, 0.28, 0.15] })),
  bench: () => group([...[-0.34, 0.34].map(x => [box(0.08, 0.2, 0.32, C.woodDark, { p: [x, 0, 0] }), box(0.08, 0.5, 0.07, C.post, { p: [x, 0, -0.17] })]), ...[-0.09, 0.03, 0.15].map(z => plank(0.9, 0.11, { p: [0, 0.2, z] })), ...[0.3, 0.42].map(y => box(0.9, 0.09, 0.04, C.wood, { p: [0, y, -0.14] }))]),
  crates: () => group([crate([F.pineapple, F.fruit, F.mango].map((f, i) => group([f(0.8)], { p: [-0.13 + i * 0.13, 0.02, (i % 2) * 0.05 - 0.02] }))), group([crate([0, 1, 2, 3].map(i => group([F.tomato(0.7)], { p: [-0.12 + (i % 2) * 0.2, 0.02, -0.06 + Math.floor(i / 2) * 0.12] })))], { p: [0.12, 0, 0.42], r: [0, 0.25, 0] })]),
  bed, ...Object.fromEntries(Object.entries(crops).map(([k, f]) => [`crop_${k}`, f])), ...buildings, ...pens, ...animals,
  ...Object.fromEntries([['s', 0], ['n', PI], ['e', PI / 2], ['w', -PI / 2]].flatMap(([k, a]) => [[`truck_${k}`, facing(truck, a)], [`laden_${k}`, facing(laden, a)]])), boat, lamp,
  site3: () => group([buildings.site()], { s: 1.45 }),
};
const cloud = puffs => group(puffs.map(([x, y, z, r]) => ball(r, C.white, { d: 2, jit: 0.02, s: [1, 0.72, 1], p: [x, y + r * 0.5, z], paint: 0 })));
Object.assign(raw, {
  cloud1: () => cloud([[0, 0, 0, 0.95], [0.95, 0, -0.75, 0.72], [-0.85, 0, 0.85, 0.78], [1.55, 0, -1.4, 0.45], [-1.5, 0, 1.4, 0.48], [0.6, 0, 0.55, 0.62]]),
  cloud2: () => cloud([[0.3, 0, -0.3, 0.8], [-0.6, 0, 0.5, 0.68], [1.0, 0, -0.95, 0.46], [-1.2, 0, 1.1, 0.4]]),
});
// Everything that can be turned round gets a second picture, name_t. The front fence of a pen is the same either way.
for (const k of [...Object.keys(buildings).filter(b => b !== 'site' && b !== 'lot'), 'henBack', 'cowBack', 'pigBack', 'bench', 'flowers', 'scarecrow', 'well', 'crates']) raw[`${k}_t`] = flip(raw[k]);
/** Up in the air, so they throw no shadow on the ground. */
export const AIRBORNE = ['cloud1', 'cloud2'];
export const SPRITES = Object.fromEntries(Object.entries(raw).map(([k, f]) => [k, squares(k) ? fit(k, f) : f]));
const spade = () => group([bar([0, 0.3, 0], [0, 0.95, 0], 0.035, C.wood2, { n: 7 }), box(0.22, 0.05, 0.07, C.woodDark, { p: [0, 0.93, 0] }), mesh(hull([[-0.15, 0.34, 0.03], [0.15, 0.34, 0.03], [-0.14, 0.12, 0.03], [0.14, 0.12, 0.03], [0, 0, 0.02], [-0.15, 0.34, -0.03], [0.15, 0.34, -0.03], [0, 0, -0.02]]), C.metal)], { r: [0, PI / 4, 0] });
const axe = () => group([group([bar([0, 0, 0], [0, 0.8, 0], 0.04, C.wood2, { n: 7 }), mesh(hull([[0, 0.78, 0.04], [0, 0.52, 0.04], [0, 0.78, -0.04], [0, 0.52, -0.04], [0.3, 0.86, 0], [0.34, 0.65, 0], [0.3, 0.44, 0]]), C.metal), box(0.09, 0.28, 0.1, C.red, { p: [0, 0.51, 0] })], { r: [0, 0, -0.4] })], { r: [0, PI / 4, 0] });
const scythe = () => group([group([bar([0, 0, 0], [0.05, 1.05, 0], 0.035, C.wood2, { n: 7 }), bar([0.02, 0.55, 0], [-0.17, 0.6, 0], 0.03, C.woodDark, { n: 6 }), box(0.09, 0.12, 0.09, C.magenta, { p: [0.05, 0.96, 0] }),
  ...[0, 1, 2, 3, 4].map(i => {
    const edge = (t, r, z) => { const a = -0.1 + t * 0.34; return [0.05 + Math.sin(a) * r, 0.42 + Math.cos(a) * r, z]; }, w = t => 0.17 * (1 - t / 5.3);
    return mesh(hull([i, i + 1].flatMap(t => [edge(t, 0.62, 0.022), edge(t, 0.62, -0.022), edge(t, 0.62 - w(t), 0.008), edge(t, 0.62 - w(t), -0.008)])), C.metal, { paint: 0 }); })], { r: [0, 0, 0.25] })], { r: [0, PI / 4, 0] });
const pickaxe = () => group([group([bar([0, 0, 0], [0, 0.92, 0], 0.042, C.wood2, { n: 7 }), ...[-1, 1].flatMap(s => [[0, 0.05, 0.2, 0.86], [0.2, 0.045, 0.36, 0.78], [0.36, 0.035, 0.5, 0.64]].map(([x, w, x1, y1], i) => { const y = [0.88, 0.86, 0.78][i], w1 = [0.045, 0.035, 0.006][i]; return mesh(hull([[s * x, y + 0.06 - i * 0.012, w], [s * x, y - 0.06 + i * 0.012, w], [s * x, y + 0.06 - i * 0.012, -w], [s * x, y - 0.06 + i * 0.012, -w], [s * x1, y1 + w1, w1], [s * x1, y1 - w1, w1], [s * x1, y1 + w1, -w1], [s * x1, y1 - w1, -w1]]), C.metal, { paint: 0 }); })), box(0.13, 0.17, 0.13, C.teal, { p: [0, 0.8, 0] })], { r: [0, 0, -0.35] })], { r: [0, PI / 4, 0] });
const lock = () => group([group([...Array.from({ length: 8 }, (_, i) => { const at = k => { const a = (k / 8) * PI; return [Math.cos(a) * 0.2, 0.62 + Math.sin(a) * 0.22, 0]; }; return bar(at(i), at(i + 1), 0.055, C.metal, { n: 7, paint: 0 }); }), ...[-1, 1].map(s => bar([s * 0.2, 0.4, 0], [s * 0.2, 0.63, 0], 0.055, C.metal, { n: 7, paint: 0 })), box(0.68, 0.52, 0.26, C.gold, { c: 0.05, paint: 0.02 }), cyl(0.075, 0.075, 0.03, C.dark, { n: 10, p: [0, 0.3, 0.125], r: [PI / 2, 0, 0], paint: 0 }), box(0.065, 0.17, 0.03, C.dark, { p: [0, 0.12, 0.13], c: 0.005, paint: 0 })], { r: [-0.1, 0, 0] })], { r: [0, PI / 4, 0] });
/** A clipboard with a job ticked off. */
const tasks = () => group([group([box(0.72, 0.94, 0.07, C.wood2, { c: 0.03 }), box(0.58, 0.74, 0.03, C.white, { p: [0, 0.07, 0.04], c: 0.01, paint: 0 }), box(0.3, 0.11, 0.09, C.magenta, { p: [0, 0.83, 0.04], c: 0.025 }), ...[0.6, 0.38, 0.16].flatMap((y, i) => [box(0.12, 0.12, 0.02, i ? C.cream : C.leaf3, { p: [-0.18, y, 0.055], c: 0.005, paint: 0 }), box(i === 2 ? 0.2 : 0.3, 0.05, 0.02, C.brown, { p: [i === 2 ? 0.03 : 0.08, y + 0.035, 0.055], c: 0.005, paint: 0 })])], { r: [-0.12, 0, -0.06] })], { r: [0, PI / 4, 0] });
const basket = () => group([lathe([[0, 0], [0.3, 0], [0.42, 0.32], [0.37, 0.32], [0.27, 0.06], [0, 0.06]], C.wood2, { n: 12 }), ...[0.1, 0.2].map(y => lathe([[0.31 + y * 0.35, y], [0.34 + y * 0.35, y + 0.025], [0.31 + y * 0.35, y + 0.05]], C.woodDark, { n: 12 })), lathe([[0.4, 0.29], [0.45, 0.32], [0.4, 0.36], [0.36, 0.32]], C.wood3, { n: 12 }),
  ...Array.from({ length: 8 }, (_, i) => { const at = k => { const a = (k / 8) * PI; return [Math.cos(a) * 0.4, 0.33 + Math.sin(a) * 0.42, 0]; }; return bar(at(i), at(i + 1), 0.03, C.woodDark, { n: 6 }); }), ball(0.3, C.straw, { s: [1, 0.3, 1], p: [0, 0.24, 0] })], { r: [0, 0.6, 0] });
const deed = () => group([mesh(hull([[-0.5, 0, -0.5], [0.5, 0, -0.5], [-0.5, 0, 0.5], [0.5, 0, 0.5], [-0.46, 0.2, -0.46], [0.46, 0.2, -0.46], [-0.46, 0.2, 0.46], [0.46, 0.2, 0.46]]), C.sand), box(0.8, 0.05, 0.8, C.grass, { p: [0, 0.19, 0] }), bar([0, 0.2, 0], [0, 0.95, 0], 0.03, C.post), box(0.36, 0.24, 0.03, C.magenta, { p: [0.19, 0.68, 0] })]);
Object.assign(icons, { move: () => group([group([buildings.barn4()], { s: 0.5, p: [0, 0.16, 0] }), box(1.0, 0.08, 1.0, C.leaf3)]), plank: () => boards('z'), stone: flags, plot: () => group([bed(), ...[-0.24, 0, 0.24].flatMap(x => [-0.24, 0, 0.24].map(z => group([sprout(0.8)], { p: [x, Y, z] })))]), spade, axe, pickaxe, tasks, lock, scythe, basket, land: deed, flowers: PLACED.flowers });
for (const k of ['potSprout', 'bush1', 'bush2', 'bench', 'crates', 'lamp', 'potPineapple', 'potMango', 'palm1', 'palm2', 'palm3', 'tree1', 'tree2', 'scarecrow', 'well', 'rock1', 'rock2']) icons[k] = () => SPRITES[k]();
export const ICONS = icons;
export { barrelGeo, base, chimney, crate, door, F, face, gable, lamp, plank, rock, walls, win };
