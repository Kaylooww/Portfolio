import { INITIAL_PORTFOLIO_DATA } from '../../src/data/defaultData';
import { STORAGE_KEYS, StorageError, createGistStorage } from '../../src/storage/storageService';

const FAKE_PAT = 'test-token-not-real';
const creds = { pat: FAKE_PAT, gistId: 'abc123' };
const json = (body: unknown, init: ResponseInit = {}) => new Response(JSON.stringify(body), init);
const gistBody = (content: string, login = 'Kaylooww') => ({
  owner: { login },
  files: { 'portfolio.json': { content } },
});

function setup(fetchImpl: (url: string, init?: RequestInit) => Promise<Response>) {
  const fetch = vi.fn(fetchImpl);
  const service = createGistStorage({
    username: 'Kaylooww',
    gistId: 'abc123',
    fetch: fetch as unknown as typeof globalThis.fetch,
    now: () => new Date('2026-12-15T10:00:00Z'),
  });
  return { service, fetch };
}

async function codeOf(p: Promise<unknown>) {
  try {
    await p;
  } catch (e) {
    expect(e).toBeInstanceOf(StorageError);
    expect((e as Error).message).not.toContain(FAKE_PAT);
    return (e as StorageError).code;
  }
  throw new Error('expected a rejection');
}

beforeEach(() => localStorage.clear());

describe('loadPublic', () => {
  it('reads the raw gist URL with a cache-busting timestamp', async () => {
    const { service, fetch } = setup(async () => new Response(JSON.stringify(INITIAL_PORTFOLIO_DATA)));
    const result = await service.loadPublic();
    expect(result.source).toBe('gist');
    expect(fetch.mock.calls[0]![0]).toBe(
      `https://gist.githubusercontent.com/Kaylooww/abc123/raw/portfolio.json?t=${Date.parse('2026-12-15T10:00:00Z')}`,
    );
  });

  it('never sends credentials on the public path', async () => {
    localStorage.setItem(STORAGE_KEYS.pat, FAKE_PAT);
    const { service, fetch } = setup(async () => new Response(JSON.stringify(INITIAL_PORTFOLIO_DATA)));
    await service.loadPublic();
    expect(JSON.stringify(fetch.mock.calls)).not.toContain(FAKE_PAT);
  });

  it.each([
    ['network failure', async () => Promise.reject(new TypeError('offline'))],
    ['404', async () => new Response('nope', { status: 404 })],
    ['malformed JSON', async () => new Response('{oops')],
    ['schema-invalid JSON', async () => json({ hello: 'world' })],
  ])('falls back to built-in data on %s', async (_name, impl) => {
    const { service } = setup(impl);
    const result = await service.loadPublic();
    expect(result.source).toBe('fallback');
    expect(result.data).toBe(INITIAL_PORTFOLIO_DATA);
    expect(result.warning).toBeTruthy();
  });

  it('falls back without fetching when no gist is configured', async () => {
    const fetch = vi.fn();
    const service = createGistStorage({ username: '', gistId: '', fetch });
    expect((await service.loadPublic()).source).toBe('fallback');
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('GitHub API calls', () => {
  it('verifyCredentials sends the GitHub headers and checks the owner', async () => {
    const { service, fetch } = setup(async () => json(gistBody('{}')));
    await expect(service.verifyCredentials(creds)).resolves.toEqual({ login: 'Kaylooww' });
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe('https://api.github.com/gists/abc123');
    expect(init?.headers).toMatchObject({
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      Authorization: `Bearer ${FAKE_PAT}`,
    });
  });

  it('verifyCredentials rejects a gist owned by someone else', async () => {
    const { service } = setup(async () => json(gistBody('{}', 'someone-else')));
    expect(await codeOf(service.verifyCredentials(creds))).toBe('unauthorized');
  });

  it.each([
    [401, {}, 'unauthorized'],
    [403, {}, 'unauthorized'],
    [403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1800000000' }, 'rate_limited'],
    [404, {}, 'not_found'],
    [409, {}, 'conflict'],
    [422, {}, 'conflict'],
    [500, {}, 'unknown'],
  ] as const)('maps HTTP %i to %s', async (status, headers, code) => {
    const { service } = setup(async () => new Response('{}', { status, headers }));
    expect(await codeOf(service.loadForOwner(creds))).toBe(code);
  });

  it('maps a network failure to network', async () => {
    const { service } = setup(() => Promise.reject(new TypeError('offline')));
    expect(await codeOf(service.publish(INITIAL_PORTFOLIO_DATA, creds))).toBe('network');
  });

  it('loadForOwner rejects invalid gist content', async () => {
    const { service } = setup(async () => json(gistBody('{"nope":1}')));
    expect(await codeOf(service.loadForOwner(creds))).toBe('invalid_json');
  });

  it('publish PATCHes portfolio.json with a fresh lastUpdated', async () => {
    const { service, fetch } = setup(async () => json(gistBody('{}')));
    const { data } = await service.publish(INITIAL_PORTFOLIO_DATA, creds);
    expect(data.meta.lastUpdated).toBe('2026-12-15T10:00:00.000Z');
    const init = fetch.mock.calls[0]![1]!;
    expect(init.method).toBe('PATCH');
    const body = JSON.parse(init.body as string);
    expect(JSON.parse(body.files['portfolio.json'].content)).toEqual(data);
    expect(init.body as string).not.toContain(FAKE_PAT);
  });

  it('publish refuses data the public site would reject, without calling GitHub', async () => {
    const { service, fetch } = setup(async () => json({}));
    const bad = structuredClone(INITIAL_PORTFOLIO_DATA);
    bad.profile.resumeUrl = 'javascript:alert(1)';
    expect(await codeOf(service.publish(bad, creds))).toBe('invalid_json');
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('local persistence', () => {
  const { service } = setup(async () => json({}));

  it('round-trips a draft', () => {
    service.saveDraft(INITIAL_PORTFOLIO_DATA);
    expect(service.loadDraft()).toEqual(INITIAL_PORTFOLIO_DATA);
    service.clearDraft();
    expect(service.loadDraft()).toBeNull();
  });

  it('clears a corrupt draft instead of returning it', () => {
    localStorage.setItem(STORAGE_KEYS.draft, '{"broken":');
    expect(service.loadDraft()).toBeNull();
    expect(localStorage.getItem(STORAGE_KEYS.draft)).toBeNull();
  });

  it('saves, loads and clears credentials under the documented keys', () => {
    service.saveCredentials({ pat: ` ${FAKE_PAT} `, gistId: 'abc123' });
    expect(localStorage.getItem('gh_owner_pat')).toBe(FAKE_PAT);
    expect(service.loadCredentials()).toEqual(creds);
    service.clearCredentials();
    expect(service.loadCredentials()).toBeNull();
    expect(localStorage.getItem('gh_gist_id')).toBeNull();
  });

  it('export → import round-trips exactly', async () => {
    const blob = service.exportJson(INITIAL_PORTFOLIO_DATA);
    await expect(service.importJson(blob)).resolves.toEqual(INITIAL_PORTFOLIO_DATA);
  });

  it('import rejects javascript: URLs with a readable message', async () => {
    const bad = structuredClone(INITIAL_PORTFOLIO_DATA);
    bad.profile.socials[0]!.url = 'javascript:alert(1)';
    const p = service.importJson(new Blob([JSON.stringify(bad)]));
    await expect(p).rejects.toThrow(/profile\.socials\.0\.url/);
  });
});
