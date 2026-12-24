import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Cabin } from '../features/cabin/Cabin';
import { CARS } from '../features/cabin/cars';
import { Hero, type HeroEntry } from '../features/hero/Hero';
import { REVIEW_HASH } from '../features/cabin/ReviewsCar';
import { Loader } from '../features/loader/Loader';
import type { World } from '../features/world/World';
import { pad2 } from '../lib/format';
import { reducedMotion } from '../lib/motion';
import type { PortfolioData } from '../data/schema';
import { reviewsService } from '../storage/reviewsService';
import { useStoredPortfolio } from '../storage/useStoredPortfolio';

// Owner-only editor: its own chunk, fetched only after a trigger, so visitors never download or render it (docs/04).
const EditMode = lazy(() => import('../edit-mode/EditMode'));

const PROJECTS_HASH = `#car-${pad2(CARS.findIndex((c) => c.label === 'Projects') + 1)}`;

const WORLD_MS = 8000; // longest wait for the 3D download before the 2D version opens instead

type View = { scene: 'loading' } | { scene: 'hero'; entry: HeroEntry } | { scene: 'cabin'; car: number };

/** "#car-03" → 2; "#review" → the reviews car, which then opens its form; anything else → null. */
export function carFromHash(hash: string): number | null {
  if (hash === REVIEW_HASH) return CARS.length - 1;
  const match = /^#car-0([1-9])$/.exec(hash);
  const car = match ? Number(match[1]) - 1 : -1;
  return car >= 0 && car < CARS.length ? car : null;
}

/** The 3D world needs WebGL and is skipped for reduced motion; otherwise the 2D Figma scenes play. */
const canUse3D = () => typeof WebGLRenderingContext !== 'undefined' && !reducedMotion();

const initialView = (three: boolean): View => {
  const car = carFromHash(window.location.hash);
  if (car === null || three) return { scene: 'loading' }; // 3D deep links wait for the world, then cut into the car
  return { scene: 'cabin', car }; // 2D deep links skip the loader
};

/** Scene state machine: loading → hero (intro) → cabin ⇄ cars → hero (exit). Transitions live in Hero and Cabin. */
export default function App() {
  const { data: live } = useStoredPortfolio();
  const [editing, setEditing] = useState(() => new URLSearchParams(window.location.search).get('edit') === 'true');
  const [preview, setPreview] = useState<PortfolioData | null>(null);
  const data = preview ?? live;
  const [three, setThree] = useState(canUse3D);
  const [view, setView] = useState<View>(() => initialView(three));
  const [loaderDone, setLoaderDone] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [world, setWorld] = useState<World | null>(null);

  // three.js lives in its own lazy chunk; if it can't start (no WebGL context) or doesn't arrive in time, fall back to 2D.
  useEffect(() => {
    if (!three) return;
    let live = true;
    let created: World | undefined;
    const timer = setTimeout(() => setThree(false), WORLD_MS);
    import('../features/world/World')
      .then(({ World }) => {
        clearTimeout(timer);
        if (!live || !canvas.current) return;
        created = new World(canvas.current, CARS.map((c) => c.label));
        setWorld(created);
      })
      .catch(() => live && setThree(false));
    return () => {
      live = false;
      clearTimeout(timer);
      created?.dispose();
      setWorld(null);
    };
  }, [three]);

  // Leave the loader once its ring has filled and (in 3D) the world is drawing behind it.
  useEffect(() => {
    if (view.scene !== 'loading' || !loaderDone || (three && !world)) return;
    const car = carFromHash(window.location.hash);
    setView(car === null ? { scene: 'hero', entry: 'intro' } : { scene: 'cabin', car });
  }, [view.scene, loaderDone, three, world]);

  // Keep the address bar in step (replaceState: car hops shouldn't flood the back button) and follow manual edits.
  useEffect(() => {
    const { pathname, search } = window.location;
    if (view.scene === 'cabin') window.history.replaceState(null, '', `#car-${pad2(view.car + 1)}`);
    else if (view.scene === 'hero' && window.location.hash) window.history.replaceState(null, '', pathname + search);
  }, [view]);
  useEffect(() => {
    const onHash = () => {
      const car = carFromHash(window.location.hash);
      if (car !== null) setView({ scene: 'cabin', car });
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Edit Mode triggers: Ctrl/Cmd+Shift+E, ?edit=true (above), triple-click on the footer year (Hero).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        setEditing(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const openEditor = useCallback(() => setEditing(true), []);
  const closeEditor = useCallback(() => setEditing(false), []);

  const loaded = useCallback(() => setLoaderDone(true), []);
  const navigate = useCallback((car: number) => setView({ scene: 'cabin', car }), []);
  const exit = useCallback(() => setView({ scene: 'hero', entry: 'exit' }), []);

  return (
    <>
      {three && <canvas ref={canvas} aria-hidden="true" className="fixed inset-0 block size-full" />}
      {view.scene === 'loading' && <Loader onDone={loaded} />}
      {view.scene === 'hero' && (
        <Hero
          profile={data.profile}
          entry={view.entry}
          world={world}
          onBoard={() => setView({ scene: 'cabin', car: 0 })}
          onEditRequest={openEditor}
          projectsHref={PROJECTS_HASH}
          reviewHref={reviewsService.open ? REVIEW_HASH : undefined}
          facts={[
            { label: 'projects', value: data.projects.length },
            { label: 'skills', value: data.skills.reduce((n, c) => n + c.items.length, 0) },
            { label: 'awards & certs', value: data.certifications.length },
          ]}
        />
      )}
      {view.scene === 'cabin' && <Cabin car={view.car} data={data} world={world} onNavigate={navigate} onExit={exit} />}
      {editing && (
        <Suspense fallback={null}>
          <EditMode live={live} onPreview={setPreview} onClose={closeEditor} />
        </Suspense>
      )}
    </>
  );
}
