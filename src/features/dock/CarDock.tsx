import { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight } from '../../components/ui/icons';
import { pad2 } from '../../lib/format';
import { reducedMotion } from '../../lib/motion';

type Props = {
  active: number;
  labels: readonly string[];
  onNavigate: (car: number) => void;
  onExit: () => void;
};

const arrow =
  'grid size-10 shrink-0 place-items-center rounded-full border border-white/10 bg-panel text-slate-200 hover:border-cyan/50 disabled:opacity-35 disabled:hover:border-white/10 focus-visible:outline-2 focus-visible:outline-cyan';

/** Bottom car switcher (Figma "Car Dock"). Previous from car 01 steps outside, as in the prototype. */
export function CarDock({ active, labels, onNavigate, onExit }: Props) {
  const list = useRef<HTMLOListElement>(null);

  // On narrow screens the tabs overflow: slide the current car to the middle. The observer runs once at the start,
  // then again whenever the bar or a tab changes size (window resize, late font).
  useEffect(() => {
    const ol = list.current;
    const tab = ol?.children[active] as HTMLElement | undefined;
    if (!ol || !tab || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() =>
      ol.scrollTo({ left: tab.offsetLeft - (ol.clientWidth - tab.offsetWidth) / 2, behavior: reducedMotion() ? 'auto' : 'smooth' }),
    );
    for (const el of [ol, ...ol.children]) observer.observe(el);
    return () => observer.disconnect();
  }, [active]);

  return (
    <nav aria-label="Train cars" className="fixed inset-x-0 bottom-0 z-20 flex justify-center px-3 pb-5 md:pb-7">
      <div className="flex max-w-full items-center gap-1 rounded-pill border border-cyan/20 bg-glass/90 p-1.5 shadow-glass backdrop-blur-xl">
        <button
          type="button"
          className={arrow}
          aria-label={active === 0 ? 'Step outside' : 'Previous car'}
          onClick={() => (active === 0 ? onExit() : onNavigate(active - 1))}
        >
          <ChevronLeft />
        </button>
        <ol ref={list} className="relative flex min-w-0 overflow-x-auto [scrollbar-width:none]">
          {labels.map((label, i) => {
            const current = i === active;
            return (
              <li key={label}>
                <button
                  type="button"
                  aria-current={current ? 'page' : undefined}
                  onClick={() => onNavigate(i)}
                  className={`flex items-center gap-2 rounded-pill border px-4 py-2.5 text-[14px] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-cyan ${
                    current ? 'border-cyan/50 bg-cyan/10 text-white' : 'border-transparent text-slate-300 hover:text-white'
                  }`}
                >
                  <span className={`font-mono text-xs ${current ? 'text-cyan' : 'text-slate-400'}`}>{pad2(i + 1)}</span>
                  {label}
                </button>
              </li>
            );
          })}
        </ol>
        <button
          type="button"
          className={arrow}
          aria-label="Next car"
          disabled={active === labels.length - 1}
          onClick={() => onNavigate(active + 1)}
        >
          <ChevronRight />
        </button>
      </div>
    </nav>
  );
}
