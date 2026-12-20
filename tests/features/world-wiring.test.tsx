import { act, fireEvent, render, screen } from '@testing-library/react';
import { INITIAL_PORTFOLIO_DATA } from '../../src/data/defaultData';
import { Cabin } from '../../src/features/cabin/Cabin';
import { Hero } from '../../src/features/hero/Hero';
import type { World } from '../../src/features/world/World';

// jsdom has no WebGL, so the real three.js World can't run here; a stand-in checks that the scenes drive it.
function fakeWorld(over: Record<string, unknown> = {}) {
  return {
    car: 0,
    inside: true,
    board: vi.fn(() => Promise.resolve()),
    goToCar: vi.fn(() => Promise.resolve()),
    exit: vi.fn(() => Promise.resolve()),
    jumpTo: vi.fn(),
    showBadge: vi.fn(),
    sweepToFront: vi.fn(() => Promise.resolve()),
    badgeScreen: () => ({ x: 0, y: 0, size: 40 }),
    ...over,
  } as unknown as World;
}

describe('scenes drive the 3D world', () => {
  it('hero boards through the world and exposes train clicks', async () => {
    const world = fakeWorld();
    const onBoard = vi.fn();
    const { container } = render(<Hero profile={INITIAL_PORTFOLIO_DATA.profile} onBoard={onBoard} world={world} />);
    expect(container.querySelector('img[src="/assets/train.svg"]')).toBeNull(); // no 2D train when the 3D one is on
    fireEvent.click(screen.getByRole('button', { name: /click train to board/i }));
    await act(() => Promise.resolve());
    expect(world.board).toHaveBeenCalledTimes(1);
    expect(onBoard).toHaveBeenCalledTimes(1);
    expect(typeof world.onTrainClick).toBe('function');
  });

  it('cabin glides through the world between cars and steps out through it', async () => {
    const world = fakeWorld();
    const onNavigate = vi.fn();
    const onExit = vi.fn();
    render(<Cabin car={0} data={INITIAL_PORTFOLIO_DATA} world={world} onNavigate={onNavigate} onExit={onExit} />);
    expect(world.jumpTo).not.toHaveBeenCalled(); // already inside car 01

    fireEvent.click(screen.getByRole('button', { name: 'Next car' }));
    await act(() => Promise.resolve());
    expect(world.goToCar).toHaveBeenCalledWith(1);
    expect(onNavigate).toHaveBeenCalledWith(1);

    fireEvent.click(screen.getByRole('button', { name: 'Step Outside' }));
    await act(() => Promise.resolve());
    expect(world.exit).toHaveBeenCalledTimes(1);
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it('cuts the camera into the car when the cabin opens without a ride (deep link)', () => {
    const world = fakeWorld({ inside: false });
    render(<Cabin car={2} data={INITIAL_PORTFOLIO_DATA} world={world} onNavigate={vi.fn()} onExit={vi.fn()} />);
    expect(world.jumpTo).toHaveBeenCalledWith(2);
  });
});
