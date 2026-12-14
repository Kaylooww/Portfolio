import { useState } from 'react';
import { Cabin } from '../features/cabin/Cabin';
import { Hero } from '../features/hero/Hero';
import { useStoredPortfolio } from '../storage/useStoredPortfolio';

/** Scene state: outside the train (null) or inside car 0–4. Phase 3 adds the loader and transitions. */
export default function App() {
  const { data } = useStoredPortfolio();
  const [car, setCar] = useState<number | null>(null);

  if (car === null) return <Hero profile={data.profile} onBoard={() => setCar(0)} />;
  return <Cabin car={car} data={data} onNavigate={setCar} onExit={() => setCar(null)} />;
}
