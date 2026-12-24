import { act, fireEvent, render, screen, within } from '@testing-library/react';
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
  it('introduces the owner in the first car', () => {
    render(<Cabin car={0} data={INITIAL_PORTFOLIO_DATA} onNavigate={noop} onExit={noop} />);
    expect(screen.getByRole('heading', { level: 2, name: 'About Me' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Photo of Kyle Angelo C. Castro' })).toBeInTheDocument();
    expect(screen.getByText(/BS Information Technology student/)).toBeInTheDocument();
  });

  it('lists every school with its years, newest first', () => {
    render(<Cabin car={1} data={INITIAL_PORTFOLIO_DATA} onNavigate={noop} onExit={noop} />);
    const steps = screen.getAllByRole('heading', { level: 3 }).map((h) => h.closest('li')!.textContent);
    expect(steps).toEqual([
      expect.stringMatching(/^2024 – Present.*Bachelor of Science in Information Technology.*Cebu Institute of Technology/),
      expect.stringMatching(/^2022 – 2024.*Senior High School.*STEM.*Cebu Institute of Technology.*Graduated with Honors/),
      expect.stringMatching(/^2018 – 2022.*Junior High School.*Three H Redwood Academy.*Graduated with Honors/),
      expect.stringMatching(/^2012 – 2018.*Elementary.*Three H Redwood Academy$/),
    ]);
    expect(screen.queryByText('Coursework')).toBeNull(); // removed by owner request
  });

  it('shows skills as named icon buttons that expand to their text, each on its own', () => {
    const data = structuredClone(INITIAL_PORTFOLIO_DATA);
    data.skills[0]!.items.push('Zig'); // no logo on file
    render(<Cabin car={2} data={data} onNavigate={noop} onExit={noop} />);
    for (const name of INITIAL_PORTFOLIO_DATA.skills.flatMap((s) => s.items)) {
      const button = screen.getByRole('button', { name });
      expect(button).toHaveAttribute('aria-expanded', 'false');
      expect(button.querySelector('svg path')).toBeInTheDocument();
    }
    expect(screen.getByRole('button', { name: 'Zig' }).querySelector('svg')).toBeNull();
    const react = screen.getByRole('button', { name: 'React' });
    const colors = (name: string) => [...screen.getByRole('button', { name }).querySelectorAll('path')].map((el) => el.getAttribute('fill'));
    expect(colors('React')).toEqual(['#61DAFB']);
    expect(colors('Python')).toEqual(['#3776AB', '#FFD43B']); // two-colour logo
    expect(colors('GitHub')).toEqual([null]); // officially black, so it stays white on the dark card
    fireEvent.click(react);
    fireEvent.click(screen.getByRole('button', { name: 'Vite' }));
    expect(react).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(react);
    expect(react).toHaveAttribute('aria-expanded', 'false');
  });

  it('hides the résumé button when there is no résumé', () => {
    const data = structuredClone(INITIAL_PORTFOLIO_DATA);
    data.profile.resumeUrl = '';
    render(<Cabin car={0} data={data} onNavigate={noop} onExit={noop} />);
    expect(screen.getByText('Hi, I’m Kyle.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /résumé/i })).toBeNull();
  });

  it('groups projects by year, latest first, keeping the order of the data inside a year', () => {
    const { unmount } = render(<Cabin car={3} data={INITIAL_PORTFOLIO_DATA} onNavigate={noop} onExit={noop} />);
    const shown = () =>
      screen.getAllByRole('region').map((s) => [s.getAttribute('aria-label'), ...within(s).getAllByRole('heading', { level: 4 }).map((h) => h.textContent)]);
    expect(shown()).toEqual([
      ['2026', 'A.I.M.S — Air In My Street', 'Memoria', 'OmniRead', 'WhAtEvErTsIs', 'Structura', 'PinPoint', 'Rot', 'Alloca'],
      ['2025', 'Akhai'],
    ]);
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['2026 08 projects', '2025 01 project']);
    unmount();
    const data = structuredClone(INITIAL_PORTFOLIO_DATA);
    data.projects = ['', '2025', '2027'].map((year, i) => ({ ...data.projects[0]!, id: `p${i}`, title: `T${i}`, year }));
    render(<Cabin car={3} data={data} onNavigate={noop} onExit={noop} />);
    expect(shown()).toEqual([['2027', 'T2'], ['2025', 'T1'], ['Other', 'T0']]);
  });

  it('shows project links only when a URL is set, opening safely in a new tab', () => {
    const data = structuredClone(INITIAL_PORTFOLIO_DATA);
    data.projects = data.projects.slice(0, 2).map((p) => ({ ...p, liveUrl: '', repoUrl: '' }));
    data.projects[1]!.repoUrl = 'https://github.com/Kaylooww/pinpoint';
    render(<Cabin car={3} data={data} onNavigate={noop} onExit={noop} />);
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute('href', 'https://github.com/Kaylooww/pinpoint');
    expect(links[0]).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('expands a project into details with all its links, and Esc or Back returns focus to its card', () => {
    const data = structuredClone(INITIAL_PORTFOLIO_DATA);
    Object.assign(data.projects.find((p) => p.title === 'PinPoint')!, {
      liveUrl: '',
      repoUrl: 'https://github.com/Kaylooww/pinpoint',
      role: 'Team lead: ran the sprint.',
      details: 'Runs fully offline.',
      highlights: ['Cites the source page'],
      links: [{ id: 'lnk-1', label: 'Demo video', url: 'https://example.com/demo' }],
    });
    const onExit = vi.fn();
    render(<Cabin car={3} data={data} onNavigate={noop} onExit={onExit} />);
    const card = screen.getByRole('button', { name: 'Details: PinPoint' });
    expect(card.closest('li')).toHaveTextContent('My role: Team lead: ran the sprint.');
    fireEvent.click(card);
    expect(screen.getByRole('heading', { level: 3, name: 'PinPoint' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 4, name: 'My role' })).toBeInTheDocument();
    expect(screen.getByText('Team lead: ran the sprint.')).toBeInTheDocument();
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
    const back = screen.getByRole('button', { name: 'Back to all projects' });
    expect(back).toHaveFocus();
    fireEvent.keyDown(back, { key: 'Escape' });
    expect(onExit).not.toHaveBeenCalled(); // Esc closed the detail, not the train
    expect(screen.getByRole('button', { name: 'Details: PinPoint' })).toHaveFocus();
  });

  it('groups certifications under headings, newest first within each group', () => {
    render(<Cabin car={4} data={INITIAL_PORTFOLIO_DATA} onNavigate={noop} onExit={noop} />);
    const groups = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(groups).toEqual([
      'Hackathons & Competition04',
      'Web Development03',
      'Programming03',
      'Project Management04',
      'Events & Research01',
    ]);
    const web = screen.getByRole('region', { name: 'Web Development' });
    fireEvent.click(web.querySelector('summary')!);
    expect(within(web).getAllByRole('heading', { level: 4 }).map((h) => h.textContent)).toEqual([
      'Back-End Development',
      'Front-End Web Development',
      'Introduction to HTML',
    ]);
    expect(within(web).getByText('Oct 2026 · certification')).toBeInTheDocument();
  });

  it('collapses and expands each certification group on its own', () => {
    render(<Cabin car={4} data={INITIAL_PORTFOLIO_DATA} onNavigate={noop} onExit={noop} />);
    const group = (name: string) => screen.getByRole('region', { name }).querySelector('details')!;
    expect(document.querySelectorAll('details[open]')).toHaveLength(0); // all start collapsed
    fireEvent.click(group('Hackathons & Competition').querySelector('summary')!);
    fireEvent.click(group('Programming').querySelector('summary')!);
    expect(group('Programming').open).toBe(true);
    expect(group('Hackathons & Competition').open).toBe(true);
    fireEvent.click(group('Programming').querySelector('summary')!);
    expect(group('Programming').open).toBe(false);
  });

  it('shows one description per card and everything else in the details view', () => {
    const onExit = vi.fn();
    render(<Cabin car={4} data={INITIAL_PORTFOLIO_DATA} onNavigate={noop} onExit={onExit} />);
    const hacks = screen.getByRole('region', { name: 'Hackathons & Competition' });
    fireEvent.click(hacks.querySelector('summary')!);
    expect(within(hacks).getAllByRole('heading', { level: 4 }).map((h) => h.textContent)).toEqual([
      'DS2 Hackathon',
      'Malfunction Hackathon 2026',
      'Philippine Startup Challenge XI',
      'ALMA Future Forge Hackathon',
    ]);
    expect(within(hacks).getByText('Sep 2026 – Oct 2026 · competition')).toBeInTheDocument();
    expect(within(hacks).getByText(/Built ARaL with Team Sidlak/)).toBeInTheDocument();
    expect(within(hacks).queryByText(/Top 25 finalists out of 243/)).toBeNull();
    expect(within(hacks).queryByRole('link')).toBeNull();

    fireEvent.click(within(hacks).getByRole('button', { name: 'View details: Philippine Startup Challenge XI' }));
    const detail = screen.getByRole('article', { name: 'Philippine Startup Challenge XI' });
    expect(within(detail).getByText(/Top 25 finalists out of 243/)).toBeInTheDocument();
    expect(within(detail).getByText(/DICT ICT Industry Development Bureau/)).toBeInTheDocument();
    const back = within(detail).getByRole('button', { name: 'Back to all certifications' });
    expect(back).toHaveFocus();
    fireEvent.keyDown(back, { key: 'Escape' });
    expect(onExit).not.toHaveBeenCalled(); // Esc closed the detail, not the train
    expect(hacks.querySelector('details')!.open).toBe(true); // the group is still expanded
    expect(screen.getByRole('button', { name: 'View details: Philippine Startup Challenge XI' })).toHaveFocus();
  });

  it.each([
    ['Events & Research', '13th Research Congress — Certificate of Participation', 'Open PDF', '/assets/certificates/research-congress.pdf'],
    ['Hackathons & Competition', 'Malfunction Hackathon 2026', 'Open certificate', '/assets/certificates/malfunction-hackathon.webp'],
  ])('opens the certificate file from the details view (%s)', async (group, title, link, href) => {
    const { container } = render(<Cabin car={4} data={INITIAL_PORTFOLIO_DATA} onNavigate={noop} onExit={noop} />);
    fireEvent.click(screen.getByRole('region', { name: group }).querySelector('summary')!);
    fireEvent.click(screen.getByRole('button', { name: `View details: ${title}` }));
    expect(screen.getByRole('img', { name: `Certificate: ${title}` })).toBeInTheDocument();
    const file = screen.getByRole('link', { name: new RegExp(link) });
    expect(file).toHaveAttribute('href', href);
    expect(file).toHaveAttribute('target', '_blank');
    await expectNoAxeViolations(container);
  });

  it('puts ungrouped certifications under "Other"', () => {
    const data = structuredClone(INITIAL_PORTFOLIO_DATA);
    data.certifications = [{ ...data.certifications[0]!, group: '' }];
    render(<Cabin car={4} data={data} onNavigate={noop} onExit={noop} />);
    expect(screen.getByRole('region', { name: 'Other' })).toBeInTheDocument();
  });

  it('puts the photo at the top of the contact car, above the heading', () => {
    render(<Cabin car={5} data={INITIAL_PORTFOLIO_DATA} onNavigate={noop} onExit={noop} />);
    const photo = screen.getByRole('img', { name: 'Photo of Kyle Angelo C. Castro' });
    expect(photo.compareDocumentPosition(screen.getByText('Page the conductor.')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('lists each contact channel once, with its coloured icon', () => {
    render(<Cabin car={5} data={INITIAL_PORTFOLIO_DATA} onNavigate={noop} onExit={noop} />);
    const colors = (name: string) => [...screen.getByRole('heading', { name }).querySelectorAll('path')].map((el) => el.getAttribute('fill'));
    expect(colors('Email')).toHaveLength(5); // Gmail's envelope
    expect(colors('GitHub')).toEqual([null]); // white: the brand has no colour
    expect(colors('LinkedIn')).toContain('#0A66C2');
    expect(colors('Location')).toEqual(['#EA4335']);
    expect(screen.getByRole('link', { name: /Open LinkedIn/ })).toHaveAttribute('href', 'https://www.linkedin.com/in/kyle-angelo-castro-59a74b430/');
    expect(screen.getByText('linkedin.com/in/kyle-angelo-castro-59a74b430')).toBeInTheDocument();
    expect(screen.queryByText(/kylecastro\.vercel\.app/)).toBeNull(); // visitors are already here
  });

  it('copies the email address (without mailto:) and announces it', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    render(<Cabin car={5} data={INITIAL_PORTFOLIO_DATA} onNavigate={noop} onExit={noop} />);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Copy Email' })));
    expect(writeText).toHaveBeenCalledWith('kaylocastro1@gmail.com');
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
