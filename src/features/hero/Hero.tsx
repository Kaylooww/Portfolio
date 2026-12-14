import type { PortfolioData } from '../../data/schema';

type Props = { profile: PortfolioData['profile']; onBoard: () => void };

// Figma "Architectural Grid": 1px mist lines at 45% every 80px.
const GRID = {
  backgroundImage:
    'linear-gradient(to right, rgb(226 232 240 / .45) 1px, transparent 1px), linear-gradient(to bottom, rgb(226 232 240 / .45) 1px, transparent 1px)',
  backgroundSize: '80px 80px',
};

function BoardButton({ onBoard, className }: { onBoard: () => void; className: string }) {
  return (
    <button
      type="button"
      onClick={onBoard}
      className={`pointer-events-auto items-center gap-3 rounded-pill bg-ink px-5 py-3 text-[14px] font-medium text-white shadow-depth-light hover:bg-steel focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan ${className}`}
    >
      <span aria-hidden="true" className="relative flex size-2.5">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-cyan opacity-75" />
        <span className="relative size-2.5 rounded-full bg-cyan" />
      </span>
      Click train to board →
    </button>
  );
}

/** White exterior hero (Figma frame 02). */
export function Hero({ profile, onBoard }: Props) {
  const wrap = 'pointer-events-none relative z-10 mx-auto w-full max-w-[1280px] px-6 md:px-10 xl:px-0';
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-white text-ink" style={GRID}>
      <header className={`${wrap} pt-9`}>
        <div className="flex items-center justify-between gap-4">
          <p className="flex flex-wrap items-center gap-3">
            <span className="font-display text-base font-medium tracking-[0.06em] uppercase">{profile.name}</span>
            {profile.handle && (
              <span className="rounded-md bg-ink px-2 py-1 font-mono text-xs tracking-wider text-white">
                {profile.handle}
              </span>
            )}
          </p>
          {profile.location && (
            <p className="hidden items-center gap-2 rounded-pill border border-mist bg-white px-4 py-2.5 text-sm font-medium sm:flex">
              <span aria-hidden="true" className="size-2 rounded-full bg-emerald" />
              {profile.location}
            </p>
          )}
        </div>
        <div className="mt-5 h-px bg-mist" />
      </header>

      <main className={`${wrap} pt-10`}>
        <p className="text-mono-label text-slate-500">Developer portfolio — {profile.role}</p>
        <h1 className="mt-3 max-w-[320px] font-display text-[44px] leading-[50px] font-bold tracking-[-0.02em] text-balance">
          {profile.tagline}
        </h1>
        <p className="mt-3 max-w-[400px] text-[15px] leading-6 text-slate-500">{profile.bio}</p>
      </main>

      {/* Train stage: the Figma frame's 1440×900 space. In flow on phones, cover-scaled behind the text from md up. */}
      <div className="relative mt-6 aspect-[16/10] w-full md:absolute md:top-1/2 md:left-1/2 md:mt-0 md:aspect-auto md:h-[max(100dvh,62.5vw)] md:w-[max(100vw,160dvh)] md:-translate-x-1/2 md:-translate-y-1/2">
        {/* Not a tab stop: the Board button is the keyboard equivalent. */}
        <img src="/assets/train.svg" alt="" onClick={onBoard} className="absolute inset-0 size-full cursor-pointer" />
        <svg aria-hidden="true" viewBox="0 0 1440 900" className="pointer-events-none absolute inset-0 hidden size-full md:block">
          <ellipse cx="906" cy="499" rx="57" ry="79" fill="none" stroke="#38BDF8" strokeOpacity=".55" strokeDasharray="3 5" />
          <path d="M906 559 976 613" stroke="#0F172A" strokeOpacity=".55" />
        </svg>
        <BoardButton onBoard={onBoard} className="absolute top-[68.11%] left-[66.39%] hidden md:flex" />
      </div>

      <div className="relative z-10 flex justify-center px-6 pt-4 md:hidden">
        <BoardButton onBoard={onBoard} className="flex" />
      </div>

      <footer className={`${wrap} mt-auto flex justify-between gap-4 pt-10 pb-12 text-mono-caption text-slate-500`}>
        <span>Transit line KC-2026 · Cars 01—05</span>
        <span className="hidden sm:inline">Click the train to board</span>
      </footer>
    </div>
  );
}
