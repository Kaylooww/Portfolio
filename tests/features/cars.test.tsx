import { act, fireEvent, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { INITIAL_PORTFOLIO_DATA } from '../../src/data/defaultData';
import { Cabin } from '../../src/features/cabin/Cabin';
import { CARS } from '../../src/features/cabin/cars';
import { Hero } from '../../src/features/hero/Hero';

const noop = () => {};

async function expectNoAxeViolations(container: HTMLElement) {
  // jsdom has no layout, so contrast can't be measured here (checked in the browser instead).
  const { violations } = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } });
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

describe('cars render from data', () => {
  it('shows project links only when a URL is set, opening safely in a new tab', () => {
    const data = structuredClone(INITIAL_PORTFOLIO_DATA);
    data.projects = data.projects.slice(0, 2).map((p) => ({ ...p, liveUrl: '', repoUrl: '' }));
    data.projects[1]!.repoUrl = 'https://github.com/Kaylooww/pinpoint';
    render(<Cabin car={2} data={data} onNavigate={noop} onExit={noop} />);
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute('href', 'https://github.com/Kaylooww/pinpoint');
    expect(links[0]).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('expands a project into details with all its links, and Esc or Back returns focus to its card', () => {
    const data = structuredClone(INITIAL_PORTFOLIO_DATA);
    Object.assign(data.projects[2]!, {
      title: 'PinPoint',
      liveUrl: '',
      repoUrl: 'https://github.com/Kaylooww/pinpoint',
      details: 'Runs fully offline.',
      highlights: ['Cites the source page'],
      links: [{ id: 'lnk-1', label: 'Demo video', url: 'https://example.com/demo' }],
    });
    const onExit = vi.fn();
    render(<Cabin car={2} data={data} onNavigate={noop} onExit={onExit} />);
    const card = screen.getByRole('button', { name: 'Details: PinPoint' });
    fireEvent.click(card);
    expect(screen.getByRole('heading', { level: 3, name: 'PinPoint' })).toBeInTheDocument();
    expect(screen.getByText('Runs fully offline.')).toBeInTheDocument();
    expect(screen.getByText('Cites the source page')).toBeInTheDocument();
    expect(screen.getAllByRole('link').map((l) => l.getAttribute('href'))).toEqual([
      'https://github.com/Kaylooww/pinpoint',
      'https://example.com/demo',
    ]);
    // Screenshot sits below the links, full width (owner request).
    const img = screen.getByRole('img', { name: 'Screenshot of PinPoint' });
    const lastLink = screen.getAllByRole('link').at(-1)!;
    expect(lastLink.compareDocumentPosition(img) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(img.parentElement).toBe(img.closest('article')); // not a side column
    const back = screen.getByRole('button', { name: /All projects/ });
    expect(back).toHaveFocus();
    fireEvent.keyDown(back, { key: 'Escape' });
    expect(onExit).not.toHaveBeenCalled(); // Esc closed the detail, not the train
    expect(screen.getByRole('button', { name: 'Details: PinPoint' })).toHaveFocus();
  });

  it('sorts certifications newest first and labels them by month and kind', () => {
    render(<Cabin car={3} data={INITIAL_PORTFOLIO_DATA} onNavigate={noop} onExit={noop} />);
    const titles = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(titles[0]).toMatch(/Future Forge/);
    expect(screen.getByText('Oct 2026 · hackathon')).toBeInTheDocument();
  });

  it('copies the email address (without mailto:) and announces it', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    render(<Cabin car={4} data={INITIAL_PORTFOLIO_DATA} onNavigate={noop} onExit={noop} />);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Copy Email' })));
    expect(writeText).toHaveBeenCalledWith('kyleangelo.castro@cit.edu');
    expect(screen.getByText('Copied to clipboard')).toBeInTheDocument();
  });

  it('has no axe violations on the hero', async () => {
    const { container } = render(<Hero profile={INITIAL_PORTFOLIO_DATA.profile} onBoard={noop} />);
    await expectNoAxeViolations(container);
  });

  it.each(CARS.map((c, i) => [c.label, i] as const))('has no axe violations in the %s car', async (_label, car) => {
    const { container } = render(<Cabin car={car} data={INITIAL_PORTFOLIO_DATA} onNavigate={noop} onExit={noop} />);
    await expectNoAxeViolations(container);
  });
});
