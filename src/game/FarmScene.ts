import Phaser from 'phaser';
import layout from './layout.json';
import { ANIMALS, BUILDINGS, CROPS, RECIPES, timeLeft } from '@/core/config';
import { animalReady, has, isRipe, jobDone, type Action, type GameState } from '@/core/engine';
import { currentGoal, isTutorial } from '@/client/goals';
import { game } from '@/client/game';
import { play } from '@/client/sound';
import { BASE, clock, ui } from '@/client/ui';

type Img = Phaser.GameObjects.Image;
interface Site { x: number; z: number; size: number }
interface Bubble { box: Phaser.GameObjects.Container; icon: Img; label: Phaser.GameObjects.Text; y: number }
interface Beast { img: Img; shadow: Img; x: number; z: number }
const SITES = layout.sites as Record<string, Site>;
const { field, map, levels, tileW, tileH } = layout;
const SHADOW = 0xa999c7, SEA = 0x00c49a;
const D = { sea: -100, ground: -50, bedShadow: -30, bed: -29, shadow: -28, mark: -20, bubble: 5000, fx: 6000 };
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const heightAt = (x: number, z: number) => {
  const c = map[Math.floor(z)]?.[Math.floor(x)];
  return !c || c === '.' ? 0 : c === 'S' || c === 'G' ? levels.terrace : levels.ground;
};

export class FarmScene extends Phaser.Scene {
  private origin = { x: 0, y: 0, w: 0, h: 0 };
  private anchors: Record<string, { x: number; y: number }> = {};
  private beds: { bed: Img; shadow: Img; crop: Img; cropShadow: Img }[] = [];
  private sites: Record<string, { main: Img; shadow: Img; front?: Img; frontShadow?: Img }> = {};
  private herds: Record<string, Beast[]> = {};
  private bubbles: Record<string, Bubble> = {};
  private waves: Phaser.GameObjects.TileSprite[] = [];
  private truck!: { img: Img; shadow: Img };
  private arrow!: Img;
  private driving = false;
  private gesture: { mode: 'pan' | 'harvest' | 'plant'; x: number; y: number; lastX: number; lastY: number; moved: boolean; done: Set<number> } | null = null;
  private pinch = 0;
  private glide = new Phaser.Math.Vector2();
  private off: (() => void)[] = [];
  private lastSync = 0;
  private lastPan = 0;

  constructor() { super('farm'); }

  preload() {
    this.load.setPath(`${BASE}assets/`);
    this.load.json('groundInfo', 'ground.json');
    this.load.json('spritesInfo', 'sprites.json');
    this.load.image('ground', 'ground.webp');
    this.load.image('water', 'water.webp');
    this.load.atlas('s', 'sprites.webp', 'sprites.json');
    for (const i of ['wheat', 'corn', 'carrot', 'sugarcane', 'tomato', 'pineapple', 'coin', 'xp', 'gem', 'builder', 'build', 'orders', ...Object.values(ANIMALS).flatMap(a => [a.makes, a.feed]), ...Object.keys(RECIPES)])
      if (!this.textures.exists(`i_${i}`)) this.load.image(`i_${i}`, `icons/${i}.webp`);
  }

  create() {
    const g = this.cache.json.get('groundInfo') as { w: number; h: number; ox: number; oy: number };
    this.origin = { x: g.ox, y: g.oy, w: g.w, h: g.h };
    const frames = (this.cache.json.get('spritesInfo') as { frames: Record<string, { anchor: { x: number; y: number } }> }).frames;
    for (const [k, f] of Object.entries(frames)) this.anchors[k] = f.anchor;
    this.cameras.main.setBackgroundColor(SEA);

    for (const [scale, color, alpha] of [[3.1, 0x00bb95, 0.75], [1.45, 0x4fdcb6, 0.62]] as const)
      this.waves.push(this.add.tileSprite(g.w / 2, g.h / 2, g.w + 5200, g.h + 5200, 'water').setTileScale(scale, scale * 0.6).setTint(color).setAlpha(alpha).setDepth(D.sea));
    this.add.image(0, 0, 'ground').setOrigin(0).setDepth(D.ground);

    for (const p of layout.props) {
      const img = this.sprite(p.s, p.x, p.z);
      if (p.s.startsWith('palm') && !reduced()) this.tweens.add({ targets: img, angle: { from: -0.9, to: 0.9 }, duration: 2300 + (p.x * 137) % 900, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: (p.z * 211) % 1500 });
    }
    for (const b of layout.boats) { const img = this.sprite('boat', b.x, b.z); this.tweens.add({ targets: img, y: img.y + 5, angle: 1.5, duration: 1900, yoyo: true, repeat: -1, ease: 'Sine.inOut' }); }
    for (const id of ['barn', 'silo']) this.site(id, id);
    this.site('orders', 'board');
    this.truck = { img: this.sprite('truck', layout.truck.x, layout.truck.z), shadow: this.shadow('truck', layout.truck.x, layout.truck.z) };

    this.makeTextures();
    this.arrow = this.add.image(0, 0, 'arrow').setDepth(D.fx).setVisible(false);

    this.input.addPointer(1);
    this.input.on('pointerdown', this.down, this);
    this.input.on('pointermove', this.move, this);
    this.input.on('pointerup', this.up, this);
    this.input.on('pointerupoutside', () => { this.gesture = null; });
    this.input.on('wheel', (p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => this.zoomAt(p.x, p.y, Math.exp(-dy * 0.0012)));
    this.scale.on('resize', () => this.clampCamera());
    const cam = this.cameras.main;
    cam.setZoom(this.zoomRange().start);
    const c = this.iso(9.8, 8.4, levels.ground);
    cam.centerOn(c.x, c.y);
    this.clampCamera();

    this.off.push(game.onAction((a, before, after) => this.react(a, before, after)), game.subscribe(() => this.sync()));
    this.events.once('shutdown', () => this.off.forEach(f => f()));
    this.events.once('destroy', () => this.off.forEach(f => f()));
    this.sync();
  }

  // ---------- placing things ----------
  private iso(x: number, z: number, h = heightAt(x, z)) {
    return { x: this.origin.x + ((x - z) * tileW) / 2, y: this.origin.y + ((x + z) * tileH) / 2 - h * layout.pxPerUnitY };
  }
  private depth = (x: number, z: number) => (x + z) * 50;
  private setFrame(img: Img, name: string) { const a = this.anchors[name]; img.setFrame(name).setOrigin(a.x, a.y); return img; }
  private sprite(name: string, x: number, z: number, bias = 0) {
    const p = this.iso(x, z);
    return this.setFrame(this.add.image(p.x, p.y, 's', name), name).setDepth(this.depth(x, z) + bias);
  }
  private shadow(name: string, x: number, z: number, depth = D.shadow) {
    const p = this.iso(x, z);
    return this.setFrame(this.add.image(p.x, p.y, 's', `${name}_shadow`), `${name}_shadow`).setTint(SHADOW).setBlendMode(Phaser.BlendModes.MULTIPLY).setDepth(depth);
  }
  private site(id: string, name: string) {
    const { x, z } = SITES[id];
    const cur = this.sites[id];
    if (cur) {
      if (cur.main.frame.name !== name) { this.setFrame(cur.main, name); this.setFrame(cur.shadow, `${name}_shadow`); this.pop(cur.main); }
      return cur;
    }
    return (this.sites[id] = { main: this.sprite(name, x, z), shadow: this.shadow(name, x, z) });
  }
  private pop(o: Phaser.GameObjects.Components.Transform & Phaser.GameObjects.GameObject, amount = 0.12) {
    this.tweens.killTweensOf(o);
    (o as unknown as Img).setScale(1);
    this.tweens.add({ targets: o, scaleX: 1 + amount * 0.6, scaleY: 1 - amount, duration: 90, yoyo: true, ease: 'Quad.out' });
  }
  private plotAt(i: number) { return { x: field.x + (i % field.cols) + 0.5, z: field.z + Math.floor(i / field.cols) + 0.5 }; }

  private makeTextures() {
    const g = this.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0x5b4052, 0.25).fillCircle(48, 54, 42).fillTriangle(32, 86, 64, 86, 48, 108);
    g.fillStyle(0xfff4dc).fillCircle(48, 46, 42).fillTriangle(30, 78, 66, 78, 48, 102);
    g.generateTexture('bubble', 96, 112).clear();
    g.fillStyle(0x5b4052, 0.3).fillRoundedRect(22, 8, 36, 44, 8).fillTriangle(4, 48, 76, 48, 40, 92);
    g.fillStyle(0xffffff).fillRoundedRect(20, 0, 40, 46, 9).fillTriangle(0, 40, 80, 40, 40, 88);
    g.fillStyle(0xe2564b).fillRoundedRect(27, 7, 26, 42, 5).fillTriangle(12, 46, 68, 46, 40, 78);
    g.generateTexture('arrow', 80, 94).destroy();
  }

  private bubble(id: string, x: number, y: number, icon: string | null, label = '') {
    let b = this.bubbles[id];
    if (!icon) { b?.box.setVisible(false); return; }
    if (!b) {
      const img = this.add.image(0, -66, icon).setDisplaySize(62, 62);
      const text = this.add.text(0, 4, '', { fontFamily: '"Baloo 2 Variable", sans-serif', fontSize: '30px', fontStyle: '800', color: '#fff4dc', stroke: '#5b4052', strokeThickness: 8 }).setOrigin(0.5, 0);
      b = this.bubbles[id] = { box: this.add.container(x, y, [this.add.image(0, 0, 'bubble').setOrigin(0.5, 1), img, text]).setDepth(D.bubble), icon: img, label: text, y };
    }
    if (!b.box.visible) this.pop(b.box, 0.25);
    b.box.setVisible(true).setPosition(x, b.box.y);
    b.y = y;
    if (b.icon.texture.key !== icon) b.icon.setTexture(icon).setDisplaySize(62, 62);
    if (b.label.text !== label) b.label.setText(label);
  }

  // ---------- drawing the save ----------
  private sync() {
    const s = game.state;
    if (!s || !this.truck) return;
    const now = game.now();
    this.lastSync = this.time.now;

    s.plots.forEach((p, i) => {
      const { x, z } = this.plotAt(i);
      const b = (this.beds[i] ??= {
        bed: this.sprite('bed', x, z).setDepth(D.bed), shadow: this.shadow('bed', x, z, D.bedShadow),
        crop: this.sprite('crop_seed', x, z).setVisible(false), cropShadow: this.shadow('crop_seed', x, z).setVisible(false),
      });
      if (!p) { b.crop.setVisible(false); b.cropShadow.setVisible(false); return; }
      const grown = 1 - timeLeft(p.startAt, CROPS[p.crop].seconds, now) / (CROPS[p.crop].seconds * 1000);
      const frame = grown >= 1 ? `crop_${p.crop}2` : grown > 0.3 ? `crop_${p.crop}1` : 'crop_seed';
      if (b.crop.frame.name !== frame || !b.crop.visible) {
        this.setFrame(b.crop, frame).setVisible(true).setAlpha(1);
        this.setFrame(b.cropShadow, `${frame}_shadow`).setVisible(true);
        this.pop(b.crop, 0.2);
      }
    });

    const working = (id: string) => s.works.find(w => w.target === id);
    const tier = s.farmhouse < 4 ? 1 : s.farmhouse < 8 ? 2 : 3;
    this.site('farmhouse', `farmhouse${tier}`);
    for (const id of Object.keys(BUILDINGS)) this.site(id, s.buildings[id] ? id : working(id) ? 'site' : 'lot');
    for (const id of Object.keys(ANIMALS)) this.syncPen(id, s, !!working(id));

    for (const [id, site] of Object.entries(SITES)) {
      const at = this.iso(site.x, site.z), w = working(id), img = this.sites[id].main;
      const top = Math.max(img.y - img.height * img.originY + 26, at.y - 250);
      let icon: string | null = null, label = '';
      if (w) { icon = 'i_builder'; label = clock(timeLeft(w.startAt, w.seconds, now)); }
      else if (s.buildings[id]) { const j = s.buildings[id].queue[0]; if (j && jobDone(j, now)) icon = `i_${j.recipe}`; }
      else if (s.pens[id]) {
        const pen = s.pens[id], d = ANIMALS[id];
        if (pen.some(f => animalReady(id, f, now))) icon = `i_${d.makes}`;
        else if (pen.includes(null)) icon = `i_${d.feed}`;
      } else if (id === 'orders' && s.orders.some(o => o.availableAt <= now && has(s, o.items))) icon = 'i_coin';
      this.bubble(id, at.x, top, icon, label);
    }

    const goal = currentGoal(s), { panel, seed } = ui.get();
    const show = isTutorial(goal) && !panel && !seed && !this.gesture;
    this.arrow.setVisible(!!show);
    if (show && goal) {
      let p;
      if (goal.target === 'field') { const want = goal === currentGoal(s) && s.plots.findIndex(q => (goal.text.startsWith('Your') ? isRipe(q, now) : !q)); const q = this.plotAt(Math.max(0, want || 0)); p = this.iso(q.x, q.z); p.y -= 60; }
      else { const b = this.bubbles[goal.target], t = SITES[goal.target]; p = b?.box.visible ? { x: b.box.x, y: b.y - 96 } : { x: this.iso(t.x, t.z).x, y: this.sites[goal.target].main.y - this.sites[goal.target].main.height * this.sites[goal.target].main.originY }; }
      this.arrow.setPosition(p.x, p.y - 40).setData('y', p.y - 40);
    }
  }

  private syncPen(id: string, s: GameState, working: boolean) {
    const built = !!s.pens[id], { x, z } = SITES[id];
    const site = this.site(id, built ? `${id}Back` : working ? 'site' : 'lot');
    site.main.setDepth(this.depth(x, z) + (built ? -90 : 0));
    if (built && !site.front) { site.front = this.sprite(`${id}Front`, x, z, 80); site.frontShadow = this.shadow(`${id}Front`, x, z); }
    const herd = (this.herds[id] ??= []);
    while (built && herd.length < s.pens[id].length) {
      const at = this.roomiest(id, null, () => [x + Math.random() * 1.05 - 0.1, z + Math.random() - 0.05]);
      const a = { ...at, img: this.sprite(id, at.x, at.z), shadow: this.shadow(id, at.x, at.z) };
      herd.push(a);
      this.wander(id, a);
    }
  }
  /** Of a few candidate spots, the one furthest from the rest of the herd. */
  private roomiest(id: string, self: Beast | null, spot: () => number[]) {
    const others = this.herds[id].filter(o => o !== self);
    const gap = ([x, z]: number[]) => Math.min(9, ...others.map(o => Math.hypot(o.x - x, o.z - z)));
    const [x, z] = Array.from({ length: 8 }, spot).reduce((a, b) => (gap(b) > gap(a) ? b : a));
    return { x, z };
  }
  /** Animals potter about in little hops. */
  private wander(id: string, a: Beast) {
    this.time.delayedCall(900 + Math.random() * 4200, () => {
      const c = SITES[id], { x, z } = a, at = { x, z }, far = id === 'hen' ? 0.9 : 0.6;
      const to = this.roomiest(id, a, () => [Phaser.Math.Clamp(x + (Math.random() - 0.5) * 2 * far, c.x - 0.15, c.x + 0.98), Phaser.Math.Clamp(z + (Math.random() - 0.5) * 2 * far, c.z - 0.05, c.z + 0.95)]);
      const nx = to.x, nz = to.z;
      Object.assign(a, to); // claim the spot before walking there
      const hops = Math.max(2, Math.round(Math.hypot(nx - x, nz - z) * (id === 'hen' ? 7 : 4)));
      a.img.setFlipX(nx - nz < x - z);
      this.setFrame(a.img, id); if (a.img.flipX) a.img.setOrigin(1 - this.anchors[id].x, this.anchors[id].y);
      this.tweens.add({
        targets: at, x: nx, z: nz, duration: hops * (id === 'hen' ? 150 : 270),
        onUpdate: t => { const p = this.iso(at.x, at.z, levels.ground), hop = Math.abs(Math.sin(t.progress * Math.PI * hops)); a.img.setPosition(p.x, p.y - hop * (id === 'hen' ? 9 : 5)).setDepth(this.depth(at.x, at.z)); a.shadow.setPosition(p.x, p.y); },
        onComplete: () => this.wander(id, a),
      });
    });
  }

  // ---------- feedback ----------
  private fly(x: number, y: number, icon: string, text: string, delay = 0) {
    const t = this.add.text(30, 0, text, { fontFamily: '"Baloo 2 Variable", sans-serif', fontSize: '38px', fontStyle: '800', color: '#fff4dc', stroke: '#5b4052', strokeThickness: 9 }).setOrigin(0, 0.5);
    const c = this.add.container(x, y, [this.add.image(-2, 0, `i_${icon}`).setDisplaySize(58, 58), t]).setDepth(D.fx).setAlpha(0);
    this.tweens.add({ targets: c, y: y - 110, duration: 950, delay, ease: 'Cubic.out', onStart: () => c.setAlpha(1), onComplete: () => c.destroy() });
    this.tweens.add({ targets: c, alpha: 0, duration: 260, delay: delay + 700 });
  }
  private flyAt(id: string, icon: string, text: string, delay = 0) { const s = SITES[id], p = this.iso(s.x, s.z); this.fly(p.x, p.y - 130, icon, text, delay); }

  private react(a: Action, before: GameState, after: GameState) {
    const gained = (id: string) => (after.inv[id] ?? 0) - (before.inv[id] ?? 0);
    if (a.type === 'harvest') for (const i of a.plots) {
      const crop = before.plots[i]?.crop;
      if (!crop || after.plots[i]) continue;
      const q = this.plotAt(i), p = this.iso(q.x, q.z);
      this.fly(p.x, p.y - 40, crop, `+${CROPS[crop].yield}`); play('pop');
    }
    if (a.type === 'plant') play('plant');
    if (a.type === 'collect') {
      let n = 0;
      for (const r of Object.keys(RECIPES)) if (gained(r) > 0) this.flyAt(a.building, r, `+${gained(r)}`, 160 * n++);
      this.pop(this.sites[a.building].main, 0.06); play('pop');
    }
    if (a.type === 'gather') { const m = ANIMALS[a.animal].makes; this.flyAt(a.animal, m, `+${gained(m)}`); play('pop'); }
    if (a.type === 'feed') { this.herds[a.animal]?.forEach(h => this.pop(h.img, 0.2)); play('plant'); }
    if (a.type === 'craft') { this.pop(this.sites[RECIPES[a.recipe].building].main, 0.05); play('tap'); }
    if (a.type === 'build') play('build');
    if (a.type === 'sell') play('coins');
    if (a.type === 'deliver') {
      const o = before.orders.find(x => x.id === a.order)!;
      this.flyAt('orders', 'coin', `+${o.coins}`); this.flyAt('orders', 'xp', `+${o.xp}`, 220);
      play('coins'); this.drive();
    }
  }
  private drive() {
    if (this.driving) return;
    this.driving = true;
    const { x, z, exitZ } = layout.truck, { img, shadow } = this.truck, at = { z };
    const put = () => { const p = this.iso(x, at.z, levels.ground); img.setPosition(p.x, p.y - Math.abs(Math.sin(at.z * 9)) * 3).setDepth(this.depth(x, at.z)); shadow.setPosition(p.x, p.y); };
    const fade = (a: number) => { img.setAlpha(a); shadow.setAlpha(a); };
    this.setFrame(img, 'truckLoaded');
    this.tweens.chain({
      targets: at, onComplete: () => { this.setFrame(img, 'truck'); this.driving = false; },
      tweens: [
        { z: exitZ, duration: 3200, ease: 'Sine.in', delay: 350, onUpdate: () => { put(); fade(Phaser.Math.Clamp((exitZ - at.z) / 0.8, 0, 1)); } },
        { z, duration: 3600, ease: 'Sine.out', delay: 5000, onStart: () => { this.setFrame(img, 'truckBack'); }, onUpdate: () => { put(); fade(Phaser.Math.Clamp((exitZ - at.z) / 0.8, 0, 1)); } },
      ],
    });
  }

  // ---------- input ----------
  private plotUnder(p: { x: number; y: number }) {
    const w = this.cameras.main.getWorldPoint(p.x, p.y);
    const a = (w.x - this.origin.x) / (tileW / 2), b = (w.y - this.origin.y + (levels.ground + 0.15) * layout.pxPerUnitY) / (tileH / 2);
    const c = Math.floor((a + b) / 2) - field.x, r = Math.floor((b - a) / 2) - field.z;
    if (c < 0 || r < 0 || c >= field.cols || r >= field.rows) return -1;
    const i = r * field.cols + c;
    return i < (game.state?.plots.length ?? 0) ? i : -1;
  }
  private down(p: Phaser.Input.Pointer) {
    this.glide.set(0);
    if (this.input.pointer1.isDown && this.input.pointer2.isDown) { this.gesture = null; this.pinch = this.span(); return; }
    const s = game.state, i = this.plotUnder(p);
    let mode: 'pan' | 'harvest' | 'plant' = 'pan';
    if (s && i >= 0) { if (isRipe(s.plots[i], game.now())) mode = 'harvest'; else if (!s.plots[i] && ui.get().seed) mode = 'plant'; }
    this.gesture = { mode, x: p.x, y: p.y, lastX: p.x, lastY: p.y, moved: false, done: new Set() };
    this.arrow.setVisible(false);
    this.work(i);
  }
  private span() { const a = this.input.pointer1, b = this.input.pointer2; return Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y); }
  private work(i: number) {
    const g = this.gesture, s = game.state;
    if (!g || g.mode === 'pan' || !s || i < 0 || g.done.has(i)) return;
    const ripe = isRipe(s.plots[i], game.now()), seed = ui.get().seed;
    if (g.mode === 'harvest' ? !ripe : !!s.plots[i] || !seed) return;
    g.done.add(i);
    const ok = game.dispatch(g.mode === 'harvest' ? { type: 'harvest', plots: [i] } : { type: 'plant', crop: seed!, plots: [i] });
    if (!ok) this.gesture = null; // stop, rather than repeat the same message for every plot
  }
  private move(p: Phaser.Input.Pointer) {
    if (this.input.pointer1.isDown && this.input.pointer2.isDown) {
      const a = this.input.pointer1, b = this.input.pointer2, d = this.span();
      if (this.pinch) this.zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, d / this.pinch);
      this.pinch = d;
      return;
    }
    const g = this.gesture;
    if (!g || !p.isDown) return;
    if (!g.moved && Phaser.Math.Distance.Between(p.x, p.y, g.x, g.y) > 9 * devicePixelRatio) g.moved = true;
    const fromX = g.lastX, fromY = g.lastY;
    g.lastX = p.x; g.lastY = p.y;
    if (g.mode !== 'pan') { // fill gaps between move events on a fast swipe
      const steps = Math.ceil(Phaser.Math.Distance.Between(fromX, fromY, p.x, p.y) / (30 * this.cameras.main.zoom)) || 1;
      for (let k = 1; k <= steps; k++) this.work(this.plotUnder({ x: Phaser.Math.Linear(fromX, p.x, k / steps), y: Phaser.Math.Linear(fromY, p.y, k / steps) }));
      return;
    }
    if (!g.moved) return;
    const cam = this.cameras.main, dx = (p.x - fromX) / cam.zoom, dy = (p.y - fromY) / cam.zoom;
    cam.scrollX -= dx; cam.scrollY -= dy;
    this.glide.set(dx, dy);
    this.lastPan = this.time.now;
    this.clampCamera();
  }
  private up(p: Phaser.Input.Pointer) {
    const g = this.gesture;
    this.gesture = null; this.pinch = 0;
    if (!g || g.mode !== 'pan') return;
    if (g.moved) { if (reduced() || this.time.now - this.lastPan > 60) this.glide.set(0); return; } // only a flick keeps going
    this.glide.set(0);
    this.tap(p);
  }
  private tap(p: Phaser.Input.Pointer) {
    const s = game.state;
    if (!s) return;
    const w = this.cameras.main.getWorldPoint(p.x, p.y);
    for (const [id, b] of Object.entries(this.bubbles)) if (b.box.visible && Math.abs(w.x - b.box.x) < 52 && w.y < b.box.y + 8 && w.y > b.box.y - 108) return this.tapSite(id, s);
    const i = this.plotUnder(p);
    if (i >= 0) { play('tap'); return ui.open(s.plots[i] ? { kind: 'plot', index: i } : { kind: 'seeds', index: i }); }
    const hits = Object.entries(this.sites).filter(([id, v]) => {
      const pen = s.pens[id], r = v.main.getBounds();
      if (pen) { const c = this.iso(SITES[id].x, SITES[id].z); return Math.abs(w.x - c.x) / 215 + Math.abs(w.y - c.y) / 135 < 1; }
      return Phaser.Geom.Rectangle.Contains(Phaser.Geom.Rectangle.Inflate(r, -r.width * 0.06, 0), w.x, w.y);
    }).sort((a, b) => b[1].main.depth - a[1].main.depth);
    if (hits.length) return this.tapSite(hits[0][0], s);
    if (Phaser.Geom.Rectangle.Contains(this.truck.img.getBounds(), w.x, w.y)) return this.tapSite('orders', s);
    ui.open(null);
  }
  private tapSite(id: string, s: GameState) {
    const now = game.now();
    play('tap');
    const img = this.sites[id].main;
    if (!s.pens[id]) this.pop(img, 0.05);
    if (id === 'orders') return ui.open({ kind: 'orders' });
    if (id === 'farmhouse') return ui.open({ kind: 'farmhouse' });
    if (id === 'silo' || id === 'barn') return ui.open({ kind: 'store', tab: id });
    if (s.buildings[id]) {
      if (s.buildings[id].queue[0] && jobDone(s.buildings[id].queue[0], now)) { game.dispatch({ type: 'collect', building: id }); return; }
      return ui.open({ kind: 'building', id });
    }
    if (s.pens[id]) {
      if (s.pens[id].some(f => animalReady(id, f, now))) { game.dispatch({ type: 'gather', animal: id }); return; }
      if (s.pens[id].includes(null) && s.inv[ANIMALS[id].feed]) { game.dispatch({ type: 'feed', animal: id }); return; }
      return ui.open({ kind: 'pen', id });
    }
    ui.open({ kind: 'build' });
  }

  // ---------- camera ----------
  private zoomRange() {
    const { width, height } = this.scale, dpr = Math.min(devicePixelRatio || 1, 2.5);
    const min = Math.max(width / (this.origin.w + 500), Math.min(height / (this.origin.h + 700), width / 1900), 0.18);
    return { min, max: Math.max(min * 1.2, 0.95 * dpr), start: Phaser.Math.Clamp(Math.max(width / 2300, 0.48 * dpr), min, 0.95 * dpr) };
  }
  private zoomAt(x: number, y: number, factor: number) {
    const cam = this.cameras.main, { min, max } = this.zoomRange(), before = cam.zoom, z = Phaser.Math.Clamp(before * factor, min, max);
    const cx = this.scale.width / 2, cy = this.scale.height / 2;
    cam.scrollX += (x - cx) * (1 / before - 1 / z); cam.scrollY += (y - cy) * (1 / before - 1 / z);
    cam.setZoom(z);
    this.clampCamera();
  }
  private clampCamera() {
    const cam = this.cameras.main, { width, height } = this.scale;
    cam.scrollX = Phaser.Math.Clamp(cam.scrollX, 620 - width / 2, this.origin.w - 420 - width / 2);
    cam.scrollY = Phaser.Math.Clamp(cam.scrollY, 260 - height / 2, this.origin.h - 560 - height / 2);
  }

  update(time: number, delta: number) {
    if (time - this.lastSync > 500) this.sync();
    if (!reduced()) { this.waves[0].tilePositionX += delta * 0.004; this.waves[1].tilePositionX -= delta * 0.007; this.waves[1].tilePositionY += delta * 0.003; }
    const bob = Math.sin(time / 260) * 5;
    for (const b of Object.values(this.bubbles)) b.box.y = b.y + (b.label.text ? 0 : bob);
    if (this.arrow.visible) this.arrow.y = (this.arrow.getData('y') as number) - 22 - Math.abs(Math.sin(time / 230)) * 26;
    if (!this.gesture && this.glide.length() > 0.3) {
      const cam = this.cameras.main;
      cam.scrollX -= this.glide.x; cam.scrollY -= this.glide.y;
      this.glide.scale(Math.exp(-delta / 130));
      this.clampCamera();
    }
  }
}
