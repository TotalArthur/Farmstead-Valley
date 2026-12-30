import Phaser from 'phaser';
import layout from './layout.json';
import { ANIMALS, BUILDINGS, CROPS, RECIPES, timeLeft } from '@/core/config';
import { animalReady, has, isRipe, jobDone, plotsLeft, type Action, type GameState } from '@/core/engine';
import {
  canClaim, canPlace, cellAt, cellNo, isRoad, landCost, landOpen, levelAt, occupant, onOwnLand, PARCELS, parcelCentre, parcelOf, permits, SCENERY, sizeOf, WIDTH, WORLD, type Cell,
} from '@/core/land';
import { game } from '@/client/game';
import { canTurn, levelOf, look } from '@/client/looks';
import { prefs, sharpness } from '@/client/prefs';
import { play } from '@/client/sound';
import { evening } from './evening';
import { BASE, clock, file, ui, type Box, type Edit } from '@/client/ui';

type Img = Phaser.GameObjects.Image;
type Point = { x: number; y: number };
interface Thing { main: Img; shadow?: Img; frame: string; x: number; z: number; live: boolean; tint: number }
interface Beast { img: Img; shadow: Img; x: number; z: number; /** Shows over its head when it has something for you. */ pip: Phaser.GameObjects.Container }
interface Bubble { box: Phaser.GameObjects.Container; icon: Img; label: Phaser.GameObjects.Text; y: number }
interface GroundInfo { w: number; h: number; ox: number; oy: number; home: Point; chunks: { x: number; y: number }[] }
/** Turned pictures live on a sheet of their own. */
const sheet = (name: string) => (/_t(_shadow)?$/.test(name) ? 'turned' : 's');
/** How long a finger rests on something before it is picked up, in ms. */
const HOLD = 420;
type Mode = 'pan' | 'hand' | 'carry' | 'path' | 'lift';

const { heights, tileW, tileH } = layout;
const SHADOW = 0xa999c7, SEA = 0x00c49a, HAZE = 0x2a7f8a, FAR = 0x86bdb8;
const D = { sea: -100, ground: -50, path: -40, bedShadow: -30, bed: -29, shadow: -28, haze: -25, border: -24, grid: -20, city: 3200, cloud: 3300, mark: 8000, bubble: 9000, fx: 9500 };
const OWN_ICONS = ['wheat', 'corn', 'carrot', 'sugarcane', 'tomato', 'pineapple', 'coin', 'xp', 'gem', 'builder', 'land'];
const ROTATE = { s: [0, 1], n: [0, -1], e: [1, 0], w: [-1, 0] } as const;
/** How far from the middle of the pen each animal can go before its nose is through the fence. */
const ROAM: Record<string, number> = { hen: 0.98, cow: 0.68, pig: 0.78 };
const CREAM = 0xfff4dc, GOLD = 0xf8d24a, FITS = 0xf4ffd0;
const reduced = () => prefs.get().calm;
const heightAt = (x: number, z: number) => heights[levelAt(Math.floor(x), Math.floor(z))];
const isPen = (id: string) => Object.hasOwn(ANIMALS, id);

export class FarmScene extends Phaser.Scene {
  private origin = { x: 0, y: 0, w: 0, h: 0 };
  private anchors: Record<string, Point> = {};
  private things = new Map<string, Thing>();
  private herds: Record<string, Beast[]> = {};
  private bubbles: Record<string, Bubble> = {};
  private haze: Img[] = [];
  private mainland: Img[] = [];
  /** The small island a new player sees. Gone once the rest is on show. */
  private home: Img | null = null;
  /** The city over the bridge, and the clouds that hide its far side. */
  private city: Img[] = [];
  /** Clouds at the end of the bridge until the rest of the map opens. */
  private hideaway: Img[] = [];
  private borders!: Phaser.GameObjects.Graphics;
  private bordersFor = '';
  private hoverAt = 0;
  private idling: Phaser.Tweens.Tween[] = [];
  private sharp = sharpness();
  private view = { w: 0, h: 0 };
  private levelled = { at: 0, seen: false };
  private waves: Phaser.GameObjects.TileSprite[] = [];
  private truck!: { img: Img; shadow: Img };
  private grid!: Phaser.GameObjects.Graphics;
  private mark!: Phaser.GameObjects.Graphics;
  /** Lights up the ground beneath whatever is picked. */
  private under!: Phaser.GameObjects.Graphics;
  private driving = false;
  /** Something being dragged, drawn at this cell until it is let go. */
  private carry: (Cell & { key: string; size: number; dx: number; dz: number }) | null = null;
  private gesture: { mode: Mode; x: number; y: number; lastX: number; lastY: number; moved: boolean; done: Set<number> } | null = null;
  /** Counts down to picking something up. Real time, as the game's own clock drags on a slow phone. */
  private holding: ReturnType<typeof setTimeout> | undefined;
  private pinch: { span: number; x: number; y: number } | null = null;
  private glide = new Phaser.Math.Vector2();
  private off: (() => void)[] = [];
  /** Runs the scene behind the login screens. Not there in a real farm. */
  private show: ((time: number) => void) | null = null;
  private lastSync = 0;
  private lastPan = 0;
  private gridFor = '';
  /** Where the tool in hand was last used, in canvas pixels. */
  private handAt: Point | null = null;

  constructor() { super('farm'); }

  preload() {
    this.load.setPath(`${BASE}assets/`);
    this.load.json('groundInfo', file('ground.json'));
    for (const n of ['sprites', 'turned']) this.load.json(`${n}Info`, file(`${n}.json`));
    for (let i = 0; i < 4; i++) this.load.image(`ground${i}`, file(`ground${i}.webp`));
    this.load.image('home', file('home.webp'));
    this.load.json('cityInfo', file('city.json'));
    for (const c of ['city', 'cityFront']) this.load.image(c, file(`${c}.webp`));
    this.load.atlas('land', file('land.webp'), file('land.json'));
    this.load.json('landInfo', file('land.json'));
    this.load.image('water', file('water.webp'));
    this.load.atlas('s', file('sprites.webp'), file('sprites.json'));
    this.load.atlas('turned', file('turned.webp'), file('turned.json'));
    for (const i of [...OWN_ICONS, ...Object.values(ANIMALS).flatMap(a => [a.makes, a.feed]), ...Object.keys(RECIPES)])
      if (!this.textures.exists(`i_${i}`)) this.load.image(`i_${i}`, file(`icons/${i}.webp`));
  }

  create() {
    const g = this.cache.json.get('groundInfo') as GroundInfo;
    this.origin = { x: g.ox, y: g.oy, w: g.w, h: g.h };
    for (const n of ['spritesInfo', 'turnedInfo']) for (const [k, f] of Object.entries((this.cache.json.get(n) as { frames: Record<string, { anchor: Point }> }).frames)) this.anchors[k] = f.anchor;
    const cuts = (this.cache.json.get('landInfo') as { frames: Record<string, { at: Point }> }).frames;
    this.cameras.main.setBackgroundColor(SEA);

    for (const [scale, color, alpha] of [[3.1, 0x00bb95, 0.75], [1.45, 0x4fdcb6, 0.62]] as const)
      this.waves.push(this.add.tileSprite(g.w / 2, g.h / 2, g.w + 7000, g.h + 5200, 'water').setTileScale(scale, scale * 0.6).setTint(color).setAlpha(alpha).setDepth(D.sea));
    g.chunks.forEach((c, i) => this.mainland.push(this.add.image(c.x, c.y, `ground${i}`).setOrigin(0).setDepth(D.ground).setVisible(false)));
    this.addCity();
    this.home = this.add.image(g.home.x, g.home.y, 'home').setOrigin(0).setDepth(D.ground + 1);
    for (let i = 0; i < PARCELS; i++) { const c = cuts[`parcel${i}`].at; this.haze.push(this.add.image(c.x, c.y, 'land', `parcel${i}`).setOrigin(0).setScale(2).setTint(HAZE).setAlpha(0.5).setDepth(D.haze).setVisible(false)); }
    for (const b of layout.boats) { const img = this.sprite('boat', b.x, b.z); this.idle({ targets: img, y: img.y + 5, angle: 1.5, duration: 1900, yoyo: true, repeat: -1, ease: 'Sine.inOut' }); }
    this.truck = { img: this.sprite('truck_s', 0, 0), shadow: this.shadow('truck_s', 0, 0) };
    this.borders = this.add.graphics().setDepth(D.border);
    this.grid = this.add.graphics().setDepth(D.grid).setVisible(false);
    this.under = this.add.graphics().setDepth(D.grid);
    this.mark = this.add.graphics().setDepth(D.mark).setAlpha(0.75);

    this.makeTextures();

    this.input.addPointer(1);
    this.input.on('pointerdown', this.down, this);
    this.input.on('pointermove', this.move, this);
    this.input.on('pointerup', this.up, this);
    this.input.on('pointerupoutside', () => { this.gesture = null; });
    this.input.on('wheel', (p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => this.zoomAt(p.x, p.y, Math.exp(-dy * 0.0012)));
    this.input.on('gameout', () => this.hover(null));
    this.scale.on('resize', () => this.refit());
    const cam = this.cameras.main;
    this.view = { w: this.scale.width, h: this.scale.height };
    cam.setZoom(this.zoomRange().start);
    const c = this.iso(15, 14, heights[1]);
    cam.centerOn(c.x, c.y);
    this.clampCamera();

    this.off.push(game.onAction((a, before, after) => this.react(a, before, after)), game.subscribe(() => this.sync()), ui.subscribe(() => { if (!ui.get().hand) this.handAt = null; this.sync(); }), ui.onUse((x, y) => this.reach({ x: x / this.scale.zoom, y: y / this.scale.zoom })), ui.onLook(t => this.look(t)), ui.onFind(t => this.find(t)), prefs.subscribe(() => this.settled()));
    this.events.once('shutdown', () => this.off.forEach(f => f()));
    this.events.once('destroy', () => this.off.forEach(f => f()));
    this.off.push(() => clearTimeout(this.holding));
    this.sync();
    if (!game.live) this.startShow();
  }

  private addCity() {
    const at = this.cache.json.get('cityInfo') as Record<string, Point>, { clouds, hideaway } = layout.city;
    const show = (o: Img) => { this.city.push(o.setVisible(false)); return o; };
    show(this.add.image(at.city.x, at.city.y, 'city').setOrigin(0).setDepth(D.ground));
    show(this.add.image(at.cityFront.x, at.cityFront.y, 'cityFront').setOrigin(0).setDepth(D.city));
    const cloud = ([x, z, size]: number[], i: number) => {
      const p = this.iso(x, z, heights[1]), img = this.setFrame(this.add.image(p.x, p.y, 's', 'cloud1'), i % 2 ? 'cloud2' : 'cloud1').setScale(size).setFlipX(i % 3 === 1).setDepth(D.cloud + z);
      this.idle({ targets: img, x: p.x + 26, duration: 5200 + ((i * 733) % 2600), yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: (i * 419) % 2000 });
      return img;
    };
    clouds.forEach((c, i) => show(cloud(c, i)));
    this.hideaway = hideaway.map(cloud);
  }
  /** Movement that never ends. It holds still while the player wants less of it. */
  private idle(config: Phaser.Types.Tweens.TweenBuilderConfig) { const t = this.tweens.add(config); this.idling.push(t); if (reduced()) t.pause(); }
  /** A setting changed. */
  private settled() {
    this.idling = this.idling.filter(t => !t.isDestroyed());
    for (const t of this.idling) if (reduced()) t.pause(); else t.resume();
    this.bordersFor = '';
    this.sync();
  }

  // ---------- placing things ----------
  private iso(x: number, z: number, h = heightAt(x, z)) {
    return { x: this.origin.x + ((x - z) * tileW) / 2, y: this.origin.y + ((x + z) * tileH) / 2 - h * layout.pxPerUnitY };
  }
  private depth = (x: number, z: number) => (x + z) * 50;
  private setFrame(img: Img, name: string) { const a = this.anchors[name]; img.setTexture(sheet(name), name).setOrigin(a.x, a.y); return img; }
  private sprite(name: string, x: number, z: number, bias = 0) {
    const p = this.iso(x, z);
    return this.setFrame(this.add.image(p.x, p.y, 's', name), name).setDepth(this.depth(x, z) + bias);
  }
  private shadow(name: string, x: number, z: number, depth = D.shadow) {
    const p = this.iso(x, z);
    return this.setFrame(this.add.image(p.x, p.y, 's', `${name}_shadow`), `${name}_shadow`).setTint(SHADOW).setBlendMode(Phaser.BlendModes.MULTIPLY).setDepth(depth);
  }
  /** Make sure `key` is on screen, showing this sprite at this spot. */
  private put(key: string, frame: string, x: number, z: number, o: { depth?: number; bias?: number; shadow?: number | null; tint?: number; h?: number; pop?: boolean } = {}) {
    const tint = o.tint ?? 0xffffff, p = this.iso(x, z, o.h), depth = o.depth ?? this.depth(x, z) + (o.bias ?? 0);
    let t = this.things.get(key);
    if (!t) {
      t = { main: this.add.image(p.x, p.y, 's'), frame: '', x, z, live: true, tint: 0xffffff };
      if (o.shadow !== null) t.shadow = this.add.image(p.x, p.y, 's').setTint(SHADOW).setBlendMode(Phaser.BlendModes.MULTIPLY).setDepth(o.shadow ?? D.shadow);
      this.things.set(key, t);
      if (frame.startsWith('palm')) this.idle({ targets: t.main, angle: { from: -0.9, to: 0.9 }, duration: 2300 + ((x * 137) % 900), yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: (z * 211) % 1500 });
    }
    t.live = true;
    if (t.frame !== frame) {
      if ((t.frame || o.pop) && !frame.startsWith('palm')) this.pop(t.main, 0.18);
      t.frame = frame;
      this.setFrame(t.main, frame);
      if (t.shadow) this.setFrame(t.shadow, `${frame}_shadow`);
    }
    if (t.tint !== tint) { t.tint = tint; t.main.setTint(tint); }
    t.x = x; t.z = z;
    t.main.setPosition(p.x, p.y).setDepth(depth);
    t.shadow?.setPosition(p.x, p.y);
    return t;
  }
  private pop(o: Phaser.GameObjects.Components.Transform & Phaser.GameObjects.GameObject, amount = 0.12) {
    this.tweens.killTweensOf(o);
    (o as unknown as Img).setScale(1);
    this.tweens.add({ targets: o, scaleX: 1 + amount * 0.6, scaleY: 1 - amount, duration: 90, yoyo: true, ease: 'Quad.out' });
  }
  private bedAt(s: GameState, i: number) { const b = this.carry?.key === `plot:${i}` ? this.carry : s.beds[i]; return { x: b.x + 0.5, z: b.z + 0.5 }; }
  /** The picture for something, facing the way the player turned it. */
  private way(s: GameState, key: string, frame: string) { return s.turned.includes(key) && this.anchors[`${frame}_t`] ? `${frame}_t` : frame; }
  /** Middle of a building, following the finger while it is carried. */
  private centre(s: GameState, id: string): Cell | null {
    const at = this.carry?.key === id ? this.carry : s.spots[id];
    return at ? { x: at.x + sizeOf(id) / 2, z: at.z + sizeOf(id) / 2 } : null;
  }

  private makeTextures() {
    const g = this.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0x5b4052, 0.25).fillCircle(48, 54, 42).fillTriangle(32, 86, 64, 86, 48, 108);
    g.fillStyle(0xfff4dc).fillCircle(48, 46, 42).fillTriangle(30, 78, 66, 78, 48, 102);
    g.generateTexture('bubble', 96, 112).clear();
    g.fillStyle(0xf8d24a).fillCircle(7, 7, 7).generateTexture('bit', 14, 14).destroy();
  }

  /** Bubbles stay big enough to read and tap when the view is zoomed right out. */
  private bubbleScale() { return Math.max(1, (0.46 * sharpness()) / this.cameras.main.zoom); }
  private bubble(id: string, x: number, y: number, icon: string, label = '') {
    let b = this.bubbles[id];
    if (!b) {
      const img = this.add.image(0, -66, icon).setDisplaySize(62, 62);
      const text = this.add.text(0, 4, '', { fontFamily: '"Baloo 2 Variable", sans-serif', fontSize: '30px', fontStyle: '800', color: '#fff4dc', stroke: '#5b4052', strokeThickness: 8, align: 'center', lineSpacing: -12 }).setOrigin(0.5, 0);
      b = this.bubbles[id] = { box: this.add.container(x, y, [this.add.image(0, 0, 'bubble').setOrigin(0.5, 1), img, text]).setDepth(D.bubble), icon: img, label: text, y };
    }
    b.box.setVisible(true).setPosition(x, b.box.y).setScale(this.bubbleScale());
    b.y = y;
    if (b.icon.texture.key !== icon) b.icon.setTexture(icon).setDisplaySize(62, 62);
    if (b.label.text !== label) b.label.setText(label);
  }

  // ---------- drawing the save ----------
  private sync() {
    const s = game.state;
    if (!s || !this.truck) return;
    const now = game.now(), edit = ui.get().edit, first = !this.things.size;
    this.lastSync = this.time.now;
    for (const t of this.things.values()) t.live = false;

    if (this.home && landOpen(s) && this.mayReveal(first)) this.reveal(s, first);
    this.haze.forEach((h, i) => { if (s.land.includes(i) && h.visible && !h.getData('going')) { if (first) h.setVisible(false); else { h.setData('going', true); this.tweens.add({ targets: h, alpha: 0, duration: 900, onComplete: () => h.setVisible(false) }); } } });
    const tintAt = (x: number, z: number) => (s.land.includes(parcelOf(x, z)) ? 0xffffff : FAR);
    WORLD.scenery.forEach((t, i) => {
      if (s.cleared.includes(i) || (this.home && !s.land.includes(parcelOf(t.x, t.z)))) return;
      const thing = this.put(`scenery:${i}`, t.s, t.x + 0.5, t.z + 0.5, { tint: tintAt(t.x, t.z) });
      // on the small island these would fall past the cliff and seem to float on the sea
      thing.shadow?.setVisible(!this.home || !(t.x === WORLD.parcel || (t.z === WORLD.parcel && levelAt(t.x, t.z) === 2)));
    });
    for (const d of s.decor) { const at = this.carry?.key === `decor:${d.id}` ? this.carry : d; this.put(`decor:${d.id}`, this.way(s, `decor:${d.id}`, d.item), at.x + 0.5, at.z + 0.5, { pop: !first }); }
    this.syncPaths(s);

    s.plots.forEach((p, i) => {
      const { x, z } = this.bedAt(s, i);
      this.put(`plot:${i}`, 'bed', x, z, { depth: D.bed, shadow: D.bedShadow, pop: !first });
      if (!p) return;
      const grown = 1 - timeLeft(p.startAt, CROPS[p.crop].seconds, now) / (CROPS[p.crop].seconds * 1000);
      this.put(`crop:${i}`, grown >= 1 ? `crop_${p.crop}2` : grown > 0.3 ? `crop_${p.crop}1` : 'crop_seed', x, z, { pop: !first });
    });

    const working = (id: string) => s.works.find(w => w.target === id);
    const ids = Object.keys(s.spots);
    for (const id of ids) {
      const { x, z } = this.centre(s, id)!;
      if (id === 'orders') { const [a, b] = s.turned.includes(id) ? [0.1, 0.68] : [0.68, 0.1]; this.put(id, this.way(s, id, 'board'), x - a, z - b); if (!this.driving) this.parkTruck(s); }
      else if (isPen(id) && s.pens[id]) this.syncPen(id, s, x, z);
      else this.put(id, this.way(s, id, levelOf(s, id) ? look(id, levelOf(s, id)) : s.buildings[id] ? id : isPen(id) ? 'site3' : 'site'), x, z, { pop: !first });
    }
    if (edit?.tool === 'place') { const n = sizeOf(edit.target) / 2; this.put('ghost', isPen(edit.target) ? `${edit.target}Back` : edit.target, edit.x + n, edit.z + n).main.setAlpha(0.85); if (isPen(edit.target)) this.put('ghost:front', `${edit.target}Front`, edit.x + n, edit.z + n, { bias: 1 }).main.setAlpha(0.85); }
    for (const [key, t] of this.things) if (!t.live) {
      this.things.delete(key);
      t.shadow?.destroy();
      this.tweens.killTweensOf(t.main);
      if (key.startsWith('scenery') || key.startsWith('decor')) this.tweens.add({ targets: t.main, scale: 0, alpha: 0.3, duration: 200, ease: 'Back.in', onComplete: () => t.main.destroy() });
      else t.main.destroy();
    }

    if (this.carry && this.carry.key !== 'ghost') { // whatever is in hand blushes where it can't go
      const { key, size, x, z } = this.carry, t = this.things.get(key), tint = canPlace(s, size, x, z, key) ? 0xffffff : 0xff9a8c;
      if (t && t.tint !== tint) { t.tint = tint; t.main.setTint(tint); }
    }
    this.syncBorders(s, !!edit);
    this.syncMarks(s, edit);
    this.syncBubbles(s, now, !!edit || !game.live);
  }

  /** Let the level up message have its moment, then show the new land once it is closed. */
  private mayReveal(first: boolean) {
    const l = this.levelled, open = ui.get().panel?.kind === 'level';
    l.at ||= this.time.now;
    l.seen ||= open;
    return first || (!open && (l.seen || this.time.now - l.at > 3000));
  }
  private reveal(s: GameState, first: boolean) {
    const old = this.home!, haze = this.haze.filter((_, i) => !s.land.includes(i));
    this.home = null;
    for (const o of [...this.mainland, ...haze, ...this.city]) o.setVisible(true);
    const fog = this.hideaway;
    this.hideaway = [];
    if (first || reduced()) fog.forEach(o => o.destroy());
    else for (const o of fog) { this.tweens.killTweensOf(o); this.tweens.add({ targets: o, alpha: 0, x: o.x - 240, duration: 1600, ease: 'Sine.in', onComplete: () => o.destroy() }); }
    const drop = () => { old.destroy(); this.textures.remove('home'); };
    if (first || reduced()) { drop(); this.zoomAt(this.scale.width / 2, this.scale.height / 2, 1); return; }
    this.tweens.add({ targets: [...this.mainland, ...this.city], alpha: { from: 0, to: 1 }, duration: 1100 });
    this.tweens.add({ targets: haze, alpha: { from: 0, to: 0.5 }, duration: 1100 });
    this.tweens.add({ targets: old, alpha: 0, delay: 1100, duration: 300, onComplete: drop });
  }

  private syncPaths(s: GameState) {
    const at = (x: number, z: number) => (isRoad(x, z) ? 'plank' : s.paths[cellNo(x, z)]);
    for (const [no, style] of Object.entries(s.paths)) {
      const { x, z } = cellAt(Number(no)), low = levelAt(x, z) === 1, v = (x * 7 + z * 13) % 3;
      const up = low && at(x - 1, z) && levelAt(x - 1, z) === 2 ? 'steps_x' : low && at(x, z - 1) && levelAt(x, z - 1) === 2 ? 'steps_z' : null;
      const alongX = +!!at(x - 1, z) + +!!at(x + 1, z) > +!!at(x, z - 1) + +!!at(x, z + 1);
      this.put(`path:${no}`, up ?? (style === 'stone' ? `path_stone_${v + 1}` : `path_plank_${alongX ? 'x' : 'z'}${(v % 2) + 1}`), x + 0.5, z + 0.5, { depth: D.path + (x + z) * 0.01, shadow: null });
    }
  }

  private diamond(g: Phaser.GameObjects.Graphics, x: number, z: number) {
    const h = heights[levelAt(x, z)], p = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([i, j]) => { const q = this.iso(x + i, z + j, h); return new Phaser.Math.Vector2(q.x, q.y); });
    g.fillPoints(p, true); g.strokePoints(p, true, true);
  }
  /** Every bit of land that isn't yours gets an outline, so it is clear what each flag stands for. The one being looked at is filled in. */
  private syncBorders(s: GameState, editing: boolean) {
    const { panel, hover } = ui.get(), picked = panel?.kind === 'land' ? panel.parcel : hover?.startsWith('land:') ? Number(hover.slice(5)) : -1;
    const key = this.home || editing || !game.live ? 'off' : `${s.land.join()} ${picked} ${permits(s) > 0} ${prefs.get().borders}`;
    if (this.bordersFor === key) return;
    this.bordersFor = key;
    const g = this.borders.clear();
    if (key === 'off') return;
    const order = Array.from({ length: PARCELS }, (_, i) => i).filter(i => !s.land.includes(i) && (prefs.get().borders || i === picked)).sort((a, b) => +(a === picked) - +(b === picked));
    for (const n of order) {
      const open = canClaim(s, n) && permits(s) > 0, on = n === picked, p = WORLD.parcel, x0 = (n % WORLD.columns) * p, z0 = Math.floor(n / WORLD.columns) * p, end = n >= PARCELS - WORLD.columns ? WORLD.map.length : z0 + p;
      const mine = (x: number, z: number) => x >= x0 && x < x0 + p && z >= z0 && z < Math.min(end, z0 + p) && levelAt(x, z) > 0;
      if (on) g.fillStyle(FITS, 0.42);
      const lines: Phaser.Math.Vector2[][] = [];
      for (let z = z0; z < z0 + p; z++) for (let x = x0; x < x0 + p; x++) {
        if (!mine(x, z)) continue;
        const h = heights[levelAt(x, z)], at = (i: number, j: number) => { const q = this.iso(x + i, z + j, h); return new Phaser.Math.Vector2(q.x, q.y); }, IN = 0.07;
        if (on) g.fillPoints([at(0, 0), at(1, 0), at(1, 1), at(0, 1)], true);
        for (const [dx, dz] of Object.values(ROTATE)) {
          if (mine(x + dx, z + dz)) continue;
          // Each side stops short at an outer corner and reaches a little further at an inner one, so the line joins up.
          const [ax, az] = [Math.abs(dz), Math.abs(dx)], reach = (way: number) => (!mine(x + ax * way, z + az * way) ? 0.5 - IN : mine(x + ax * way + dx, z + az * way + dz) ? 0.5 + IN : 0.5);
          const top = dx + dz > 0 ? Math.max(h, heights[levelAt(x + dx, z + dz)]) : h; // a hill in front hides the ground, so follow its rim
          const spot = (t: number) => { const q = this.iso(x + 0.5 + dx * (0.5 - IN) + ax * t, z + 0.5 + dz * (0.5 - IN) + az * t, top); return new Phaser.Math.Vector2(q.x, q.y); };
          lines.push([spot(-reach(-1)), spot(reach(1))]);
        }
      }
      for (const [width, color, alpha] of on ? [[16, 0x54384c, 0.35], [10, GOLD, 1]] : open ? [[6, CREAM, 0.9]] : [[4, CREAM, 0.4]]) {
        g.lineStyle(width, color, alpha);
        for (const l of lines) g.strokePoints(l);
      }
    }
  }
  /** Grid while editing, and the green or red footprint under whatever is being placed. */
  private syncMarks(s: GameState, edit: Edit | null) {
    this.grid.setVisible(!!edit);
    if (edit && this.gridFor !== s.land.join()) {
      this.gridFor = s.land.join();
      this.grid.clear().fillStyle(0xffffff, 0).lineStyle(2, 0xfff4dc, 0.3);
      for (let n = 0; n < WIDTH * WORLD.map.length; n++) { const c = cellAt(n); if (onOwnLand(s, c.x, c.z)) this.diamond(this.grid, c.x, c.z); }
    }
    this.mark.clear();
    const { panel } = ui.get(), picked = !this.carry && edit?.tool === 'move' && edit.key ? this.standing(s, edit.key) : null;
    const wild = panel?.kind === 'wild' ? this.things.get(panel.target) : null, on = picked ?? (wild ? { x: Math.floor(wild.x), z: Math.floor(wild.z), size: 1 } : null);
    this.under.clear().fillStyle(GOLD, 0.4).lineStyle(5, GOLD, 1);
    if (on) for (let j = 0; j < on.size; j++) for (let i = 0; i < on.size; i++) this.diamond(this.under, on.x + i, on.z + j);
    const c = this.carry, held: (Cell & { size: number; key?: string }) | null = c && c.key !== 'ghost' ? c : edit?.tool === 'place' ? { x: edit.x, z: edit.z, size: sizeOf(edit.target) } : null;
    if (held) {
      const ok = canPlace(s, held.size, held.x, held.z, held.key), color = ok ? FITS : 0xe2564b;
      this.mark.fillStyle(color, 0.55).lineStyle(4, ok ? 0x528c3a : 0x9f2c2c, 1);
      for (let j = 0; j < held.size; j++) for (let i = 0; i < held.size; i++) this.diamond(this.mark, held.x + i, held.z + j);
    }
    if (ui.get().hand?.tool === 'seed') { // light up every plot that could take a seed
      this.mark.fillStyle(0xf4ffd0, 0.4).lineStyle(4, 0xfff4dc, 0.9);
      s.beds.forEach((b, i) => { if (!s.plots[i]) this.diamond(this.mark, b.x, b.z); });
    }
    if (edit?.tool === 'plot') { // squares next to the field you already have, as a nudge
      this.mark.fillStyle(FITS, 0.45).lineStyle(4, CREAM, 0.9);
      const seen = new Set<number>();
      for (const b of s.beds) for (const [dx, dz] of Object.values(ROTATE)) { const x = b.x + dx, z = b.z + dz, no = cellNo(x, z); if (!seen.has(no) && !s.paths[no] && canPlace(s, 1, x, z)) { seen.add(no); this.diamond(this.mark, x, z); } }
    }
    if (edit?.tool === 'remove' && edit.key) {
      const t = this.things.get(edit.key);
      if (t) { this.mark.fillStyle(0xe2564b, 0.5).lineStyle(4, 0x9f2c2c, 1); this.diamond(this.mark, Math.floor(t.x), Math.floor(t.z)); }
    }
  }

  private syncBubbles(s: GameState, now: number, hide: boolean) {
    const shown = new Set<string>();
    const show = (id: string, x: number, y: number, icon: string, label = '') => { shown.add(id); this.bubble(id, x, y, icon, label); };
    if (!hide) {
      for (const id of Object.keys(s.spots)) {
        const c = this.centre(s, id)!, at = this.iso(c.x, c.z), img = this.things.get(id)!.main, w = s.works.find(q => q.target === id);
        const top = Math.max(img.y - img.height * img.originY + 26, at.y - 250);
        if (w) show(id, at.x, top, 'i_builder', clock(timeLeft(w.startAt, w.seconds, now)));
        else if (s.buildings[id]) { const j = s.buildings[id].queue[0]; if (j && jobDone(j, now)) show(id, at.x, top, `i_${j.recipe}`); }
        else if (s.pens[id]) {
          const pen = s.pens[id], d = ANIMALS[id];
          if (pen.includes(null) && !pen.some(f => animalReady(id, f, now)) && ui.get().hand?.id !== id) show(id, at.x, top, `i_${d.feed}`);
        } else if (id === 'orders' && s.orders.some(o => o.availableAt <= now && has(s, o.items))) show(id, img.x, top, 'i_coin');
      }
      if (!this.home && permits(s) > 0) for (let i = 0; i < PARCELS; i++) if (canClaim(s, i)) { const c = parcelCentre(i), p = this.iso(c.x, c.z, heights[1]), cost = landCost(s); show(`land:${i}`, p.x, p.y, 'i_land', `${WORLD.names[i]}\n${cost ? `${cost} coins` : 'Free'}`); }
    }
    for (const [id, b] of Object.entries(this.bubbles)) if (!shown.has(id)) b.box.setVisible(false);
  }

  private syncPen(id: string, s: GameState, x: number, z: number) {
    this.put(id, this.way(s, id, `${id}Back`), x, z, { bias: -90 });
    this.put(`${id}:front`, `${id}Front`, x, z, { bias: 80 });
    const herd = (this.herds[id] ??= []);
    while (herd.length < s.pens[id].length) {
      const at = this.roomiest(id, null, () => [Math.random() * ROAM[id] - 0.1, Math.random() * ROAM[id] - 0.05]);
      const a: Beast = { ...at, img: this.sprite(id, x, z), shadow: this.shadow(id, x, z), pip: this.add.container(0, 0, [this.add.image(0, 0, 'bubble').setOrigin(0.5, 1), this.add.image(0, -66, `i_${ANIMALS[id].makes}`)]).setDepth(D.bubble) };
      herd.push(a);
      this.wander(id, a);
    }
    const hand = ui.get().hand, now = game.now(), feeding = hand?.tool === 'feed' && hand.id === id;
    herd.forEach((a, i) => {
      const fed = s.pens[id][i], icon = animalReady(id, fed, now) ? ANIMALS[id].makes : feeding && fed === null ? ANIMALS[id].feed : null;
      a.pip.setVisible(!!icon && game.live && !ui.get().edit).setScale(this.bubbleScale() * 0.74);
      if (icon) { (a.pip.list[1] as Img).setTexture(`i_${icon}`).setDisplaySize(72, 72); (a.pip.list[0] as Img).setTint(icon === ANIMALS[id].makes ? 0xf8d24a : 0xffffff); } // gold means ready
      if (!a.img.getData('hop')) this.stand(id, a, a.x, a.z, 0);
    });
  }
  /** Animals are kept relative to the middle of their pen, so they come along when it moves. */
  private stand(id: string, a: Beast, x: number, z: number, hop: number) {
    const s = game.state, c = s && this.centre(s, id);
    if (!c) return;
    const p = this.iso(c.x + x, c.z + z, heightAt(c.x, c.z));
    a.img.setPosition(p.x, p.y - hop).setDepth(this.depth(c.x + x, c.z + z));
    a.shadow.setPosition(p.x, p.y);
    a.pip.setPosition(p.x, p.y - a.img.height * a.img.originY * 0.9);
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
      const held = ui.get().hand;
      if (held?.id === id) return this.wander(id, a); // stand still to be fed
      const { x, z } = a, at = { x, z }, far = id === 'hen' ? 0.9 : 0.6;
      const to = this.roomiest(id, a, () => [Phaser.Math.Clamp(x + (Math.random() - 0.5) * 2 * far, -0.15, ROAM[id]), Phaser.Math.Clamp(z + (Math.random() - 0.5) * 2 * far, -0.05, ROAM[id])]);
      Object.assign(a, to); // claim the spot before walking there
      const hops = Math.max(2, Math.round(Math.hypot(to.x - x, to.z - z) * (id === 'hen' ? 7 : 4)));
      a.img.setFlipX(to.x - to.z < x - z);
      this.setFrame(a.img, id); if (a.img.flipX) a.img.setOrigin(1 - this.anchors[id].x, this.anchors[id].y);
      a.img.setData('hop', true);
      this.tweens.add({
        targets: at, x: to.x, z: to.z, duration: hops * (id === 'hen' ? 150 : 270),
        onUpdate: t => this.stand(id, a, at.x, at.z, Math.abs(Math.sin(t.progress * Math.PI * hops)) * (id === 'hen' ? 9 : 5)),
        onComplete: () => { a.img.setData('hop', false); this.wander(id, a); },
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
  /** A few bits of straw or feed thrown up. */
  private scatter(x: number, y: number) {
    if (reduced()) return;
    for (let i = 0; i < 6; i++) {
      const b = this.add.image(x, y, 'bit').setDepth(D.fx).setScale(0.5 + Math.random() * 0.7), dx = (Math.random() - 0.5) * 120;
      this.tweens.add({ targets: b, x: x + dx, duration: 480, ease: 'Linear' });
      this.tweens.add({ targets: b, y: y - 40 - Math.random() * 50, duration: 200, ease: 'Quad.out', yoyo: true, hold: 0, onComplete: () => b.destroy() });
    }
  }
  private flyAt(id: string, icon: string, text: string, delay = 0) { const c = game.state && this.centre(game.state, id); if (c) { const p = this.iso(c.x, c.z); this.fly(p.x, p.y - 130, icon, text, delay); } }

  private react(a: Action, before: GameState, after: GameState) {
    const gained = (id: string) => (after.inv[id] ?? 0) - (before.inv[id] ?? 0);
    if (a.type === 'harvest') for (const i of a.plots) {
      const crop = before.plots[i]?.crop;
      if (!crop || after.plots[i]) continue;
      const q = this.bedAt(after, i), p = this.iso(q.x, q.z);
      this.fly(p.x, p.y - 40, crop, `+${CROPS[crop].yield}`); this.fly(p.x + 34, p.y + 10, 'xp', `+${CROPS[crop].xp}`, 240); this.scatter(p.x, p.y - 30); play('pop');
    }
    if (a.type === 'plant') play('plant');
    if (a.type === 'collect') {
      let n = 0;
      for (const r of Object.keys(RECIPES)) if (gained(r) > 0) this.flyAt(a.building, r, `+${gained(r)}`, 160 * n++);
      const done = before.buildings[a.building].queue.slice(0, before.buildings[a.building].queue.length - after.buildings[a.building].queue.length);
      this.flyAt(a.building, 'xp', `+${done.reduce((sum, j) => sum + RECIPES[j.recipe].xp, 0)}`, 160 * n);
      this.popThing(a.building); play('pop');
    }
    if (a.type === 'gather' || a.type === 'feed') this.herds[a.animal]?.forEach((h, i) => {
      if (before.pens[a.animal][i] === after.pens[a.animal][i]) return;
      this.pop(h.img, 0.2);
      if (a.type === 'gather') { this.fly(h.img.x, h.pip.y - 40, ANIMALS[a.animal].makes, '+1'); this.fly(h.img.x + 34, h.pip.y + 10, 'xp', `+${ANIMALS[a.animal].xp}`, 240); play('pop'); } else { this.scatter(h.img.x, h.img.y - 20); play('plant'); }
    });
    if (a.type === 'craft') { this.popThing(RECIPES[a.recipe].building); play('tap'); }
    if (a.type === 'build') play('build');
    if (a.type === 'sell') play('coins');
    if (a.type === 'move' || a.type === 'turn' || a.type === 'plot' || a.type === 'decorate' || a.type === 'store' || a.type === 'path') play('plant');
    if (a.type === 'clear') { const t = WORLD.scenery[a.scenery], p = this.iso(t.x + 0.5, t.z + 0.5); play('build'); this.fly(p.x, p.y - 40, 'xp', '+' + (SCENERY[t.s].xp)); }
    if (a.type === 'land') { play('level'); const c = parcelCentre(a.parcel); this.panTo(c.x, c.z); }
    if (a.type === 'deliver') {
      const o = before.orders.find(x => x.id === a.order)!;
      this.flyAt('orders', 'coin', `+${o.coins}`); this.flyAt('orders', 'xp', `+${o.xp}`, 220);
      play('coins'); this.drive();
    }
  }
  private popThing(key: string) { const t = this.things.get(key); if (t && !t.frame.startsWith('palm')) this.pop(t.main, 0.05); } // palms are busy swaying
  private look(target: string) {
    if (target === 'plots') target = 'field';
    const s = game.state, cam = this.cameras.main;
    if (!s) return;
    if (target === 'land') { // step back until every flag is in view
      const { min } = this.zoomRange(), z = Math.max(min, Math.min(this.scale.width / 5000, this.scale.height / 3600));
      const c = this.iso(16, 16, heights[1]);
      cam.pan(c.x, c.y, 800, 'Sine.easeInOut'); cam.zoomTo(z, 800, 'Sine.easeInOut');
      this.time.delayedCall(850, () => this.sync());
      return;
    }
    const at = target === 'field' ? this.bedAt(s, 0) : this.centre(s, target);
    if (at) this.panTo(at.x, at.z);
  }
  /** Where the field or a building is on the page, for the walkthrough's spotlight. */
  private find(target: string): Box | null {
    if (target.startsWith('land:')) { // the middle of a parcel, or its flag
      const c = parcelCentre(Number(target.slice(5))), p = this.iso(c.x, c.z, heights[1]), v = this.cameras.main.worldView, z = this.cameras.main.zoom * this.scale.zoom, flag = this.bubbles[target]?.box.visible ? 108 * this.bubbleScale() : 0;
      return { x: (p.x - v.x) * z, y: (p.y - flag - v.y) * z, w: 0, h: flag * z };
    }
    const s = game.state, keys = target === 'field' ? s?.plots.map((_, i) => `plot:${i}`) : [target, `${target}:front`], view = this.cameras.main.worldView, k = this.cameras.main.zoom * this.scale.zoom;
    const b = (keys ?? []).flatMap(id => this.things.get(id)?.main.getBounds() ?? []);
    if (!b.length) return null;
    const x = Math.min(...b.map(r => r.x)), y = Math.min(...b.map(r => r.y)), right = Math.max(...b.map(r => r.right)), bottom = Math.max(...b.map(r => r.bottom));
    return { x: (x - view.x) * k, y: (y - view.y) * k, w: (right - x) * k, h: (bottom - y) * k };
  }
  private panTo(x: number, z: number) { const p = this.iso(x, z, heights[1]); this.cameras.main.pan(p.x, p.y, 700, 'Sine.easeInOut'); }

  private cityAt(p: Point) { const w = this.cameras.main.getWorldPoint(p.x, p.y), a = (w.x - this.origin.x) / (tileW / 2), b = (w.y - this.origin.y + heights[1] * layout.pxPerUnitY) / (tileH / 2), { x, z, map } = layout.city; return !this.home && (map[Math.floor((b - a) / 2) - z]?.[Math.floor((a + b) / 2) - x] ?? '.') !== '.'; }

  /** Where the truck waits, in front of the order board whichever way that faces. */
  private bay(s: GameState) { const c = this.centre(s, 'orders')!, [a, b] = s.turned.includes('orders') ? [0.15, 0.42] : [0.42, 0.15]; return { x: c.x + a, z: c.z + b }; }
  private parkTruck(s: GameState) { this.setTruck(s.turned.includes('orders') ? 'truck_e' : 'truck_s'); const b = this.bay(s); this.truckAt(b.x, b.z); }
  private setTruck(name: string) { if (this.truck.img.frame.name !== name) { this.setFrame(this.truck.img, name); this.setFrame(this.truck.shadow, `${name}_shadow`); } }
  private truckAt(x: number, z: number) {
    const p = this.iso(x, z, levelAt(Math.floor(x), Math.floor(z)) ? undefined : heights[1]);
    this.truck.img.setPosition(p.x, p.y - Math.abs(Math.sin((x + z) * 9)) * 3 * +this.driving).setDepth(this.depth(x, z));
    this.truck.shadow.setPosition(p.x, p.y);
  }
  /** Cheapest way from the order board to the harbour road. Paths are quick, grass is slow, buildings are a last resort. */
  private route(s: GameState): Cell[] {
    const o = s.spots.orders, from = cellNo(o.x + 1, o.z + 1), goal = cellNo(WORLD.road.x, WORLD.road.z);
    const cost = new Map([[from, 0]]), back = new Map<number, number>(), open = new Set([from]);
    while (open.size) {
      const n = [...open].reduce((a, b) => (cost.get(b)! < cost.get(a)! ? b : a));
      open.delete(n);
      if (n === goal) break;
      const { x, z } = cellAt(n);
      for (const [dx, dz] of Object.values(ROTATE)) {
        const X = x + dx, Z = z + dz, m = cellNo(X, Z);
        if (X < 0 || X >= WIDTH || !levelAt(X, Z) || (this.home && !isRoad(X, Z) && !onOwnLand(s, X, Z))) continue;
        const own = X >= o.x && X < o.x + 2 && Z >= o.z && Z < o.z + 2;
        const c = cost.get(n)! + (s.paths[m] || isRoad(X, Z) ? 1 : own || !occupant(s, X, Z) ? 4 : 60) + (levelAt(X, Z) !== levelAt(x, z) ? 8 : 0);
        if (c < (cost.get(m) ?? Infinity)) { cost.set(m, c); back.set(m, n); open.add(m); }
      }
    }
    const cells: Cell[] = [];
    for (let n: number | undefined = goal; n !== undefined; n = back.get(n)) cells.unshift(cellAt(n));
    return [...cells.map(c => ({ x: c.x + 0.5, z: c.z + 0.5 })), { x: WORLD.road.x + 0.5, z: this.home ? layout.city.bridge[0] + 1.6 : layout.city.exit }];
  }
  private drive() {
    if (this.driving || !game.state) return;
    this.driving = true;
    const stops = this.route(game.state);
    stops[0] = this.bay(game.state);
    const lengths = stops.slice(1).map((b, i) => Math.hypot(b.x - stops[i].x, b.z - stops[i].z)), total = lengths.reduce((a, b) => a + b, 0);
    const at = { d: 0 };
    const move = (laden: boolean) => {
      let d = at.d, i = 0;
      while (i < lengths.length - 1 && d > lengths[i]) d -= lengths[i++];
      const a = stops[i], b = stops[i + 1], t = Math.min(1, d / lengths[i]), sign = laden ? 1 : -1, dx = (b.x - a.x) * sign, dz = (b.z - a.z) * sign;
      this.setTruck(`${laden ? 'laden' : 'truck'}_${Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'e' : 'w') : dz > 0 ? 's' : 'n'}`);
      this.truckAt(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t);
      const fade = Phaser.Math.Clamp((total - at.d) / 0.9, 0, 1);
      this.truck.img.setAlpha(fade); this.truck.shadow.setAlpha(fade);
    };
    this.setTruck(game.state.turned.includes('orders') ? 'laden_e' : 'laden_s');
    this.tweens.chain({
      targets: at, onComplete: () => { this.driving = false; this.truck.img.setAlpha(1); this.truck.shadow.setAlpha(1); this.sync(); },
      tweens: [
        { d: total, duration: total * 330, ease: 'Sine.inOut', delay: 350, onUpdate: () => move(true) },
        { d: 0, duration: total * 330, ease: 'Sine.inOut', delay: 2500, onUpdate: () => move(false) },
      ],
    });
  }

  // ---------- input ----------
  /** The land cell under a point. Terraces are checked first because they stand in front. */
  private cellUnder(p: Point, lift = 0): Cell | null {
    const w = this.cameras.main.getWorldPoint(p.x, p.y), a = (w.x - this.origin.x) / (tileW / 2);
    for (const level of [2, 1]) {
      const b = (w.y - this.origin.y + (heights[level] + lift) * layout.pxPerUnitY) / (tileH / 2), x = Math.floor((a + b) / 2), z = Math.floor((b - a) / 2);
      if (levelAt(x, z) === level) return { x, z };
    }
    return null;
  }
  private plotUnder(p: Point) { const c = this.cellUnder(p, 0.15); return c && game.state ? game.state.beds.findIndex(b => b.x === c.x && b.z === c.z) : -1; }
  /** Front-most thing whose picture is solid under the point. */
  private pick(p: Point): string | null {
    const w = this.cameras.main.getWorldPoint(p.x, p.y);
    let best: string | null = null, depth = -Infinity;
    for (const [key, { main: m }] of this.things) {
      if (key.startsWith('path:') || m.depth <= depth) continue;
      const x = w.x - (m.x - m.width * m.originX), y = w.y - (m.y - m.height * m.originY);
      if (x < 0 || y < 0 || x >= m.width || y >= m.height || !((this.textures.getPixelAlpha(x, y, m.texture.key, m.frame.name) ?? 0) > 40)) continue;
      best = key; depth = m.depth;
    }
    if (best) return best.replace(/^crop:/, 'plot:').replace(/:front$/, '');
    const c = this.cellUnder(p);
    return c && game.state ? occupant(game.state, c.x, c.z) : null;
  }

  private down(p: Phaser.Input.Pointer) {
    this.glide.set(0);
    if (this.input.pointer1.isDown && this.input.pointer2.isDown) { this.gesture = null; if (this.carry) { this.carry = null; this.sync(); } this.pinch = this.span(); return; }
    const s = game.state, { edit, hand } = ui.get();
    if (!s) return;
    let mode: Mode = 'pan';
    if (edit) mode = this.editDown(s, edit, p);
    else if (hand) { mode = 'hand'; this.handAt = null; }
    this.gesture = { mode, x: p.x, y: p.y, lastX: p.x, lastY: p.y, moved: false, done: new Set() };
    clearTimeout(this.holding);
    if (mode === 'pan' && !edit && game.live) this.holding = setTimeout(() => this.lift(p), HOLD);
    this.work(p);
  }
  private editDown(s: GameState, edit: Edit, p: Point): Mode {
    const c = this.cellUnder(p);
    if (edit.tool === 'path') return c && onOwnLand(s, c.x, c.z) && !occupant(s, c.x, c.z) ? 'path' : 'pan';
    if (edit.tool === 'remove') return c && s.paths[cellNo(c.x, c.z)] && !this.pick(p) ? 'lift' : 'pan';
    if (edit.tool === 'place') {
      const n = sizeOf(edit.target), on = this.pick(p) === 'ghost' || (c && c.x >= edit.x && c.x < edit.x + n && c.z >= edit.z && c.z < edit.z + n);
      if (!on) return 'pan';
      this.carry = { key: 'ghost', size: n, x: edit.x, z: edit.z, dx: c ? c.x - edit.x : 0, dz: c ? c.z - edit.z : 0 };
      return 'carry';
    }
    if (edit.tool === 'move') {
      const key = this.pick(p), at = key && this.standing(s, key);
      if (!key || !at) return 'pan';
      this.carry = { key, ...at, dx: c ? c.x - at.x : 0, dz: c ? c.z - at.z : 0 };
      if (edit.key !== key) ui.set({ edit: { tool: 'move', key } }); // redraws through the ui listener
      else this.sync();
      return 'carry';
    }
    return 'pan';
  }
  /** Where something that can be moved is, and how many squares it covers each way. */
  private standing(s: GameState, key: string): (Cell & { size: number }) | null {
    const at = s.spots[key] ?? (key.startsWith('plot:') ? s.beds[Number(key.slice(5))] : s.decor.find(d => `decor:${d.id}` === key));
    return at ? { x: at.x, z: at.z, size: s.spots[key] ? sizeOf(key) : 1 } : null;
  }
  /** A finger has rested on a building or decoration for a moment, so pick it up. */
  private lift(p: Phaser.Input.Pointer) {
    const s = game.state, g = this.gesture, { edit, hand } = ui.get(), key = this.pick(p);
    if (!s || !g || g.mode !== 'pan' || g.moved || !p.isDown || edit || hand || !key || key.startsWith('plot:') || !this.standing(s, key)) return;
    play('tap'); navigator.vibrate?.(15);
    ui.edit({ tool: 'move', key });
    g.mode = this.editDown(s, { tool: 'move', key }, p);
    this.popThing(key);
  }
  private span() { const a = this.input.pointer1, b = this.input.pointer2; return { span: Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }

  /** Whatever the current gesture does to the spot under the finger. */
  private work(p: Point) {
    const g = this.gesture, s = game.state;
    if (!g || g.mode === 'pan' || !s) return;
    if (g.mode === 'carry') return this.haul(p);
    if (g.mode === 'hand') return this.reach(p);
    if (g.mode === 'path' || g.mode === 'lift') {
      const c = this.cellUnder(p), edit = ui.get().edit;
      if (!c) return;
      const no = cellNo(c.x, c.z), style = g.mode === 'path' && edit?.tool === 'path' ? edit.style : null;
      if (g.done.has(no) || (style ? s.paths[no] === style || !onOwnLand(s, c.x, c.z) || !!occupant(s, c.x, c.z) : !s.paths[no])) return;
      g.done.add(no);
      if (!game.dispatch({ type: 'path', style, cells: [no] })) this.gesture = null;
      return;
    }
  }
  /** Use the tool in hand on everything between the last point and this one, so a fast swipe misses nothing. */
  private reach(p: Point) {
    const from = this.handAt ?? p, steps = Math.ceil(Phaser.Math.Distance.Between(from.x, from.y, p.x, p.y) / (30 * this.cameras.main.zoom)) || 1;
    this.handAt = { x: p.x, y: p.y };
    for (let k = 1; k <= steps; k++) if (!this.touch({ x: Phaser.Math.Linear(from.x, p.x, k / steps), y: Phaser.Math.Linear(from.y, p.y, k / steps) })) return;
  }
  /** Use the tool on one spot. False once there is no more to do. */
  private touch(p: Point): boolean {
    const s = game.state, { hand } = ui.get(), now = game.now();
    if (!s || !hand) return false;
    let action: Action | null = null;
    if (hand.tool === 'scythe' || hand.tool === 'seed') {
      const i = this.plotUnder(p);
      if (i >= 0 && (hand.tool === 'scythe' ? isRipe(s.plots[i], now) : !s.plots[i])) action = hand.tool === 'scythe' ? { type: 'harvest', plots: [i] } : { type: 'plant', crop: hand.id, plots: [i] };
    } else {
      const w = this.cameras.main.getWorldPoint(p.x, p.y), near = 16 / (this.cameras.main.zoom * this.scale.zoom), wants = (f: number | null) => (hand.tool === 'feed' ? f === null : animalReady(hand.id, f, now));
      const i = (this.herds[hand.id] ?? []).findIndex((a, n) => { // the animal itself, or the bubble over it
        const b = a.img.getBounds();
        return wants(s.pens[hand.id][n]) && w.x > b.x - near && w.x < b.right + near && w.y > a.pip.y - 100 * a.pip.scale && w.y < b.bottom + near;
      });
      if (i >= 0) action = { type: hand.tool === 'feed' ? 'feed' : 'gather', animal: hand.id, which: [i] };
    }
    if (!action) return true;
    if (!game.dispatch(action)) { ui.drop(); return false; } // stop, rather than say why for every plot
    const after = game.state!, left = hand.tool === 'scythe' ? after.plots.some(q => isRipe(q, now)) : hand.tool === 'seed' ? after.plots.includes(null)
      : hand.tool === 'feed' ? after.pens[hand.id].includes(null) : after.pens[hand.id].some(f => animalReady(hand.id, f, now));
    if (!left && hand.stuck) ui.drop();
    return left;
  }
  private haul(p: Point) {
    const k = this.carry, c = this.cellUnder(p), edit = ui.get().edit;
    if (!k || !c) return;
    const x = c.x - k.dx, z = c.z - k.dz;
    if (x === k.x && z === k.z) return;
    k.x = x; k.z = z;
    if (edit?.tool === 'place') ui.set({ edit: { ...edit, x, z } }); // redraws through the ui listener
    else this.sync();
  }

  private move(p: Phaser.Input.Pointer) {
    const cam = this.cameras.main;
    if (this.input.pointer1.isDown && this.input.pointer2.isDown) { // two fingers zoom and drag the view, in any mode
      const now = this.span(), was = this.pinch;
      if (was) { cam.scrollX -= (now.x - was.x) / cam.zoom; cam.scrollY -= (now.y - was.y) / cam.zoom; this.zoomAt(now.x, now.y, now.span / was.span); }
      this.pinch = now;
      return;
    }
    const g = this.gesture;
    if (!p.isDown && !p.wasTouch) this.hover(p);
    if (!g || !p.isDown) return;
    if (ui.get().hover) ui.set({ hover: null });
    if (!g.moved && Phaser.Math.Distance.Between(p.x, p.y, g.x, g.y) > 9 * sharpness()) g.moved = true;
    const fromX = g.lastX, fromY = g.lastY;
    g.lastX = p.x; g.lastY = p.y;
    if (g.mode !== 'pan') { // fill gaps between move events on a fast swipe
      const steps = g.mode === 'carry' ? 1 : Math.ceil(Phaser.Math.Distance.Between(fromX, fromY, p.x, p.y) / (30 * cam.zoom)) || 1;
      for (let k = 1; k <= steps; k++) this.work({ x: Phaser.Math.Linear(fromX, p.x, k / steps), y: Phaser.Math.Linear(fromY, p.y, k / steps) });
      return;
    }
    if (!g.moved) return;
    const dx = (p.x - fromX) / cam.zoom, dy = (p.y - fromY) / cam.zoom;
    cam.scrollX -= dx; cam.scrollY -= dy;
    this.glide.set(dx, dy);
    this.lastPan = this.time.now;
    this.clampCamera();
  }
  /** Works out what the mouse is resting on. A finger never gets here. */
  private hover(p: Point | null) {
    if (p && this.time.now - this.hoverAt < 50) return;
    this.hoverAt = this.time.now;
    const s = game.state, { panel, hand, edit, hover } = ui.get();
    let key: string | null = null;
    if (p && s && game.live && !hand && !edit && (!panel || panel.kind === 'land')) {
      const c = this.cellUnder(p), parcel = c ? parcelOf(c.x, c.z) : -1, on = this.pick(p), bed = this.plotUnder(p);
      if (!this.home && parcel >= 0 && !s.land.includes(parcel)) key = `land:${parcel}`;
      else if (on && s.spots[on]) key = on;
      else if (bed >= 0) key = `plot:${bed}`;
      else if (on?.startsWith('scenery:')) key = on;
      else { const w = this.cameras.main.getWorldPoint(p.x, p.y); if (this.truck.img.getBounds().contains(w.x, w.y) && !this.driving) key = 'orders'; }
      this.input.setDefaultCursor(key || this.cityAt(p) ? 'pointer' : 'default');
    }
    if (key !== hover) ui.set({ hover: key });
  }
  private up(p: Phaser.Input.Pointer) {
    const g = this.gesture, k = this.carry;
    this.gesture = null; this.pinch = null; this.carry = null;
    clearTimeout(this.holding);
    if (g?.mode === 'carry' && k && k.key !== 'ghost') {
      const at = this.standing(game.state!, k.key);
      if (at && (at.x !== k.x || at.z !== k.z)) game.dispatch({ type: 'move', key: k.key, x: k.x, z: k.z });
      this.sync(); // springs back if it was refused
      return;
    }
    if (g?.mode === 'hand') { this.handAt = null; if (!g.moved && ui.get().hand && !this.useful(p)) ui.drop(); return; } // a tap away from the work puts it down
    if (!g || g.mode !== 'pan') return;
    if (g.moved) { if (reduced() || this.time.now - this.lastPan > 60) this.glide.set(0); return; } // only a flick keeps going
    this.glide.set(0);
    const { edit } = ui.get();
    if (edit) this.editTap(edit, p); else this.tap(p);
  }
  private useful(p: Point) { const h = ui.get().hand!, c = this.cellUnder(p); return this.plotUnder(p) >= 0 ? !h.id || h.tool === 'seed' : !!c && !!game.state && occupant(game.state, c.x, c.z) === h.id; }
  private editTap(edit: Edit, p: Point) {
    const s = game.state!, c = this.cellUnder(p), key = this.pick(p);
    if (edit.tool === 'place' && c) { const o = Math.floor((sizeOf(edit.target) - 1) / 2); ui.set({ edit: { ...edit, x: c.x - o, z: c.z - o } }); return; }
    if (edit.tool === 'plot' && c) { if (game.dispatch({ type: 'plot', x: c.x, z: c.z }) && !plotsLeft(game.state!)) ui.edit(null); return; }
    if (edit.tool === 'decor' && c) { game.dispatch({ type: 'decorate', item: edit.item, x: c.x, z: c.z }); return; }
    if (edit.tool === 'path') return game.notice('Paths go on empty ground you own.');
    if (edit.tool === 'move' && edit.key && !key) return ui.set({ edit: { tool: 'move' } });
    if (edit.tool === 'move' && key?.startsWith('scenery:')) return game.notice('Wild trees and rocks stay put. Use Remove to clear them.');
    if (edit.tool === 'remove') {
      if (key?.startsWith('scenery:') || key?.startsWith('decor:')) {
        if (key.startsWith('scenery:')) { const t = WORLD.scenery[Number(key.slice(8))]; if (!onOwnLand(s, t.x, t.z)) return game.notice('Claim this land first.'); }
        play('tap'); ui.set({ edit: { tool: 'remove', key } });
      } else { ui.set({ edit: { tool: 'remove' } }); if (key) game.notice('Buildings and plots can be moved, not removed.'); }
    }
  }
  private tap(p: Point) {
    const s = game.state;
    if (!s) return;
    const w = this.cameras.main.getWorldPoint(p.x, p.y), k = this.bubbleScale();
    for (const [id, b] of Object.entries(this.bubbles)) if (b.box.visible && Math.abs(w.x - b.box.x) < 52 * k && w.y < b.box.y + (id.startsWith('land:') ? 66 : 34) * k && w.y > b.box.y - 108 * k) return id.startsWith('land:') ? ui.open({ kind: 'land', parcel: Number(id.slice(5)) }) : this.tapSite(id, s);
    for (const [id, herd] of Object.entries(this.herds)) if (s.pens[id] && herd.some(a => a.pip.visible && Math.abs(w.x - a.pip.x) < 52 * a.pip.scale && w.y < a.pip.y + 10 && w.y > a.pip.y - 108 * a.pip.scale)) return this.tapSite(id, s);
    const c = this.cellUnder(p), parcel = c ? parcelOf(c.x, c.z) : -1;
    if (!this.home && parcel >= 0 && !s.land.includes(parcel)) { play('tap'); return ui.open({ kind: 'land', parcel }); }
    const i = this.plotUnder(p);
    if (i >= 0) { play('tap'); return ui.open(s.plots[i] && !isRipe(s.plots[i], game.now()) ? { kind: 'plot', index: i } : { kind: 'tools', target: `plot:${i}` }); }
    const key = this.pick(p);
    if (key && s.spots[key]) return this.tapSite(key, s);
    if (key?.startsWith('scenery:')) { this.popThing(key); play('tap'); return ui.open({ kind: 'wild', target: key }); }
    if (key?.startsWith('decor:')) { this.popThing(key); game.notice(`Hold it to move ${canTurn(key, s.decor.find(d => `decor:${d.id}` === key)?.item) ? 'or rotate ' : ''}it.`); }
    if (Phaser.Geom.Rectangle.Contains(this.truck.img.getBounds(), w.x, w.y)) return this.tapSite('orders', s);
    ui.open(null);
    if (this.cityAt(p)) { play('tap'); game.notice('That is the city. Trading with other farmers is still being built.'); }
  }
  private tapSite(id: string, s: GameState) {
    const now = game.now();
    play('tap');
    if (!s.pens[id]) this.popThing(id);
    if (id === 'orders') return ui.open({ kind: 'orders' });
    if (id === 'farmhouse') return ui.open({ kind: 'farmhouse' });
    if (id === 'silo' || id === 'barn') return ui.open({ kind: 'store', tab: id });
    if (s.buildings[id]) {
      if (s.buildings[id].queue[0] && jobDone(s.buildings[id].queue[0], now)) { game.dispatch({ type: 'collect', building: id }); return; }
      return ui.open({ kind: 'building', id });
    }
    if (s.pens[id]) {
      if (s.pens[id].some(f => f === null || animalReady(id, f, now))) return ui.open({ kind: 'tools', target: id });
      return ui.open({ kind: 'pen', id });
    }
    ui.open({ kind: 'build' });
  }

  // ---------- camera ----------
  /** The screen changed size or sharpness. Keep looking at the same spot from the same height. */
  private refit() {
    const cam = this.cameras.main, { width, height } = this.scale, k = sharpness() / this.sharp;
    cam.scrollX += (this.view.w - width) / 2; cam.scrollY += (this.view.h - height) / 2;
    this.view = { w: width, h: height };
    this.sharp *= k;
    cam.setZoom(cam.zoom * k);
    this.clampCamera();
  }
  private zoomRange() {
    const { width, height } = this.scale, dpr = sharpness();
    const min = Math.max(width / (this.origin.w + 500), Math.min(height / (this.origin.h + 700), width / 2600), 0.13) * (this.home ? 1.7 : 1); // no point showing a new player miles of sea
    return { min, max: Math.max(min * 1.2, 0.95 * dpr), start: Phaser.Math.Clamp(Math.max(width / 2300, 0.48 * dpr), min, 0.95 * dpr) };
  }
  private zoomAt(x: number, y: number, factor: number) {
    const cam = this.cameras.main, { min, max } = this.zoomRange(), before = cam.zoom, z = Phaser.Math.Clamp(before * factor, min, max);
    const cx = this.scale.width / 2, cy = this.scale.height / 2;
    cam.scrollX += (x - cx) * (1 / before - 1 / z); cam.scrollY += (y - cy) * (1 / before - 1 / z);
    cam.setZoom(z);
    for (const b of Object.values(this.bubbles)) b.box.setScale(this.bubbleScale());
    this.clampCamera();
  }
  private clampCamera() {
    const cam = this.cameras.main, { width, height } = this.scale;
    const o = this.origin, [x0, x1, y0, y1] = this.home ? [o.x - 1300, o.x + 1100, o.y + 760, o.y + 2150] : [60, o.w - 500, 260, o.h - 300];
    cam.scrollX = Phaser.Math.Clamp(cam.scrollX, x0 - width / 2, x1 - width / 2);
    cam.scrollY = Phaser.Math.Clamp(cam.scrollY, y0 - height / 2, y1 - height / 2);
  }

  /** Carrying a tool to the edge of the screen slides the farm along. */
  private edge(delta: number) {
    const hand = ui.get().hand, p = this.handAt;
    if (!hand || !p || (hand.stuck && this.gesture?.mode !== 'hand')) return;
    const { width, height } = this.scale, m = 44 / this.scale.zoom, push = (v: number, size: number) => (v < m ? v / m - 1 : v > size - m ? 1 - (size - v) / m : 0), dx = push(p.x, width), dy = push(p.y, height), cam = this.cameras.main;
    if (!dx && !dy) return;
    const step = (0.45 * delta) / this.scale.zoom / cam.zoom;
    cam.scrollX += dx * step; cam.scrollY += dy * step;
    this.clampCamera();
    this.handAt = null; this.reach(p);
  }

  /** Behind the login screens: sunset to morning, a wandering camera and a busy truck. */
  private startShow() {
    const o = this.origin, still = reduced(), c = this.iso(15, 15, heights[1]), cam = this.cameras.main;
    const sky = evening(this, [...this.things.values()].map(t => t.main), { x: c.x, y: c.y, w: o.w + 5200, h: o.h + 5200 }, still), start = this.time.now;
    cam.setZoom(this.zoomRange().start * 0.92);
    this.show = time => {
      const t = still ? 0 : (time - start) / 1000, p = this.iso(15 + Math.sin(t / 15) * 3.2, 14.5 + Math.sin(t / 11) * 3, heights[1]);
      cam.centerOn(p.x, p.y);
      this.clampCamera();
      sky(time - start);
    };
    if (!still) { this.time.delayedCall(1500, () => this.drive()); this.time.addEvent({ delay: 9000, loop: true, callback: () => this.drive() }); }
  }

  update(time: number, delta: number) {
    this.show?.(time);
    if (time - this.lastSync > 500) this.sync();
    if (!reduced()) { this.waves[0].tilePositionX += delta * 0.004; this.waves[1].tilePositionX -= delta * 0.007; this.waves[1].tilePositionY += delta * 0.003; }
    const bob = reduced() ? 0 : Math.sin(time / 260) * 5;
    for (const b of Object.values(this.bubbles)) b.box.y = b.y + (b.label.text ? 0 : bob);
    for (const herd of Object.values(this.herds)) for (const a of herd) if (a.pip.visible) a.pip.y += Math.cos(time / 260) * 0.25;
    this.edge(delta);
    if (!this.gesture && this.glide.length() > 0.3) {
      const cam = this.cameras.main;
      cam.scrollX -= this.glide.x; cam.scrollY -= this.glide.y;
      this.glide.scale(Math.exp(-delta / 130));
      this.clampCamera();
    }
  }
}
