import type { PointerEvent } from 'react';
import { play } from './sound';
import { ui, type Hand } from './ui';

/** Where the finger or mouse is, in page pixels. */
export const finger = { x: 0, y: 0 };
let stop = () => {};

/**
 * Pick a tool up off a tray. Hold and drag to use it straight away, or tap once to keep it in hand and drag on the farm.
 * The tray stays in the page, just hidden, because a phone stops sending moves if the thing first touched goes away.
 */
export function pickUp(e: PointerEvent, hand: Omit<Hand, 'stuck'>) {
  if (e.button) return;
  e.preventDefault();
  stop();
  play('tap');
  const id = e.pointerId, from = { x: e.clientX, y: e.clientY };
  let moved = false;
  Object.assign(finger, from);
  ui.set({ hand: { ...hand, stuck: false } });
  const move = (m: globalThis.PointerEvent) => {
    if (m.pointerId !== id) return;
    finger.x = m.clientX; finger.y = m.clientY;
    moved ||= Math.hypot(finger.x - from.x, finger.y - from.y) > 10;
    if (moved && ui.get().hand) ui.use(finger.x, finger.y);
  };
  const up = (m: globalThis.PointerEvent) => {
    if (m.pointerId !== id) return;
    stop();
    const held = ui.get().hand;
    if (held && !moved && m.type === 'pointerup') ui.set({ hand: { ...held, stuck: true }, panel: null });
    else if (held) ui.drop();
  };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  stop = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); stop = () => {}; };
}
