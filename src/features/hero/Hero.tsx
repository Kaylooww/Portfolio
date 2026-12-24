import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ARCH_GRID } from '../../components/ui/archGrid';
import { ExternalLink } from '../../components/ui/ExternalLink';
import type { PortfolioData } from '../../data/schema';
import { isTyping, pageScrolls, play, reducedMotion, stopAnimations } from '../../lib/motion';
import { EMBLEM_ANCHOR, KcEmblem } from '../loader/KcEmblem';
import type { World } from '../world/World';

/** How the hero is entered: from the loader, from stepping outside a car, or plainly (tests, reduced motion). */
export type HeroEntry = 'intro' | 'exit' | 'none';

/** `world`: the 3D scene when WebGL is on; without it the hero plays the 2D Figma version. */
type Props = {
  profile: PortfolioData['profile'];
  onBoard: () => void;
  entry?: HeroEntry;
  world?: World | null;
  /** Triple-click on the copyright year opens the Edit Mode auth modal (docs/04). */
  onEditRequest?: () => void;
  /** Counts shown on the profile card, taken from the same data as the cars. */
  facts?: { label: string; value: number }[];
  /** Link straight to the projects car, for visitors who won't take the whole ride. */
  projectsHref?: string;
  /** Link to the review form; undefined while reviews are closed. */
  reviewHref?: string;
};

const KC_FLIGHT_MS = 900;
const SWEEP_MS = 1450;
const COVER_MS = 600; // the loader's white page dissolves into the scene instead of cutting
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// Boarding door centre in the 1440×900 Figma frame: (906, 499). Every zoom scales the stage around it.
const DOOR = { left: '62.92%', top: '55.44%' };

const PILL =
  'pointer-events-auto flex min-h-11 items-center rounded-pill font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan';
const SECONDARY = 'border border-slate-400 bg-white/90 px-4 text-[14px] text-ink hover:border-ink sm:px-5';

/** Goes straight into a car by its hash, skipping the boarding ride. */
function JumpLink({ href, className, children }: { href: string; className: string; children: string }) {
  return (
    <a
      href={href}
      onClick={(e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return; // new tab/window as usual
        e.preventDefault();
        window.location.replace(href); // same page, without a stray Back step
      }}
      className={`${PILL} ${className}`}
    >
      {children}
    </a>
  );
}

function BoardButton({ onBoard, className }: { onBoard: () => void; className: string }) {
  return (
    <button
      type="button"
      onClick={onBoard}
      className={`pointer-events-auto items-center gap-2 rounded-pill bg-ink px-4 py-3 sm:gap-3 sm:px-5 text-[14px] font-medium text-white shadow-depth-light hover:bg-steel focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan ${className}`}
    >
      <span aria-hidden="true" className="relative flex size-2.5">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-cyan opacity-75" />
        <span className="relative size-2.5 rounded-full bg-cyan" />
      </span>
      Click train to board →
    </button>
  );
}

/** White exterior hero (Figma frames 02, 02a intro, 02b float, 02c boarding, 02d exiting). */
export function Hero({ profile, onBoard, entry = 'none', world = null, onEditRequest, facts = [], projectsHref, reviewHref }: Props) {
  const [reduced] = useState(reducedMotion);
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const marker = useRef<HTMLSpanElement>(null);
  const doorway = useRef<SVGPolygonElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const kc = useRef<HTMLDivElement>(null);
  const cover = useRef<HTMLDivElement>(null);
  const busy = useRef(false);

  useLayoutEffect(() => {
    if (entry === 'none') return;
    const fades = [...(root.current?.querySelectorAll('[data-fade]') ?? [])];
    const reveal = (delay: number, duration: number) =>
      fades.forEach((el) => void play(el, [{ opacity: 0 }, { opacity: 1 }], { delay, duration, easing: 'ease-out' }));
    if (entry === 'intro') void play(cover.current, [{ opacity: 1 }, { opacity: 0 }], { duration: reduced ? 150 : COVER_MS, easing: 'ease-out' });

    if (world) {
      // 3D: the loader's logo flies onto the KC badge of the boarding door (tracked every frame, the train
      // floats), docks there, then the camera sweeps round the nose to the front view while the text fades in.
      const el = kc.current;
      let raf = 0;
      if (entry === 'intro' && el) {
        const from = el.getBoundingClientRect();
        const cx = from.left + from.width / 2;
        const cy = from.top + from.height / 2;
        const t0 = performance.now();
        let docked = false;
        const step = (now: number) => {
          const p = Math.min((now - t0) / KC_FLIGHT_MS, 1);
          const k = easeInOutCubic(p);
          const b = world.badgeScreen();
          el.style.transform = `translate(${(b.x - cx) * k}px, ${(b.y - cy) * k}px) scale(${1 + (b.size / from.width - 1) * k})`;
          el.style.opacity = p < 0.8 ? '1' : String(1 - (p - 0.8) / 0.2);
          if (p >= 0.8 && !docked) {
            docked = true;
            world.showBadge();
          }
          if (p < 1) raf = requestAnimationFrame(step);
          else void world.sweepToFront();
        };
        raf = requestAnimationFrame(step);
        // Text arrives once the camera has left the door close-up, so it never sits over the door.
        reveal(KC_FLIGHT_MS + SWEEP_MS * 0.45, SWEEP_MS * 0.55);
      } else if (entry === 'exit') reveal(0, 400);
      return () => {
        cancelAnimationFrame(raf);
        if (el) el.style.transform = el.style.opacity = '';
        stopAnimations([cover.current, ...fades]);
      };
    }

    if (reduced) {
      if (entry === 'exit') void play(veil.current, [{ opacity: 1 }, { opacity: 0 }], { duration: 150 });
      else reveal(0, 150);
    } else if (entry === 'intro' && kc.current && marker.current) {
      // 02a: the loader's emblem flies onto the boarding door, then the camera pulls back from the door.
      const from = kc.current.getBoundingClientRect();
      const to = marker.current.getBoundingClientRect();
      const dx = to.left - (from.left + from.width / 2);
      const dy = to.top - (from.top + from.height / 2);
      void play(
        kc.current,
        [{ transform: 'none', opacity: 1 }, { opacity: 1, offset: 0.78 }, { transform: `translate(${dx}px, ${dy}px) scale(.25)`, opacity: 0 }],
        { duration: 1000, easing: 'ease-in-out' },
      );
      void play(stage.current, [{ transform: 'scale(2.4)' }, { transform: 'scale(1)' }], { delay: 1000, duration: 1300, easing: 'ease-in-out' });
      reveal(1000, 1300);
    } else if (entry === 'exit') {
      // 02d: dissolve out of the cabin onto the open door, then pull back to the full train.
      void play(veil.current, [{ opacity: 1 }, { opacity: 0 }], { duration: 500 });
      void play(doorway.current, [{ opacity: 1 }, { opacity: 0 }], { delay: 500, duration: 700 });
      void play(stage.current, [{ transform: 'scale(4.2)' }, { transform: 'scale(1)' }], { delay: 500, duration: 1200, easing: 'ease-out' });
      reveal(500, 1200);
    }
    return () => stopAnimations([stage.current, veil.current, doorway.current, kc.current, cover.current, ...fades]);
  }, [entry, reduced, world]);

  // 02c: zoom through the opening door into the dark, then hand over to the cabin.
  const board = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    const fadeOut = () => [...(root.current?.querySelectorAll('[data-fade]') ?? [])].map((el) => play(el, [{ opacity: 1 }, { opacity: 0 }], { duration: 400 }));
    if (world) {
      // 3D: the camera curves through the opening boarding door into Car 01 (white studio → deep space).
      await Promise.all([world.board(), ...fadeOut()]);
    } else if (reduced) {
      await play(veil.current, [{ opacity: 0 }, { opacity: 1 }], { duration: 150 });
    } else {
      await Promise.all([
        play(stage.current, [{ transform: 'scale(1)' }, { transform: 'scale(4.2)' }], { duration: 1100, easing: 'ease-in' }),
        play(doorway.current, [{ opacity: 0 }, { opacity: 1 }], { delay: 200, duration: 500 }),
        play(veil.current, [{ opacity: 0 }, { opacity: 0.45 }], { duration: 1100, easing: 'ease-in' }),
        ...fadeOut(),
      ]);
      await play(veil.current, [{ opacity: 0.45 }, { opacity: 1 }], { duration: 300 });
    }
    onBoard();
  }, [onBoard, reduced, world]);

  useEffect(() => {
    if (!world) return;
    world.onTrainClick = () => void board();
    return () => {
      world.onTrainClick = undefined;
    };
  }, [world, board]);

  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (e.deltaY > 10 && !isTyping(e.target) && !pageScrolls()) void board();
    };
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => window.removeEventListener('wheel', onWheel);
  }, [board]);

  // Top bar on large screens, where a third button would wrap or cover the train; with the other buttons below that.
  const resume = (show: string) =>
    profile.resumeUrl && (
      <ExternalLink href={profile.resumeUrl} className={`${PILL} ${SECONDARY} gap-1.5 ${show}`}>
        Résumé
      </ExternalLink>
    );

  const wrap = 'pointer-events-none relative z-10 mx-auto w-full max-w-[1280px] px-6 md:px-10 xl:px-0';
  return (
    <div ref={root} className={`relative flex min-h-dvh flex-col overflow-hidden text-ink ${world ? '' : 'bg-white'}`} style={world ? undefined : ARCH_GRID}>
      <header data-fade className={`${wrap} pt-9`}>
        <div className="flex items-center justify-between gap-4">
          <p className="flex flex-wrap items-center gap-3">
            <span className="font-display text-base font-medium tracking-[0.06em] uppercase">{profile.name}</span>
            {profile.handle && (
              <span className="rounded-md bg-ink px-2 py-1 font-mono text-xs tracking-wider text-white">{profile.handle}</span>
            )}
          </p>
          <div className="flex shrink-0 items-center gap-3">
            {profile.location && (
              <p className="hidden items-center gap-2 rounded-pill border border-mist bg-white px-4 py-2.5 text-sm font-medium sm:flex">
                <span aria-hidden="true" className="size-2 rounded-full bg-emerald" />
                {profile.location}
              </p>
            )}
            {resume('max-lg:hidden')}
            {reviewHref && (
              <JumpLink href={reviewHref} className="bg-ink px-4 text-sm text-white hover:bg-steel">
                Leave me a review
              </JumpLink>
            )}
          </div>
        </div>
        <div className="mt-5 h-px bg-mist" />
      </header>

      {/* From lg up the profile card moves to the free space right of the text, above the train. */}
      <main data-fade className={`${wrap} pt-10 lg:grid lg:grid-cols-[400px_1fr] lg:gap-x-16`}>
        <p className="text-mono-label text-slate-500">Developer portfolio — {profile.role}</p>
        <h1 className="mt-3 max-w-[320px] font-display text-[44px] leading-[50px] font-bold tracking-[-0.02em] text-balance">
          {profile.tagline}
        </h1>
        <p className="mt-3 max-w-[400px] text-[15px] leading-6 text-slate-500">{profile.bio}</p>
        <ProfileCard profile={profile} facts={facts} />
        <div className="mt-8 flex flex-wrap items-center gap-2 sm:gap-3">
          {world && <BoardButton onBoard={() => void board()} className="flex" />}
          {projectsHref && (
            <JumpLink href={projectsHref} className={SECONDARY}>
              View projects
            </JumpLink>
          )}
          {resume('lg:hidden')}
        </div>
      </main>

      {/* 2D fallback train stage: the Figma frame's 1440×900 space. In flow on phones, cover-scaled behind the text from md up.
          The stage carries the zoom; the inner wrapper carries the hover float — one transform each. */}
      {!world && (
      <div
        ref={stage}
        style={{ transformOrigin: `${DOOR.left} ${DOOR.top}` }}
        className="relative mt-6 aspect-[16/10] w-full md:absolute md:top-1/2 md:left-1/2 md:mt-0 md:aspect-auto md:h-[max(100dvh,62.5vw)] md:w-[max(100vw,160dvh)] md:-translate-x-1/2 md:-translate-y-1/2"
      >
        <div className="absolute inset-0 animate-hover-float">
          {/* Not a tab stop: the Board button is the keyboard equivalent. */}
          <img src="/assets/train.svg" alt="" onClick={() => void board()} className="absolute inset-0 size-full cursor-pointer" />
          <svg aria-hidden="true" viewBox="0 0 1440 900" className="pointer-events-none absolute inset-0 size-full">
            <polygon ref={doorway} points="896,447 914,442 915,552 897,557" fill="#0C2238" opacity="0" />
            <g className="hidden md:inline">
              <ellipse cx="906" cy="499" rx="57" ry="79" fill="none" stroke="#38BDF8" strokeDasharray="3 5" className="origin-center animate-ring-pulse [transform-box:fill-box]" />
              <path d="M906 559 976 613" stroke="#0F172A" strokeOpacity=".55" />
            </g>
          </svg>
          <span ref={marker} className="absolute size-0" style={DOOR} />
          <BoardButton onBoard={() => void board()} className="absolute top-[68.11%] left-[66.39%] hidden md:flex" />
        </div>
      </div>
      )}

      {!world && (
        <div data-fade className="relative z-10 flex justify-center px-6 pt-4 md:hidden">
          <BoardButton onBoard={() => void board()} className="flex" />
        </div>
      )}

      <footer data-fade className={`${wrap} mt-auto flex justify-between gap-4 pt-10 pb-12 text-mono-caption text-slate-500`}>
        <span>
          <span onClick={(e) => e.detail === 3 && onEditRequest?.()}>© 2026</span> · Transit line KC-2026 · Cars 01—07
        </span>
        <span className="hidden sm:inline">Scroll ↓ or click the train</span>
      </footer>

      {entry === 'intro' && <div ref={cover} aria-hidden="true" className="pointer-events-none fixed inset-0 z-30 bg-white opacity-0" style={ARCH_GRID} />}
      {entry === 'intro' && !reduced && <KcEmblem ref={kc} className={`${EMBLEM_ANCHOR} pointer-events-none z-40`} />}
      <div ref={veil} aria-hidden="true" className="pointer-events-none fixed inset-0 z-30 bg-space opacity-0" />
    </div>
  );
}

/** Simplified portfolio at a glance, before boarding: photo, who, where, and what's on board. */
function ProfileCard({ profile, facts }: { profile: PortfolioData['profile']; facts: { label: string; value: number }[] }) {
  return (
    <section
      aria-label="Profile summary"
      className="mt-6 flex max-w-[400px] items-center gap-4 rounded-2xl border border-mist bg-white/90 p-4 shadow-depth-light backdrop-blur-sm lg:col-start-2 lg:row-span-4 lg:row-start-1 lg:mt-0 lg:max-w-none lg:gap-6 lg:self-start lg:justify-self-start lg:p-6"
    >
      {profile.avatarUrl && (
        <img
          src={profile.avatarUrl}
          alt={`Photo of ${profile.name}`}
          width={136}
          height={136}
          className="size-[72px] shrink-0 rounded-full border border-mist object-cover object-top lg:size-[136px]"
        />
      )}
      <div className="min-w-0">
        <p className="font-display text-base font-bold lg:text-2xl">{profile.name}</p>
        <p className="text-sm text-slate-600 lg:text-base">{profile.role}</p>
        {profile.availableForWork && (
          <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-emerald-700 lg:text-sm">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-emerald" />
            Available for work
          </p>
        )}
        {facts.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px] tracking-[0.08em] text-slate-600 uppercase lg:mt-3 lg:gap-x-5">
            {facts.map((f) => (
              <li key={f.label}>
                <span className="font-bold text-ink lg:block lg:text-2xl lg:leading-7">{f.value}</span> {f.label}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
