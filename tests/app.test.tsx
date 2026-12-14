import { fireEvent, render, screen } from '@testing-library/react';
import App from '../src/app/App';

const board = () => fireEvent.click(screen.getAllByRole('button', { name: /click train to board/i })[0]!);
const dock = () => screen.getByRole('navigation', { name: 'Train cars' });

describe('App navigation (Phase 2, no animation)', () => {
  it('opens on the exterior hero with the owner name and tagline', () => {
    render(<App />);
    expect(screen.getByText('Kyle Angelo C. Castro')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Next stop: my work.');
  });

  it('boards into Car 01 and moves between cars with the dock', () => {
    render(<App />);
    board();
    expect(screen.getByText(/Car 01 \/ 05/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Bachelor of Science/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Projects/ }));
    expect(screen.getByRole('button', { name: /Projects/ })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('heading', { name: 'OmniRead' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next car' }));
    expect(screen.getByRole('heading', { name: /Future Forge/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next car' }));
    expect(screen.getByText('Let’s build something together.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next car' })).toBeDisabled();
  });

  it('steps outside from the HUD button and from Previous on car 01', () => {
    render(<App />);
    board();
    fireEvent.click(screen.getByRole('button', { name: 'Step Outside' }));
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();

    board();
    fireEvent.click(screen.getByRole('button', { name: 'Step outside' }));
    expect(dock).toThrow();
  });
});
