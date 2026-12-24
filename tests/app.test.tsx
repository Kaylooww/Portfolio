import { act, fireEvent, render, screen } from '@testing-library/react';
import App, { carFromHash } from '../src/app/App';

// jsdom has no Web Animations API, so every transition resolves at once; only the loader's timer is real.
const setReducedMotion = (reduce: boolean) =>
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: reduce && q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }));

// Window listeners attach in effects; let them run before dispatching keyboard/wheel events.
const settle = () => act(() => new Promise((r) => setTimeout(r, 0)));
const dock = () => screen.queryByRole('navigation', { name: 'Train cars' });
async function startAtHero() {
  render(<App />);
  const h1 = await screen.findByRole('heading', { level: 1 });
  await settle();
  return h1;
}
async function board() {
  await startAtHero();
  fireEvent.click(screen.getAllByRole('button', { name: /click train to board/i })[0]!);
  await screen.findByText(/Car 01 \/ 07/);
  await settle();
}

beforeEach(() => {
  setReducedMotion(true); // loader finishes immediately; the full-motion path is covered below
  window.history.replaceState(null, '', '/');
});
afterEach(() => vi.unstubAllGlobals());

describe('scenes', () => {
  it('shows the monogram loader, then the hero', async () => {
    render(<App />);
    expect(screen.getByRole('status', { name: 'Loading portfolio' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Next stop: my work.');
    expect(screen.queryByRole('status', { name: 'Loading portfolio' })).not.toBeInTheDocument();
  });

  it('holds the loader for the ring fill with full motion', async () => {
    setReducedMotion(false);
    vi.useFakeTimers();
    try {
      render(<App />);
      await act(() => vi.advanceTimersByTimeAsync(1000));
      expect(screen.getByRole('status', { name: 'Loading portfolio' })).toBeInTheDocument();
      await act(() => vi.advanceTimersByTimeAsync(500));
      expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('boards into Car 01 and moves between cars with the dock', async () => {
    await board();
    expect(screen.getByText('Hi, I’m Kyle.')).toBeInTheDocument(); // the ride starts with About Me (owner request)

    fireEvent.click(screen.getByRole('button', { name: 'Next car' }));
    expect(await screen.findByRole('heading', { name: /Bachelor of Science/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Projects/ }));
    expect(await screen.findByRole('heading', { name: 'Alloca' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Projects/ })).toHaveAttribute('aria-current', 'page');

    fireEvent.click(screen.getByRole('button', { name: 'Next car' }));
    expect(await screen.findByRole('heading', { name: /Future Forge/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next car' }));
    expect(await screen.findByText('Page the conductor.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next car' }));
    expect(await screen.findByText('What teammates say')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next car' })).toBeDisabled();
  });

  it('opens the résumé from the front page and from About Me', async () => {
    await startAtHero();
    for (const cv of screen.getAllByRole('link', { name: /Résumé/ })) {
      expect(cv).toHaveAttribute('href', '/assets/Kyle-Angelo-Castro-Resume.pdf');
      expect(cv).toHaveAttribute('target', '_blank');
    }
    fireEvent.click(screen.getAllByRole('button', { name: /click train to board/i })[0]!);
    expect(await screen.findByRole('link', { name: /View résumé/ })).toHaveAttribute('href', '/assets/Kyle-Angelo-Castro-Resume.pdf');
  });

  it('jumps from the front page straight to the projects', async () => {
    await startAtHero();
    fireEvent.click(screen.getByRole('link', { name: 'View projects' }));
    expect(await screen.findByRole('heading', { name: 'Alloca' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Projects/ })).toHaveAttribute('aria-current', 'page');
  });

  it('plays the door transition with full motion and lands on the target car', async () => {
    await board();
    setReducedMotion(false); // Hero and Cabin read the preference on mount, so step out and re-board to get the full path
    fireEvent.click(screen.getByRole('button', { name: 'Step Outside' }));
    await screen.findByRole('heading', { level: 1 });
    fireEvent.click(screen.getAllByRole('button', { name: /click train to board/i })[0]!);
    await screen.findByText(/Car 01 \/ 07/);
    fireEvent.click(screen.getByRole('button', { name: 'Next car' }));
    expect(await screen.findByText(/Car 02 \/ 07 — Education/)).toBeInTheDocument();
  });

  it('steps outside from the HUD button and from Previous on car 01', async () => {
    await board();
    fireEvent.click(screen.getByRole('button', { name: 'Step Outside' }));
    await screen.findByRole('heading', { level: 1 });
    expect(dock()).not.toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /click train to board/i })[0]!);
    await screen.findByText(/Car 01 \/ 07/);
    fireEvent.click(screen.getByRole('button', { name: 'Step outside' }));
    await screen.findByRole('heading', { level: 1 });
    expect(dock()).not.toBeInTheDocument();
  });
});

describe('keyboard, wheel and deep links', () => {
  it('←/→ change cars and Esc steps outside', async () => {
    await board();
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(await screen.findByText(/Car 02 \/ 07/)).toBeInTheDocument();
    await settle();
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(await screen.findByText(/Car 01 \/ 07/)).toBeInTheDocument();
    await settle();
    fireEvent.keyDown(window, { key: 'ArrowRight', ctrlKey: true });
    expect(screen.getByText(/Car 01 \/ 07/)).toBeInTheDocument();
    await settle();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
  });

  it('wheel boards from the hero but never changes cars', async () => {
    await startAtHero();
    fireEvent.wheel(window, { deltaY: 120 });
    expect(await screen.findByText(/Car 01 \/ 07/)).toBeInTheDocument();
    await settle();
    for (const deltaY of [120, -120]) {
      fireEvent.wheel(window, { deltaY });
      await act(() => new Promise((r) => setTimeout(r, 100)));
      expect(screen.getByText(/Car 01 \/ 07/)).toBeInTheDocument();
    }
  });

  it('opens straight into a car from #car-04 and keeps the hash in step', async () => {
    window.history.replaceState(null, '', '/#car-04');
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Alloca' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next car' }));
    await screen.findByText(/Car 05 \/ 07/);
    expect(window.location.hash).toBe('#car-05');
    fireEvent.click(screen.getByRole('button', { name: 'Step Outside' }));
    await screen.findByRole('heading', { level: 1 });
    expect(window.location.hash).toBe('');
  });

  it('parses only valid car hashes', () => {
    expect(carFromHash('#car-01')).toBe(0);
    expect(carFromHash('#car-05')).toBe(4);
    expect(carFromHash('#car-07')).toBe(6);
    expect(carFromHash('#review')).toBe(6);
    expect(carFromHash('#car-08')).toBeNull();
    expect(carFromHash('#car-3')).toBeNull();
    expect(carFromHash('')).toBeNull();
  });
});
