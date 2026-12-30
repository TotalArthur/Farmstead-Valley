// The city across the water. Its place is fixed in layout.json, far enough west that the farm island can grow north, east and south.
import { C, THREE, ball, bar, box, cyl, group, lathe, mesh, pick, rnd, setSeed } from './kit.js';
import { crate, F, face, gable, barrelGeo, ICONS, lamp, rock, walls, win, door } from './models.js';
import { boardwalk, contour, extrude, field, shapes, world } from './ground.js';

const awning = (w, col) => Array.from({ length: 6 }, (_, i) => box(w / 6 - 0.004, 0.045, 0.34, i % 2 ? C.white : col, { p: [-w / 2 + (i + 0.5) * (w / 6), 0, 0.14], r: [0.4, 0, 0] }));
/** A narrow town house, with a shop at street level if `shop` is a colour. Windows face the two sides we can see. */
function house(w, d, floors, wall, roof, shop) {
  const h = floors * 0.62 + 0.12, O = d / 2 + 0.03, X = w / 2 + 0.03, k = [box(w + 0.14, 0.12, d + 0.14, C.rock), box(w, h, d, wall, { c: 0.02, paint: 0.03, scale: 2.6 }), box(w + 0.08, 0.06, d + 0.08, C.white, { p: [0, h - 0.04, 0] })];
  k.push(group([walls(w, d, 0.02, 0.5, wall, 1), gable(w, d, 0.5, roof, { n: 3, over: 0.1, thick: 0.055 })], { p: [0, h, 0] }));
  const across = w > 1.35 ? [-0.42, 0, 0.42] : [-0.28, 0.28];
  for (let f = 0; f < floors; f++) {
    const y = 0.24 + f * 0.62;
    if (f || !shop) across.forEach((a, i) => k.push(face(f || i ? win(0.2, 0.26, rnd() < 0.25 ? C.yellow : C.blue) : door(C.teal, 0.42, 0.26), 'z', a, f || i ? y : 0.1, O)));
    [-0.24, 0.24].forEach(a => k.push(face(win(0.18, 0.26, rnd() < 0.25 ? C.yellow : C.blue), 'x', a * d, y, X)));
  }
  if (shop) k.push(face(door(shop, 0.42, 0.26), 'z', -w / 2 + 0.26, 0.1, O), face(win(w - 0.66, 0.28, C.yellow), 'z', 0.2, 0.2, O), group(awning(w, shop), { p: [0, 0.68, O] }), box(w * 0.6, 0.15, 0.05, shop, { p: [0, 0.78, O] }));
  return group(k);
}
const clockTower = () => group([box(1.12, 0.16, 1.12, C.rock), box(0.9, 2.5, 0.9, C.cream, { top: 0.94, paint: 0.04 }), box(1.0, 0.1, 1.0, C.terra, { p: [0, 1.62, 0] }), box(1.02, 0.12, 1.02, C.terra, { p: [0, 2.46, 0] }), face(door(C.blueDark, 0.56, 0.36), 'z', 0, 0.12, 0.46), ...['x', 'z'].flatMap(s => [face(win(0.2, 0.32), s, 0, 1.02, 0.46), face([cyl(0.27, 0.27, 0.05, C.woodDark, { n: 14, r: [0, 0, -Math.PI / 2] }), cyl(0.22, 0.22, 0.07, C.white, { n: 14, r: [0, 0, -Math.PI / 2] }), box(0.02, 0.17, 0.03, C.dark, { p: [0.08, 0, 0] }), box(0.02, 0.03, 0.13, C.dark, { p: [0.08, -0.015, -0.055] })], s, 0, 2.08, 0.43)]),
  cyl(0.76, 0.03, 0.85, C.blueDark, { n: 4, p: [0, 2.58, 0], r: [0, Math.PI / 4, 0] }), ball(0.08, C.gold, { d: 0, p: [0, 3.46, 0] })]);
const lighthouse = () => group([cyl(0.6, 0.56, 0.2, C.rock, { n: 11 }), ...[0, 1, 2, 3].map(i => cyl(0.42 - i * 0.04, 0.38 - i * 0.04, 0.5, i % 2 ? C.white : C.red, { n: 12, p: [0, 0.2 + i * 0.5, 0] })), cyl(0.38, 0.38, 0.07, C.woodDark, { n: 12, p: [0, 2.2, 0] }), cyl(0.2, 0.2, 0.3, C.yellow, { n: 10, p: [0, 2.27, 0] }), cyl(0.31, 0.03, 0.28, C.red, { n: 11, p: [0, 2.57, 0] }), ball(0.05, C.gold, { d: 0, p: [0, 2.88, 0] }), group(door(C.terraDark, 0.4, 0.24), { p: [0, 0.2, 0.4], r: [0, -Math.PI / 2, 0] })]);
const stall = (col, goods) => group([...[[-0.45, -0.3], [0.45, -0.3], [-0.45, 0.3], [0.45, 0.3]].map(([x, z]) => bar([x, 0, z], [x, 0.78, z], 0.03, C.post)), box(1.0, 0.34, 0.5, C.wood2, { p: [0, 0, 0.05] }), ...goods.map((f, i) => group([f(0.75)], { p: [-0.33 + i * 0.22, 0.38, 0.14] })), group(awning(1.1, col), { p: [0, 0.86, 0.06] }), group(awning(1.1, col), { p: [0, 0.86, -0.06], r: [0, Math.PI, 0] })]);
const fountain = () => group([cyl(0.62, 0.6, 0.22, C.rock, { n: 12 }), cyl(0.5, 0.5, 0.02, C.blue, { n: 12, p: [0, 0.215, 0] }), cyl(0.1, 0.08, 0.5, C.rock2, { n: 8, p: [0, 0.1, 0] }), lathe([[0, 0], [0.26, 0.1], [0.28, 0.14], [0, 0.12]], C.rock, { n: 11, p: [0, 0.55, 0] }), ball(0.1, C.blue, { p: [0, 0.74, 0] })]);

/** Everything past `split` stands in front of the harbour road, so it is drawn again on top of the truck. */
export function buildCity(layout, frontOnly = false) {
  setSeed(77);
  const { x: X0, z: Z0, map, bridge } = layout.city, [, G] = layout.heights, H = map.length, W = map[0].length, at = (i, j) => map[j]?.[i], road = world.road.x, back = [], front = [];
  const put = (o, x, z, turn = 0, s = 1) => (x > road + 1 ? front : back).push(group([o], { p: [x, G, z], r: [0, turn, 0], s }));

  const foam = new THREE.MeshBasicMaterial({ color: '#66e6b8', side: THREE.DoubleSide, toneMapped: false });
  const ground = [], land = field((i, j) => !!at(i, j) && at(i, j) !== '.', 0.54, 0.26);
  const edge = new THREE.ShapeGeometry(shapes(contour(land, 0.085, W, H))); edge.rotateX(Math.PI / 2); edge.translate(0, 0.005, 0);
  ground.push(new THREE.Mesh(edge, foam), extrude(contour(land, 0, W, H), 0, G, C.sand, { paint: 0.05, scale: 2.4 }));
  const lawn = field((i, j) => at(i, j) === 'g', 0.8, 0.34, 0.42), cut = iso => contour(lawn, iso, W, H).filter(l => l.length > 12);
  ground.push(extrude(cut(-0.35), G - 0.02, G + 0.02, C.grassRim, { bevel: 0, paint: 0 }), extrude(cut(-0.39), G - 0.02, G + 0.035, C.grass, { bevel: 0, paint: 0.02, scale: 1.5, checker: C.grassDark }));
  map.forEach((row, j) => [...row].forEach((c, i) => {
    if (c !== 'r') return;
    ground.push(box(1.02, 0.03, 1.02, C.rock2, { p: [i + 0.5, G, j + 0.5], c: 0.004 }));
    for (const [a, b] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) ground.push(box(rnd(0.42, 0.47), 0.05, rnd(0.42, 0.47), pick([C.rock, '#cbb294', '#d9c6a0']), { p: [i + a, G, j + b], c: 0.02, paint: 0.05 }));
  }));
  back.push(group(ground, { p: [X0, 0, Z0] }));
  for (let j = bridge[0]; j < bridge[1]; j++) back.push(group(boardwalk(road, j, G - 0.02, true, foam)));

  const homes = [ // x, z, width, depth, floors, wall, roof, shop
    [5.6, 43.2, 1.3, 1.2, 2, C.pink, [C.terra, C.orange]], [10.6, 43.3, 1.5, 1.25, 3, C.yellow, [C.terra, C.red], C.teal], [14.5, 43.2, 1.5, 1.25, 2, C.blue, [C.terra, C.orange], C.magenta], [16.6, 43.2, 1.35, 1.25, 3, C.white, [C.blue, C.blueDark], C.blueDark],
    [5.5, 47.2, 1.4, 1.3, 3, C.white, [C.magenta, C.red], C.red], [7.5, 47.2, 1.5, 1.3, 2, C.lime, [C.terra, C.orange], C.orange], [14.6, 47.2, 1.5, 1.3, 3, C.pink, [C.plum, '#9d6a8c'], C.teal], [16.6, 47.2, 1.4, 1.3, 2, C.yellow, [C.terra, C.red], C.magenta], [18.5, 47.2, 1.4, 1.3, 3, C.cream, [C.terra, C.orange], C.blueDark],
    [5.4, 50.6, 1.4, 1.2, 2, C.blue, [C.red, C.terra]], [7.6, 50.6, 1.5, 1.2, 3, C.cream, [C.terra, C.orange]], [10.4, 50.6, 1.5, 1.2, 2, C.pink, [C.blue, C.blueDark]], [14.6, 50.6, 1.5, 1.2, 2, C.white, [C.terra, C.orange]], [16.8, 50.6, 1.5, 1.2, 2, C.lime, [C.magenta, C.red]],
  ];
  for (const [x, z, w, d, floors, wall, roof, shop] of homes) put(house(w, d, floors, wall, roof, shop), x, z);
  put(clockTower(), 10.4, 47.1); put(lighthouse(), 19.4, 42.4); put(fountain(), 8.1, 43.4);
  put(stall(C.red, [F.tomato, F.mango, F.tomato, F.fruit]), 18.6, 44.1); put(stall(C.teal, [F.pineapple, F.fruit, F.mango, F.pineapple]), 15.4, 44.5, 0, 0.8);
  for (const [n, x, z, s] of [['tree1', 7.2, 42.5, 0.8], ['tree2', 9.1, 42.4, 0.8], ['palm1', 4.7, 41.9, 0.9], ['palm2', 13.6, 41.7, 1], ['palm1', 17.9, 41.7, 0.9], ['bush1', 7.2, 44.3, 0.9], ['bush2', 9.0, 44.3, 0.9], ['tree1', 12.0, 47.9, 0], ['palm2', 19.9, 46.3, 1], ['tree2', 9.0, 48.2, 0.7]]) if (s) put(ICONS[n](), x, z, 0, s);
  for (const [x, z] of [[11.75, 41.9], [13.25, 41.9], [11.75, 44.75], [13.25, 44.75], [11.75, 46.4], [13.25, 46.4], [17.6, 46.3]]) put(lamp(), x, z);
  for (const [x, z, a] of [[14.3, 41.7, 0.2], [14.9, 41.8, -0.2], [10.3, 41.8, 0.1]]) put(crate([F.fruit, F.mango, F.tomato].map((f, i) => group([f(0.8)], { p: [-0.13 + i * 0.13, 0.02, 0] }))), x, z, a, 1.1);
  for (const [x, z] of [[9.7, 41.7], [9.35, 41.85]]) put(mesh(barrelGeo(), C.wood2), x, z);
  for (const [x, z, r] of [[21.4, 45.2, 0.5], [3.1, 44.6, 0.45]]) back.push(group([rock(r, r * 0.55, C.rock2)], { p: [x, -0.02, z] }));
  return group(frontOnly ? front : [...back, ...front]);
}
