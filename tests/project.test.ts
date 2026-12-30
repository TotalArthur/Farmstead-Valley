import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { CROPS } from '@/core/config';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const { version } = JSON.parse(read('package.json'));
const colours = new Map((JSON.parse(read('design/tokens.json')).color.tokens as { name: string; value: string }[]).map(t => [t.name, t.value]));

it('has an update log entry for this version, newest first', () => {
  const entries = [...read('CHANGELOG.md').matchAll(/^## (\d+\.\d+\.\d+) \((\d{4}-\d{2}-\d{2})\)$/gm)].map(m => m[1]);
  expect(entries[0]).toBe(version);
  const rank = (v: string) => v.split('.').reduce((n, p) => n * 1000 + Number(p), 0);
  expect(entries).toEqual([...new Set(entries)].sort((a, b) => rank(b) - rank(a)));
  expect(JSON.parse(read('package-lock.json')).version).toBe(version);
});
it('shows the version in Settings', () => expect(read('src/ui/Settings.tsx')).toContain('Version {VERSION}'));
it('uses the interface colours in design/tokens.json', () => {
  const css = read('src/app/globals.css');
  const vars = [...css.slice(0, css.indexOf('}')).matchAll(/--([\w-]+): (#\w+)/g)];
  expect(vars.length).toBeGreaterThan(20);
  for (const [, name, value] of vars) expect(colours.get(name), name).toBe(value);
});
it('uses the scene colours in design/tokens.json', () => {
  const scene = read('src/game/FarmScene.ts');
  for (const name of ['sea', 'sea-deep', 'sea-light', 'shadow', 'haze', 'far', 'fits', 'blocked']) expect(scene, name).toContain(`0x${colours.get(name)!.slice(1)}`);
  expect(read('tools/art/ground.js')).toContain(colours.get('foam'));
});
it('keeps a texture for every sprite', () => {
  const frames = Object.keys(JSON.parse(read('public/assets/sprites.json')).frames).filter(f => !/_(shadow|t)$/.test(f));
  expect(readdirSync(new URL('../design/textures', import.meta.url)).map(f => f.replace('.png', '')).sort()).toEqual(frames.sort());
  for (const crop of Object.keys(CROPS)) expect(existsSync(new URL(`../public/assets/icons/${crop}.webp`, import.meta.url))).toBe(true);
});
