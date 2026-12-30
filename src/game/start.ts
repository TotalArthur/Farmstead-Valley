import Phaser from 'phaser';
import { prefs, sharpness } from '@/client/prefs';
import { FarmScene } from './FarmScene';

/** Draws at the screen's real pixel density, which keeps the pre-rendered art crisp. */
export function startGame(parent: HTMLElement) {
  const size = () => ({ width: Math.max(1, Math.round(parent.clientWidth * sharpness())), height: Math.max(1, Math.round(parent.clientHeight * sharpness())) });
  const phaser = new Phaser.Game({
    type: Phaser.WEBGL, parent, scene: FarmScene, banner: false, audio: { noAudio: true }, backgroundColor: '#00c49a',
    scale: { mode: Phaser.Scale.NONE, ...size(), zoom: 1 / sharpness() },
    render: { antialias: true, roundPixels: false, powerPreference: 'default' },
    input: { activePointers: 2 },
  });
  const refit = () => { const s = size(); phaser.scale.setZoom(1 / sharpness()); phaser.scale.resize(s.width, s.height); };
  const fit = new ResizeObserver(refit);
  fit.observe(parent);
  let sharp = sharpness();
  const off = prefs.subscribe(() => { if (sharp !== sharpness()) { sharp = sharpness(); refit(); } });
  return () => { fit.disconnect(); off(); phaser.destroy(true); };
}
