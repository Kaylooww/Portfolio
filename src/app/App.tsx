import { useStoredPortfolio } from '../storage/useStoredPortfolio';

// Placeholder shell. Phase 2 replaces this with the hero + cabin cars
// rendered from portfolio data (see docs/05_PHASES_ROADMAP.md).
export default function App() {
  const { data, source } = useStoredPortfolio();
  return (
    <main className="grid min-h-dvh place-items-center bg-white p-8 text-ink">
      <div className="text-center">
        <p className="font-mono text-xs tracking-[0.18em] text-slate-500">
          INITIALIZING TRANSIT // {source.toUpperCase()}
        </p>
        <h1 className="mt-4 font-display text-5xl font-bold tracking-tight">{data.profile.name}</h1>
        <p className="mt-3 text-slate-500">{data.profile.tagline}</p>
      </div>
    </main>
  );
}
