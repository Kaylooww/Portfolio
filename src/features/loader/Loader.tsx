import { useEffect, useRef, useState } from 'react';
import { ARCH_GRID } from '../../components/ui/archGrid';
import { play, reducedMotion } from '../../lib/motion';
import { EMBLEM_ANCHOR, KcEmblem } from './KcEmblem';

const FILL_MS = 1400; // docs/03 §Motion: ring fills to 100% in ~1.4 s
const FONTS_MS = 3000; // a stalled font never settles `fonts.ready`; past this, open with the fallback fonts
const R = 115; // ring radius inside the 232px Figma ring
const C = 2 * Math.PI * R;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Monogram loading screen (Figma frame 01). Waits for the fill and the self-hosted fonts, then hands over. */
export function Loader({ onDone }: { onDone: () => void }) {
  const [pct, setPct] = useState(0);
  const chrome = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    let raf = 0;
    const duration = reducedMotion() ? 0 : FILL_MS;
    const start = performance.now();
    const tick = (now: number) => {
      const p = duration ? Math.min(1, (now - start) / duration) : 1;
      setPct(Math.round(p * 100));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    void Promise.all([Promise.race([document.fonts?.ready, wait(FONTS_MS)]), wait(duration)]).then(async () => {
      if (cancelled) return;
      setPct(100);
      await play(chrome.current, [{ opacity: 1 }, { opacity: 0 }], { duration: duration ? 200 : 0 });
      if (!cancelled) onDone();
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [onDone]);

  return (
    <div role="status" aria-label="Loading portfolio" className="fixed inset-0 bg-white text-ink" style={ARCH_GRID}>
      <div ref={chrome} aria-hidden="true">
        <svg viewBox="0 0 240 240" className={`${EMBLEM_ANCHOR} size-[240px] -rotate-90`}>
          <circle cx="120" cy="120" r={R} fill="none" stroke="#E2E8F0" strokeWidth="2" />
          <circle cx="120" cy="120" r={R} fill="none" stroke="#0F172A" strokeWidth="1.75" strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)} />
          <circle cx={120 + R * Math.cos((pct / 100) * 2 * Math.PI)} cy={120 + R * Math.sin((pct / 100) * 2 * Math.PI)} r="5" fill="#38BDF8" className="drop-shadow-[0_0_6px_rgb(56_189_248_/_0.9)]" />
        </svg>
        <div className="fixed top-[calc(50%+130px)] left-1/2 w-[280px] -translate-x-1/2 text-center">
          <p className="text-mono-caption whitespace-nowrap text-ink tabular-nums">Initializing transit // {pct}%</p>
          <div className="mx-auto mt-4 h-0.5 w-[200px] bg-mist">
            <div className="h-full bg-ink" style={{ width: `${pct}%` }} />
          </div>
        </div>
        <p className="fixed top-12 left-6 text-mono-caption text-slate-500 md:left-20">KC / Portfolio express — v1.0</p>
        <p className="fixed bottom-12 left-6 text-mono-caption text-slate-500 md:left-20">SYS ▸ Cars 06/06 loaded</p>
        <p className="fixed right-20 bottom-12 hidden text-mono-caption text-slate-500 md:block">
          10.3157° N · 123.8854° E — Cebu City, PH
        </p>
      </div>
      <KcEmblem className={EMBLEM_ANCHOR} />
    </div>
  );
}
