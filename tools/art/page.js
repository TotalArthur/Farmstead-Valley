// Runs inside headless Chromium. window.art.* is called by render.mjs.
import { LIGHT, SHADOW, THREE, setSeed } from './kit.js';
import { ICONS, SPRITES } from './models.js';
import { buildGround, heightAt } from './ground.js';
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

const SOFT = [0.8, 0.71, 0.76], ANIMALS = ['hen', 'cow', 'pig']; // gentler shade for faces and icons
const FRONT = new THREE.Vector3(0.75, 0.85, 0.12).normalize();
const SIZE = 900;
window.art = {
  sprites: Object.keys(SPRITES), icons: Object.keys(ICONS), size: SIZE, ss: SS,
  sprite(name) { setSeed(name.length * 31 + name.charCodeAt(0)); return shot(stage(SPRITES[name](), { w: SIZE, h: SIZE, cy: 150, reach: 3.4, tint: ANIMALS.includes(name) ? SOFT : SHADOW })); },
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
  /** Island bake. Origin (0,0,0) lands at pixel (ox, oy). */
  ground() {
    const g = new THREE.Group(); g.add(buildGround(layout));
    for (const p of layout.props) { setSeed(p.s.length * 31 + p.s.charCodeAt(0)); const o = SPRITES[p.s](); shadowOnly(o); o.position.add(new THREE.Vector3(p.x, heightAt(layout, p.x, p.z), p.z)); g.add(o); }
    const W = layout.map[0].length, H = layout.map.length, w = Math.ceil(((W + H) * layout.tileW) / 2 / 8) * 8, h = Math.ceil((((W + H) * layout.tileH) / 2 + 100) / 8) * 8;
    const mx = ((W - H) / 2) * (layout.tileW / 2), my = ((W + H) / 2) * (layout.tileH / 2); // screen centre of the map
    const st = stage(g, { w, h, target: [W / 2, 0, H / 2], cy: 40, reach: 19, map: 8192, ss: 1.875 });
    return { url: shot(st), w, h, ox: w / 2 - mx, oy: h / 2 + 40 - my };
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
