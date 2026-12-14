import { render, screen } from '@testing-library/react';
import App from '../src/app/App';

describe('App (Phase 0 scaffold)', () => {
  it('renders the owner name as the page heading', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Kyle Angelo C. Castro');
  });
});
