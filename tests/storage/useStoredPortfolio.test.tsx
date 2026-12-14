import { renderHook, waitFor } from '@testing-library/react';
import { INITIAL_PORTFOLIO_DATA } from '../../src/data/defaultData';
import type { StorageService } from '../../src/storage/storageService';
import { useStoredPortfolio } from '../../src/storage/useStoredPortfolio';

it('renders fallback first, then the loaded gist data', async () => {
  const gistData = structuredClone(INITIAL_PORTFOLIO_DATA);
  gistData.profile.tagline = 'From the gist';
  const service = { loadPublic: async () => ({ data: gistData, source: 'gist' as const }) } as StorageService;

  const { result } = renderHook(() => useStoredPortfolio(service));
  expect(result.current).toMatchObject({ status: 'loading', source: 'fallback' });

  await waitFor(() => expect(result.current.status).toBe('ready'));
  expect(result.current.source).toBe('gist');
  expect(result.current.data.profile.tagline).toBe('From the gist');
});
