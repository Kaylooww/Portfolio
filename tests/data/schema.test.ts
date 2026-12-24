import { INITIAL_PORTFOLIO_DATA } from '../../src/data/defaultData';
import { PortfolioSchema, isSafeUrl } from '../../src/data/schema';

describe('PortfolioSchema', () => {
  it('accepts the built-in default data', () => {
    expect(PortfolioSchema.safeParse(INITIAL_PORTFOLIO_DATA).success).toBe(true);
  });

  it('has the Figma content: 5 sections worth of data', () => {
    expect(INITIAL_PORTFOLIO_DATA.projects).toHaveLength(9);
    expect(INITIAL_PORTFOLIO_DATA.skills).toHaveLength(6);
    expect(INITIAL_PORTFOLIO_DATA.certifications).toHaveLength(15);
  });

  it.each(['javascript:alert(1)', 'data:text/html,x', 'not a url', '//evil.example/x.png'])('rejects unsafe URL %s', (url) => {
    const bad = structuredClone(INITIAL_PORTFOLIO_DATA);
    bad.projects[0]!.liveUrl = url;
    const result = PortfolioSchema.safeParse(bad);
    expect(result.success).toBe(false);
  });

  it.each(['', 'https://x.dev', 'http://x.dev', 'mailto:a@b.c', '/assets/profile.webp'])('allows %s', (url) => {
    expect(isSafeUrl(url)).toBe(true);
  });

  it('only points same-site images and PDFs at files that exist in public/', () => {
    const paths = [
      INITIAL_PORTFOLIO_DATA.profile.avatarUrl,
      INITIAL_PORTFOLIO_DATA.profile.resumeUrl,
      ...INITIAL_PORTFOLIO_DATA.projects.map((p) => p.imageUrl),
      ...INITIAL_PORTFOLIO_DATA.certifications.flatMap((c) => [c.imageUrl, c.pdfUrl]),
    ];
    const files = Object.keys(import.meta.glob('/public/**/*.{webp,png,jpg,svg,pdf}')).map((f) => f.slice('/public'.length));
    for (const path of paths.filter((u) => u.startsWith('/'))) expect(files, path).toContain(path);
  });

  it('says what the owner did on every project', () => {
    for (const p of INITIAL_PORTFOLIO_DATA.projects) expect(p.role, p.title).toBeTruthy();
  });

  it('loads older projects without a year, role, details, highlights or links', () => {
    const old = structuredClone(INITIAL_PORTFOLIO_DATA) as Record<string, unknown> & typeof INITIAL_PORTFOLIO_DATA;
    old.projects = old.projects.map(({ year: _y, role: _r, details: _d, highlights: _h, links: _l, ...p }) => p) as never;
    const result = PortfolioSchema.safeParse(old);
    expect(result.success && result.data.projects[0]).toMatchObject({ year: '', role: '', details: '', highlights: [], links: [] });
  });

  it('loads older certifications without a group, preview or PDF', () => {
    const old = structuredClone(INITIAL_PORTFOLIO_DATA);
    old.certifications = old.certifications.map(({ group: _g, imageUrl: _i, pdfUrl: _p, startDate: _s, highlights: _h, ...c }) => c) as never;
    const result = PortfolioSchema.safeParse(old);
    expect(result.success && result.data.certifications[0]).toMatchObject({ group: '', imageUrl: '', pdfUrl: '', startDate: '', highlights: [] });
  });

  it('rejects an unsafe certificate PDF link', () => {
    const bad = structuredClone(INITIAL_PORTFOLIO_DATA);
    bad.certifications[0]!.pdfUrl = 'javascript:alert(1)';
    expect(PortfolioSchema.safeParse(bad).success).toBe(false);
  });

  it('rejects an unsafe extra project link', () => {
    const bad = structuredClone(INITIAL_PORTFOLIO_DATA);
    bad.projects[0]!.links = [{ id: 'lnk-1', label: 'Demo', url: 'javascript:alert(1)' }];
    expect(PortfolioSchema.safeParse(bad).success).toBe(false);
  });

  it('defaults a missing experience list to []', () => {
    const { experience: _omit, ...rest } = INITIAL_PORTFOLIO_DATA;
    const result = PortfolioSchema.parse(rest);
    expect(result.experience).toEqual([]);
  });
});
