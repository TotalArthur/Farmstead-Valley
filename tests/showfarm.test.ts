import { expect, it } from 'vitest';
import { canPlace, cellNo, sizeOf } from '@/core/land';
import { settle } from '@/core/engine';
import { showFarm } from '@/client/showfarm';

it('the farm behind the login obeys the same map rules as a real one', () => {
  const s = showFarm(1e12), bad: string[] = [];
  const check = (key: string, size: number, x: number, z: number) => { if (!canPlace(s, size, x, z, key)) bad.push(`${key} ${x},${z}`); };
  for (const [id, c] of Object.entries(s.spots)) check(id, sizeOf(id), c.x, c.z);
  s.beds.forEach((b, i) => check(`plot:${i}`, 1, b.x, b.z));
  for (const d of s.decor) check(`decor:${d.id}`, 1, d.x, d.z);
  expect(bad).toEqual([]);
  expect(s.decor.filter(d => s.paths[cellNo(d.x, d.z)])).toEqual([]);
  expect(settle(s, 1e12 + 1e9)).toBe(s);
});
