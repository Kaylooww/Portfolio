import { useEffect, useRef } from 'react';
import { ExitIcon } from '../../components/ui/icons';
import type { PortfolioData } from '../../data/schema';
import { pad2 } from '../../lib/format';
import { CarDock } from '../dock/CarDock';
import { CARS, CarContent } from './cars';

type Props = { car: number; data: PortfolioData; onNavigate: (car: number) => void; onExit: () => void };

// Figma "Violet-Cyan Ambient" (Car 02), blend mode screen.
const VIOLET_AMBIENT = {
  background:
    'radial-gradient(50% 50% at 50% 50%, rgb(167 139 250 / .34), rgb(167 139 250 / 0)), linear-gradient(90deg, rgb(56 189 248 / .12), rgb(167 139 250 / 0) 50%, rgb(167 139 250 / .18))',
};

export function Cabin({ car, data, onNavigate, onExit }: Props) {
  const main = useRef<HTMLElement>(null);
  useEffect(() => main.current?.focus(), [car]); // move focus to the new car's content for keyboard/SR users

  const total = pad2(CARS.length);
  const current = CARS[car] ?? CARS[0];
  return (
    <div className="relative min-h-dvh bg-space text-slate-100">
      {/* Backdrop: one 1440×900 Figma coordinate space, cover-scaled to the viewport. */}
      <div aria-hidden="true" className="fixed inset-0 overflow-hidden">
        <div className="absolute top-1/2 left-1/2 h-[max(100dvh,62.5vw)] w-[max(100vw,160dvh)] -translate-x-1/2 -translate-y-1/2">
          <img src="/assets/cabin.svg" alt="" className="absolute inset-0 size-full" />
          <img src="/assets/door.svg" alt="" className="absolute top-[32.22%] left-[43.4%] h-[41.11%] w-[13.19%]" />
          {current.ambient === 'violet' && <div className="absolute inset-0 mix-blend-screen" style={VIOLET_AMBIENT} />}
        </div>
      </div>

      <header className="fixed inset-x-0 top-0 z-20 flex items-start justify-between gap-3 p-4 md:px-10 md:pt-8">
        <p className="flex items-center gap-2.5 rounded-pill border border-cyan/25 bg-glass/70 px-4 py-2.5 text-mono-label text-slate-200 backdrop-blur">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-emerald shadow-glow-emerald" />
          Car {pad2(car + 1)} / {total} — {current.label}
        </p>
        <button
          type="button"
          onClick={onExit}
          className="flex shrink-0 items-center gap-2 rounded-pill border border-cyan/25 bg-glass/70 px-4 py-2.5 text-sm font-medium text-slate-100 backdrop-blur hover:border-cyan/60 focus-visible:outline-2 focus-visible:outline-cyan"
        >
          <ExitIcon className="size-4 text-cyan" />
          Step Outside
        </button>
      </header>

      <main
        ref={main}
        tabIndex={-1}
        className="relative z-10 flex min-h-dvh items-center justify-center px-4 pt-24 pb-32 outline-none md:px-8"
      >
        <CarContent car={car} data={data} />
      </main>

      <CarDock active={car} labels={CARS.map((c) => c.label)} onNavigate={onNavigate} onExit={onExit} />
    </div>
  );
}
