import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ExitIcon } from '../../components/ui/icons';
import type { PortfolioData } from '../../data/schema';
import { pad2 } from '../../lib/format';
import { isTyping, pageScrolls, play, reducedMotion, stopAnimations } from '../../lib/motion';
import { CarDock } from '../dock/CarDock';
import type { World } from '../world/World';
import { CARS, CarContent } from './cars';

/** `world`: the 3D scene when WebGL is on; without it the cabin plays the 2D Figma version. */
type Props = { car: number; data: PortfolioData; onNavigate: (car: number) => void; onExit: () => void; world?: World | null };

// Figma "Violet-Cyan Ambient" (Car 02), blend mode screen.
const VIOLET_AMBIENT = {
  background:
    'radial-gradient(50% 50% at 50% 50%, rgb(167 139 250 / .34), rgb(167 139 250 / 0)), linear-gradient(90deg, rgb(56 189 248 / .12), rgb(167 139 250 / 0) 50%, rgb(167 139 250 / .18))',
};
// Figma "Emerald Spill" behind the open doors (frame 04, mapped back from its 1.45× camera).
const EMERALD_SPILL = { background: 'radial-gradient(closest-side, rgb(52 211 153 / .3), rgb(52 211 153 / 0))' };
const DOOR_BOX = 'absolute top-[32.22%] left-[43.4%] h-[41.11%] w-[13.19%]';
const WHEEL_COOLDOWN_MS = 500;

export function Cabin({ car, data, onNavigate, onExit, world = null }: Props) {
  const [reduced] = useState(reducedMotion);
  const [transit, setTransit] = useState<number | null>(null); // target car while the doors are open
  const main = useRef<HTMLElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const ui = useRef<HTMLDivElement>(null);
  const busy = useRef(false);

  // Keep the 3D camera in the car on screen when the car changes without a transition (deep link, hash edit).
  useEffect(() => {
    if (world && (!world.inside || world.car !== car)) world.jumpTo(car);
  }, [world, car]);

  useEffect(() => main.current?.focus({ preventScroll: true }), [car]); // move focus to the new car for keyboard/SR users

  // Arrive: dissolve in from the dark (boarding, deep link) and expand the card.
  useLayoutEffect(() => {
    if (!world) void play(veil.current, [{ opacity: 1 }, { opacity: 0 }], { duration: reduced ? 150 : 300 });
    if (!reduced) {
      void play(card.current, [{ opacity: 0, transform: 'translateY(16px) scale(.98)' }, { opacity: 1, transform: 'none' }], {
        delay: 150,
        duration: 300,
        easing: 'ease-out',
      });
    }
    return () => stopAnimations([veil.current, card.current]);
  }, [reduced, world]);

  // Car → car (frame 04): card collapses, doors open, dolly through them, dissolve, card expands in the next car.
  const go = useCallback(
    async (target: number) => {
      if (busy.current || target === car || target < 0 || target >= CARS.length) return;
      busy.current = true;
      const collapse = () => play(card.current, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-24px) scale(.96)' }], { duration: 300, easing: 'ease-in' });
      const expand = (delay = 0) => play(card.current, [{ opacity: 0, transform: 'translateY(16px) scale(.98)' }, { opacity: 1, transform: 'none' }], { delay, duration: 300, easing: 'ease-out' });
      if (world) {
        // 3D: card collapses, the doors on the path slide open, the camera glides down the aisle into the car.
        setTransit(target);
        await Promise.all([collapse(), world.goToCar(target)]);
        flushSync(() => {
          setTransit(null);
          onNavigate(target);
        });
        await expand();
      } else if (reduced) {
        await play(veil.current, [{ opacity: 0 }, { opacity: 1 }], { duration: 150 });
        flushSync(() => onNavigate(target));
        await play(veil.current, [{ opacity: 1 }, { opacity: 0 }], { duration: 150 });
      } else {
        setTransit(target);
        await Promise.all([
          collapse(),
          play(backdrop.current, [{ transform: 'scale(1)' }, { transform: 'scale(1.45)' }], { duration: 900, easing: 'ease-in-out' }),
        ]);
        await play(veil.current, [{ opacity: 0 }, { opacity: 1 }], { duration: 225 });
        flushSync(() => {
          setTransit(null);
          onNavigate(target);
        });
        stopAnimations([backdrop.current]);
        await Promise.all([
          play(veil.current, [{ opacity: 1 }, { opacity: 0 }], { duration: 225 }),
          expand(75),
        ]);
      }
      busy.current = false;
    },
    [car, onNavigate, reduced, world],
  );

  const exit = useCallback(() => {
    if (busy.current) return;
    busy.current = true;
    if (!world) return onExit(); // 2D: the hero plays the dissolve + pull-back (docs/03 §Motion "Step outside")
    // 3D: the UI fades while the camera backs out through the boarding door and settles on the front view.
    void play(ui.current, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 });
    void world.exit().then(onExit);
  }, [onExit, world]);

  // 3D: clicking the forward bulkhead door goes to the next car.
  useEffect(() => {
    if (!world) return;
    world.onDoorClick = (target) => void go(target);
    return () => {
      world.onDoorClick = undefined;
    };
  }, [world, go]);

  // Keyboard: ←/→ between cars, Esc steps outside. Wheel: ↓ next, ↑ previous (↑ on car 01 steps outside).
  useEffect(() => {
    let last = -Infinity;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || isTyping(e.target)) return;
      if (e.key === 'ArrowRight') void go(car + 1);
      else if (e.key === 'ArrowLeft') void go(car - 1);
      else if (e.key === 'Escape') exit();
    };
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 10 || isTyping(e.target) || pageScrolls() || e.timeStamp - last < WHEEL_COOLDOWN_MS) return;
      last = e.timeStamp;
      if (e.deltaY > 0) void go(car + 1);
      else if (car === 0) exit();
      else void go(car - 1);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('wheel', onWheel);
    };
  }, [car, go, exit]);

  const total = pad2(CARS.length);
  const current = CARS[car] ?? CARS[0];
  const open = transit !== null;
  const next = transit === null ? undefined : CARS[transit];
  const nextNo = transit === null ? '' : pad2(transit + 1);
  return (
    <div ref={ui} className={`relative min-h-dvh text-slate-100 ${world ? '' : 'bg-space'}`}>
      {/* 2D fallback backdrop: one 1440×900 Figma coordinate space, cover-scaled to the viewport; the dolly scales it. */}
      {!world && (
      <div aria-hidden="true" className="fixed inset-0 overflow-hidden">
        <div
          ref={backdrop}
          className="absolute top-1/2 left-1/2 h-[max(100dvh,62.5vw)] w-[max(100vw,160dvh)] -translate-x-1/2 -translate-y-1/2"
        >
          <img src="/assets/cabin.svg" alt="" className="absolute inset-0 size-full" />
          {current.ambient === 'violet' && <div className="absolute inset-0 mix-blend-screen" style={VIOLET_AMBIENT} />}
          <div
            className={`absolute top-[23.6%] left-[30.56%] h-[57.8%] w-[38.9%] transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0'}`}
            style={EMERALD_SPILL}
          />
          <img src="/assets/door.svg" alt="" className={`${DOOR_BOX} transition-opacity duration-300 ${open ? 'opacity-0' : 'opacity-100'}`} />
          <img src="/assets/door-open.svg" alt="" className={`${DOOR_BOX} transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0'}`} />
        </div>
      </div>
      )}

      <header className="fixed inset-x-0 top-0 z-20 flex items-start justify-between gap-3 p-4 md:px-10 md:pt-8">
        <p className="flex items-center gap-2.5 rounded-pill border border-cyan/25 bg-glass/70 px-4 py-2.5 text-mono-label text-slate-200 backdrop-blur">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-emerald shadow-glow-emerald" />
          {open ? `Car ${pad2(car + 1)} → ${nextNo} — Doors open` : `Car ${pad2(car + 1)} / ${total} — ${current.label}`}
        </p>
        <button
          type="button"
          onClick={exit}
          className="flex shrink-0 items-center gap-2 rounded-pill border border-cyan/25 bg-glass/70 px-4 py-2.5 text-sm font-medium text-slate-100 backdrop-blur hover:border-cyan/60 focus-visible:outline-2 focus-visible:outline-cyan"
        >
          <ExitIcon className="size-4 text-cyan" />
          Step Outside
        </button>
      </header>

      {next && (
        <p role="status" className={`fixed inset-x-0 z-20 px-4 text-center text-mono-label text-emerald ${world ? 'top-[13%]' : 'top-[19.5%]'}`}>
          Doors open — proceeding to car {nextNo} · {next.label}
        </p>
      )}

      <main
        ref={main}
        tabIndex={-1}
        className="relative z-10 flex min-h-dvh items-center justify-center px-4 pt-24 pb-32 outline-none md:px-8"
      >
        {/* data-ui: clicks on the card never reach the 3D doors; the empty sides pass clicks through to them. */}
        <div ref={card} data-ui className="pointer-events-none flex w-full justify-center [&>*]:pointer-events-auto">
          <CarContent car={car} data={data} />
        </div>
      </main>

      <CarDock active={transit ?? car} labels={CARS.map((c) => c.label)} onNavigate={(i) => void go(i)} onExit={exit} />
      <div ref={veil} aria-hidden="true" className="pointer-events-none fixed inset-0 z-30 bg-space opacity-0" />
    </div>
  );
}
