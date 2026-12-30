import { useEffect, useRef, useState } from 'react';
import { game, rememberTour } from '@/client/game';
import { play } from '@/client/sound';
import { ui, type Box } from '@/client/ui';
import { Button, Icon, Sheet } from './Bits';

/** `on` is something on the farm, `at` is a button on the screen. Neither means a card in the middle. */
interface Step { icon: string; title: string; text: string; on?: string; at?: string }
export const STEPS: Step[] = [
  { icon: 'farmhouse1', title: 'Welcome to your farm', text: 'Here is a quick look round. It takes under a minute.' },
  { icon: 'wheat', title: 'Your field', on: 'field', text: 'Drag across ripe wheat to harvest it, then tap an empty plot to plant more. Crops grow even while you are away.' },
  { icon: 'chickenFeed', title: 'The Feed Mill', on: 'feedMill', text: 'Turn crops into animal feed here. Later you can build a Bakery, a Dairy and more.' },
  { icon: 'egg', title: 'Your hens', on: 'hen', text: 'Feed them and they lay eggs. The bubble shows what they need or what is ready.' },
  { icon: 'orders', title: 'Truck orders', at: '.dock .main', text: 'Load the truck with what it asks for to earn coins and stars.' },
  { icon: 'barnIcon', title: 'Storage', at: '[data-tour=storage]', text: 'See everything you have in the Silo and Barn, and sell what you don\u2019t need.' },
  { icon: 'build', title: 'Build', at: '[data-tour=build]', text: 'Spend coins on plots, animals, decorations and new buildings.' },
  { icon: 'spade', title: 'Edit', at: '[data-tour=edit]', text: 'Move anything, lay paths and clear trees. It is your island, so make it yours.' },
  { icon: 'land', title: 'Level up', at: '.lvl', text: 'Harvests and orders fill this bar. From level 2 you can pick new land to farm.' },
  { icon: 'xp', title: 'You are ready', text: 'Start with the ripe wheat. The tips at the top show you what to do next.' },
];

const end = () => { rememberTour(); ui.set({ tour: null }); ui.look('field'); };

/** A spotlight that walks round the farm. */
export function Tour({ step }: { step: number }) {
  const s = STEPS[step], last = step === STEPS.length - 1, guest = game.backend?.account?.info().kind === 'guest';
  const [box, setBox] = useState<Box | null>(null), card = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (s.on) ui.look(s.on);
    let frame = 0;
    const measure = () => { // follows the camera as it moves
      const r = s.at ? document.querySelector(s.at)?.getBoundingClientRect() : null;
      setBox(s.on ? ui.find(s.on) : r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null);
      frame = requestAnimationFrame(measure);
    };
    measure();
    card.current?.focus();
    return () => cancelAnimationFrame(frame);
  }, [s]);
  const to = (n: number) => ui.set({ tour: n });
  const pad = 8, hole = box && { left: box.x - pad, top: box.y - pad, width: box.w + pad * 2, height: box.h + pad * 2 };
  // Sit above or below what is lit up, whichever has more room, or beside it on a phone held sideways.
  const width = Math.min(360, innerWidth - 24), tall = card.current?.offsetHeight ?? 260, keep = (n: number, size: number, room: number) => Math.min(Math.max(n, 12), room - size - 12);
  const spot = (b: NonNullable<typeof hole>) => {
    const over = b.top - 12, under = innerHeight - b.top - b.height - 12, middle = b.left + b.width / 2;
    if (Math.max(over, under) < tall + 12) {
      const left = middle > innerWidth / 2 || b.left > innerWidth - b.left - b.width, slim = Math.max(240, Math.min(width, (left ? b.left : innerWidth - b.left - b.width) - 24));
      return { width: slim, top: keep(b.top + b.height / 2 - tall / 2, tall, innerHeight), left: keep(left ? b.left - slim - 12 : b.left + b.width + 12, slim, innerWidth) };
    }
    return { width, left: keep(middle - width / 2, width, innerWidth), top: over > under ? over - tall : b.top + b.height + 12 };
  };
  const place = hole ? spot(hole) : undefined;
  return (
    <div className="tour" onKeyDown={e => { if (e.key === 'Escape') end(); }}>
      {hole ? <div className="spot" style={hole} /> : <div className="dim" />}
      <div className={hole ? 'tip' : 'tip mid'} style={place} role="dialog" aria-modal="true" aria-label={s.title} tabIndex={-1} ref={card}>
        <header><div className="dots" role="img" aria-label={`Step ${step + 1} of ${STEPS.length}`}>{STEPS.map((_, i) => <i key={i} className={i === step ? 'on' : ''} />)}</div><button className="close" aria-label="Skip the tour" onClick={() => { play('tap'); end(); }} /></header>
        <div className="row"><Icon id={s.icon} size={54} /><div className="grow"><h2>{s.title}</h2><p>{s.text}</p></div></div>
        {last && guest && <Button tone="blue" onClick={() => { end(); ui.set({ screen: 'register' }); }}>Create account to save my farm</Button>}
        <div className="row ends">{step > 0 ? <Button tone="plain" onClick={() => to(step - 1)}>Back</Button> : <span />}<Button onClick={() => (last ? end() : to(step + 1))}>{last ? 'Start farming' : step ? 'Next' : 'Show me'}</Button></div>
      </div>
    </div>
  );
}

/** Players with a new account are asked first. Guests go straight in. */
export function TourOffer() {
  const later = () => { rememberTour(); ui.open(null); };
  return (
    <Sheet title={`Hello, ${game.player?.name ?? 'farmer'}`} icon="farmhouse1" onClose={later}>
      <p className="center">Want a quick look round your farm? It takes under a minute.</p>
      <Button onClick={() => ui.set({ panel: null, tour: 0 })}>Show me around</Button>
      <Button tone="plain" onClick={later}>Not now</Button>
    </Sheet>
  );
}
