import { useEffect, useState } from 'react';
import { INITIAL_PORTFOLIO_DATA } from '../data/defaultData';
import { storageService, type LoadResult, type StorageService } from './storageService';

export type StoredPortfolio = LoadResult & { status: 'loading' | 'ready' };

/** Public read path: render fallback content immediately, swap in the Gist version when it arrives. */
export function useStoredPortfolio(service: StorageService = storageService): StoredPortfolio {
  const [state, setState] = useState<StoredPortfolio>({
    data: INITIAL_PORTFOLIO_DATA,
    source: 'fallback',
    status: 'loading',
  });

  useEffect(() => {
    let alive = true;
    // loadPublic never rejects — failures come back as source: 'fallback' + warning.
    void service.loadPublic().then((result) => {
      if (alive) setState({ ...result, status: 'ready' });
    });
    return () => {
      alive = false;
    };
  }, [service]);

  return state;
}
