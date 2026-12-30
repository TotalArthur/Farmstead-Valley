// Runs inside headless Chromium. window.art.* is called by render.mjs.
import { LIGHT, SHADOW, THREE, setSeed } from './kit.js';
import { AIRBORNE, footprint, ICONS, PATHS, SPRITES, squares } from './models.js';
import { buildCity } from './city.js';
import { buildGround, world } from './ground.js';
import layout from '../../src/game/layout.json';

const SS = 2, S = layout.tileW / Math.SQRT2; // px per world unit
const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.setClearColor(0, 0);

function stage(object, { w, h, cx = 0, cy = 0, target = [0, 0, 0], reach, map = 2048, scale = S, tint = SHADOW, light = LIGHT, ss = SS }) {
  const scene = new THREE.Scene();
  scene.add(object, new THREE.AmbientLight(new THREE.Color(...tint), Math.PI));
  const sun = new THREE.DirectionalLight(new THREE.Color(...tint.map(v => 1 - v)), Math.PI);
  sun.position.set(...target).addScaledVector(light, 40); sun.target.position.set(...target);
  sun.castShadow = true; sun.shadow.mapSize.set(map, map); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.012; sun.shadow.radius = 1;
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 80 });
  scene.add(sun, sun.target);
  const cam = new THREE.OrthographicCamera(-w / 2 / scale + cx / scale, w / 2 / scale + cx / scale, h / 2 / scale + cy / scale, -h / 2 / scale + cy / scale, 0.1, 200);
  const t = new THREE.Vector3(...target);
  cam.position.copy(t).add(new THREE.Vector3(0.8 / Math.SQRT2, 0.6, 0.8 / Math.SQRT2).multiplyScalar(80)); cam.lookAt(t);
  renderer.setSize(w * ss, h * ss, false);
  const gl = renderer.getContext(); // browsers quietly shrink huge canvases, which would crop the picture
  if (gl.drawingBufferWidth < Math.floor(w * ss) || gl.drawingBufferHeight < Math.floor(h * ss)) throw new Error(`canvas capped at ${gl.drawingBufferWidth}x${gl.drawingBufferHeight}, lower ss`);
  return { scene, cam };
}
const shot = ({ scene, cam }) => { renderer.render(scene, cam); return renderer.domElement.toDataURL('image/png'); };
const shadowOnly = object => object.traverse(o => { if (o.isMesh) { o.material = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }); } });
const floor = () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 1 })); m.receiveShadow = true; return m; };

const SOFT = [0.8, 0.71, 0.76], GENTLE = ['hen', 'cow', 'pig']; // gentler shade for faces and icons
const FRONT = new THREE.Vector3(0.75, 0.85, 0.12).normalize();
const SIZE = 900;
window.art = {
  sprites: Object.keys(SPRITES), flat: [...Object.keys(PATHS), ...AIRBORNE], icons: Object.keys(ICONS), size: SIZE, ss: SS,
  /** Anything that covers ground outside its own squares. */
  spills: () => Object.keys(SPRITES).filter(squares).flatMap(n => {
    setSeed(n.length * 31 + n.charCodeAt(0));
    const half = squares(n) / 2, b = footprint(SPRITES[n]());
    return Math.max(-b[0], -b[1], b[2], b[3]) > half ? [`${n} covers ${b.map(v => v.toFixed(2))}, limit ${half}`] : [];
  }),
  sprite(name) { setSeed(name.length * 31 + name.charCodeAt(0)); return shot(stage(SPRITES[name](), { w: SIZE, h: SIZE, cy: 150, reach: 3.4, tint: AIRBORNE.includes(name) ? [0.93, 0.87, 0.89] : GENTLE.includes(name) ? SOFT : SHADOW })); },
  shadow(name) {
    setSeed(name.length * 31 + name.charCodeAt(0));
    const o = SPRITES[name](); shadowOnly(o);
    const g = new THREE.Group(); g.add(o, floor());
    return shot(stage(g, { w: SIZE, h: SIZE, cy: 150, reach: 3.4 }));
  },
  icon(name) {
    setSeed(5);
    const o = new THREE.Group(); o.add(ICONS[name]());
    const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), r = b.getBoundingSphere(new THREE.Sphere()).radius;
    return shot(stage(o, { w: 260, h: 260, target: c.toArray(), reach: r * 1.6, map: 1024, scale: 125 / r, tint: SOFT, light: FRONT }));
  },
  /** One piece of the island, or a white cut-out of one parcel when `parcel` is given. Origin (0,0,0) lands at pixel (ox, oy). */
  ground({ x, y, w, h, ss = SS, parcel = null, home = false }) {
    const g = ((window.islands ??= {})[home] ??= buildGround(layout, home)), W = world.map[0].length, H = world.map.length;
    const size = window.art.island();
    let object = g;
    if (parcel !== null) {
      const P = world.parcel, px = (parcel % world.columns) * P, pz = Math.floor(parcel / world.columns) * P, far = 50;
      const clip = [[1, 0, -px + (px ? 0 : far)], [-1, 0, px + P + (px + P < W ? 0 : far)], [0, 1, -pz + (pz ? 0 : far)], [0, -1, pz + P]].map(([a, b, d]) => new THREE.Plane(new THREE.Vector3(a, 0, b), d));
      const white = new THREE.MeshBasicMaterial({ color: '#fff', side: THREE.DoubleSide, clippingPlanes: clip });
      const hide = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 });
      renderer.localClippingEnabled = true;
      object = new THREE.Group();
      for (const m of [hide, white]) { const c = g.clone(); const drop = []; c.traverse(o => { if (o.isMesh) { if (o.material.isMeshBasicMaterial) drop.push(o); else o.material = m; } }); drop.forEach(o => o.removeFromParent()); c.children.filter(k => k.userData.sea).forEach(k => k.removeFromParent()); c.renderOrder = m === hide ? 0 : 1; c.traverse(o => { o.renderOrder = c.renderOrder; }); object.add(c); }
    }
    const cx = x + w / 2 - size.ox - ((W - H) / 2) * (layout.tileW / 2), cy = -(y + h / 2 - size.oy - ((W + H) / 2) * (layout.tileH / 2));
    return shot(stage(object, { w, h, cx, cy, target: [W / 2, 0, H / 2], reach: 26, map: 8192, ss }));
  },
  /** The city and the bridge to it, in the same pixels as the island. `front` is only what the truck drives behind. */
  city({ x, y, w, h, front }) {
    const { ox, oy } = window.art.island(), T = [12, 0, 45], cx = x + w / 2 - ox - ((T[0] - T[2]) * layout.tileW) / 2, cy = -(y + h / 2 - oy - ((T[0] + T[2]) * layout.tileH) / 2);
    return shot(stage(buildCity(layout, front), { w, h, cx, cy, target: T, reach: 15, map: 8192, ss: 1.4 }));
  },
  cityBox() {
    const { ox, oy } = window.art.island(), { x, z, map, bridge } = layout.city, right = x + map[0].length, low = z + map.length, X = v => ox + (v * layout.tileW) / 2, Y = v => oy + (v * layout.tileH) / 2;
    return { x: X(x - low) - 60, y: Y(world.road.x + bridge[0]) - 200, w: X(world.road.x + 2 - bridge[0]) - X(x - low) + 120, h: Y(right + low) - Y(world.road.x + bridge[0]) + 240 };
  },
  /** Box around the starter island and its pier, in the same pixels as the whole island. */
  home() {
    const { ox, oy } = window.art.island(), P = world.parcel, H = world.map.length, x = ox + ((world.road.x - H) * layout.tileW) / 2 - 100, y = oy + P * layout.tileH - 140;
    return { x, y, w: ox + (P * layout.tileW) + 120 - x, h: oy + ((world.road.x + 1 + H) * layout.tileH) / 2 + 60 - y };
  },
  island() {
    const W = world.map[0].length, H = world.map.length;
    return { w: ((W + H) * layout.tileW) / 2 + 120, h: ((W + H) * layout.tileH) / 2 + 140, ox: (H * layout.tileW) / 2 + 60, oy: 100, parcels: world.names.length };
  },
  /** Tileable sea: broken strands where cells meet, like light on shallow water. */
  water() {
    const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), im = x.createImageData(N, N), cells = 7;
    let s = 77; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const pts = Array.from({ length: cells * cells }, (_, i) => [(i % cells) + 0.1 + r() * 0.8, Math.floor(i / cells) + 0.1 + r() * 0.8]);
    const wave = (u, v) => Math.sin(2 * Math.PI * (2 * u + v) + 1) + Math.sin(2 * Math.PI * (u - 3 * v)) + Math.sin(2 * Math.PI * (3 * u + 2 * v) + 2);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const U = i / N, V = j / N, px = (U + 0.012 * Math.sin(2 * Math.PI * 3 * V)) * cells, py = (V + 0.012 * Math.sin(2 * Math.PI * 4 * U)) * cells;
      let a = 9, b = 9;
      for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
        const gi = Math.floor(px) + di, gj = Math.floor(py) + dj, q = pts[((gj % cells) + cells) % cells * cells + (((gi % cells) + cells) % cells)];
        const X = gi - (((gi % cells) + cells) % cells) + q[0] - px, Y = (gj - (((gj % cells) + cells) % cells) + q[1] - py), d = Math.hypot(X, Y);
        if (d < a) { b = a; a = d; } else if (d < b) b = d;
      }
      const on = b - a < 0.085 * (wave(U, V) - 0.35), k = (j * N + i) * 4;
      im.data[k] = im.data[k + 1] = im.data[k + 2] = 255; im.data[k + 3] = on ? 255 : 0;
    }
    x.putImageData(im, 0, 0); return c.toDataURL();
  },
};
