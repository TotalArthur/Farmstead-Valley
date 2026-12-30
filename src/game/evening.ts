import Phaser from 'phaser';

type Img = Phaser.GameObjects.Image;
/** Windows and lanterns that light up, and chimneys, as shares of each picture's width and height. */
const LIGHTS: Record<string, [number, number][]> = {
  farmhouse10: [[0.855, 0.835], [0.41, 0.735], [0.635, 0.845], [0.7, 0.535], [0.29, 0.475], [0.42, 0.54], [0.34, 0.802], [0.052, 0.655]], bakery: [[0.735, 0.69]], dairy: [[0.73, 0.64]], sugarMill: [[0.75, 0.626]],
  feedMill: [[0.557, 0.557]], barn5: [[0.175, 0.605], [0.3, 0.685], [0.43, 0.745], [0.43, 0.255], [0.575, 0.255]], lamp: [[0.5, 0.22]],
};
const CHIMNEYS: Record<string, [number, number]> = { farmhouse10: [0.4, 0.17], bakery: [0.43, 0.02] };
/** The light over the island, and how brightly the lamps burn. Starts at sunset. */
const SKY = [{ tint: 0xffb48c, lamps: 0.55 }, { tint: 0xa285d0, lamps: 0.95 }, { tint: 0x6680d8, lamps: 1 }, { tint: 0xf0a7b4, lamps: 0.6 }, { tint: 0xfff1d6, lamps: 0.1 }];
const STEP = 13_000, GLOW = 0xffc46b, DEPTH = 9600;

/** Turns the farm into the scene behind the login screens. Returns what to run every frame. */
export function evening(scene: Phaser.Scene, pictures: Img[], area: { x: number; y: number; w: number; h: number }, still: boolean) {
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  // Rings of flat light, to match the flat facets of the art.
  for (const [r, a] of [[64, 0.045], [55, 0.055], [46, 0.07], [37, 0.09], [28, 0.12], [19, 0.18], [11, 0.4]]) g.fillStyle(0xffffff, a).fillCircle(64, 64, r);
  g.generateTexture('glow', 128, 128).clear();
  g.fillStyle(0xfff4dc).fillPoints([[20, 0], [36, 7], [40, 22], [30, 37], [12, 39], [0, 25], [4, 8]].map(([x, y]) => new Phaser.Math.Vector2(x, y)), true).generateTexture('puff', 40, 40).destroy();

  const sky = scene.add.rectangle(area.x, area.y, area.w, area.h, 0xffffff).setBlendMode(Phaser.BlendModes.MULTIPLY).setDepth(DEPTH);
  const at = (m: Img, [x, y]: [number, number]) => ({ x: m.x + (x - m.originX) * m.width, y: m.y + (y - m.originY) * m.height });
  const lamp = (x: number, y: number, size: number) => scene.add.image(x, y, 'glow').setTint(GLOW).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH + 1).setScale(size);
  const lights = pictures.flatMap(m => (LIGHTS[m.frame.name] ?? []).map(spot => { const p = at(m, spot); return lamp(p.x, p.y, m.frame.name === 'lamp' ? 1.9 : 0.8); }));

  const flies = still ? [] : Array.from({ length: 46 }, () => ({ img: lamp(0, 0, 0.17), x: area.x + (Math.random() - 0.5) * 2600, y: area.y + (Math.random() - 0.5) * 1900, a: Math.random() * 6.3, b: 0.5 + Math.random() }));
  if (!still) for (const m of pictures) {
    const top = CHIMNEYS[m.frame.name];
    if (!top) continue;
    const p = at(m, top);
    scene.time.addEvent({ delay: 1100, loop: true, callback: () => {
      const puff = scene.add.image(p.x, p.y, 'puff').setDepth(DEPTH - 1).setScale(0.35).setAlpha(0.85);
      scene.tweens.add({ targets: puff, x: p.x + 70 + Math.random() * 40, y: p.y - 190, scale: 1.25, angle: 80, alpha: 0, duration: 4200, ease: 'Sine.out', onComplete: () => puff.destroy() });
    } });
  }

  const from = new Phaser.Display.Color(), to = new Phaser.Display.Color();
  return (time: number) => {
    const t = still ? 0.8 : time / STEP, i = Math.floor(t) % SKY.length, a = SKY[i], b = SKY[(i + 1) % SKY.length], k = Phaser.Math.Easing.Sine.InOut(t % 1);
    from.setFromRGB(Phaser.Display.Color.IntegerToRGB(a.tint)); to.setFromRGB(Phaser.Display.Color.IntegerToRGB(b.tint));
    const c = Phaser.Display.Color.Interpolate.ColorWithColor(from, to, 1, k);
    sky.setFillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b));
    const lit = Phaser.Math.Linear(a.lamps, b.lamps, k);
    lights.forEach((l, n) => l.setAlpha(lit * (still ? 1 : 0.93 + 0.07 * Math.sin(time / 230 + n * 2))));
    for (const f of flies) f.img.setPosition(f.x + Math.sin(time / 2600 * f.b + f.a) * 110, f.y + Math.cos(time / 1900 * f.b + f.a) * 60).setAlpha(lit * Math.max(0, Math.sin(time / 700 * f.b + f.a)));
  };
}
