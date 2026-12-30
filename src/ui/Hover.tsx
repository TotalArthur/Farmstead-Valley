import { useLayoutEffect, useRef } from 'react';
import type { GameState } from '@/core/engine';
import { status } from '@/client/status';
import { ui, useNow } from '@/client/ui';

/** A small label over whatever the mouse is resting on, with a bar if it is getting on with something. */
export function Hover({ s, target }: { s: GameState; target: string }) {
  const now = useNow(), box = useRef<HTMLDivElement>(null), info = status(s, target, now), shown = !!info;
  useLayoutEffect(() => {
    let id = 0;
    const loop = () => {
      const el = box.current, b = ui.find(target);
      if (el && b) {
        const w = el.offsetWidth, h = el.offsetHeight, above = b.y - h - 10, y = above > 70 ? above : Math.min(b.y + b.h + 10, innerHeight - h - 8);
        el.style.transform = `translate(${Math.round(Math.min(Math.max(b.x + b.w / 2 - w / 2, 8), innerWidth - w - 8))}px, ${Math.round(y)}px)`;
      }
      id = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(id);
  }, [target, shown]);
  if (!info) return null;
  return (
    <div className="hover" ref={box} role="status">
      <b>{info.title}</b>{info.note && <span>{info.note}</span>}
      {info.done !== undefined && <div className="bar"><i style={{ width: `${info.done * 100}%` }} /><b>{info.label}</b></div>}
    </div>
  );
}
