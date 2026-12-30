import Phaser from 'phaser';
import { FarmScene } from './FarmScene';

/** Draws at the screen's real pixel density, which keeps the pre-rendered art crisp. */
export function startGame(parent: HTMLElement) {
  const dpr = () => Math.min(devicePixelRatio || 1, 2.5);
  const size = () => ({ width: Math.max(1, Math.round(parent.clientWidth * dpr())), height: Math.max(1, Math.round(parent.clientHeight * dpr())) });
  const phaser = new Phaser.Game({
    type: Phaser.WEBGL, parent, scene: FarmScene, banner: false, audio: { noAudio: true }, backgroundColor: '#00c49a',
    scale: { mode: Phaser.Scale.NONE, ...size(), zoom: 1 / dpr() },
    render: { antialias: true, roundPixels: false, powerPreference: 'default' },
    input: { activePointers: 2 },
  });
  const fit = new ResizeObserver(() => { const s = size(); phaser.scale.setZoom(1 / dpr()); phaser.scale.resize(s.width, s.height); });
  fit.observe(parent);
  return () => { fit.disconnect(); phaser.destroy(true); };
}
