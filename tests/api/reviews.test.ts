import { GET, POST } from '../../api/reviews.js';
import { issueToReview, reviewToIssue } from '../../src/data/review.js';
import { createReviewsService } from '../../src/storage/reviewsService';

const review = { name: 'Alex Santos', role: 'Teammate', organization: 'CIT-U', message: 'Great to work with.\n```\n@everyone', photo: '' };
const issue = (number: number, labels: string[], body = reviewToIssue(review).body) => ({
  number,
  body,
  created_at: '2026-12-20T03:00:00Z',
  labels: labels.map((name) => ({ name })),
});
const post = (body: unknown, type = 'application/json') =>
  POST(new Request('https://site.test/api/reviews', { method: 'POST', headers: { 'content-type': type }, body: JSON.stringify(body) }));

let github: ReturnType<typeof vi.fn>;
beforeEach(() => {
  vi.stubEnv('VITE_REVIEWS_REPO', 'owner/reviews');
  vi.stubEnv('REVIEWS_GITHUB_TOKEN', 'test-token-not-real');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  github = vi.fn(async (_url: string, init?: RequestInit) => Response.json(init?.method === 'POST' ? { number: 9 } : []));
  vi.stubGlobal('fetch', github);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('survives the trip through a GitHub issue, whatever the text contains', () => {
  expect(issueToReview(issue(1, []))).toEqual({ id: 1, date: '2026-12-20', approved: false, ...review });
  expect(issueToReview(issue(1, [], 'just a note'))).toBeNull();
});

describe('POST /api/reviews', () => {
  it('files a valid review as an issue without any label, so it starts hidden', async () => {
    expect((await post({ ...review, approved: true, labels: ['approved'] })).status).toBe(201);
    const [url, init] = github.mock.calls.at(-1)!;
    expect(url).toBe('https://api.github.com/repos/owner/reviews/issues');
    const sent = JSON.parse(init.body);
    expect(Object.keys(sent)).toEqual(['title', 'body']);
    expect(issueToReview({ ...issue(1, []), body: sent.body })).toMatchObject({ approved: false, message: review.message });
  });

  it.each([
    ['a missing name', { ...review, name: ' ' }],
    ['a message over 480 characters', { ...review, message: 'x'.repeat(481) }],
    ['a photo that is not a JPEG data URL', { ...review, photo: 'https://evil.test/track.png' }],
    ['an SVG photo', { ...review, photo: 'data:image/svg+xml;base64,PHN2Zz4=' }],
  ])('rejects %s without calling GitHub', async (_what, body) => {
    expect((await post(body)).status).toBe(400);
    expect(github).not.toHaveBeenCalled();
  });

  it('drops bot submissions, non-JSON posts and a flooded inbox', async () => {
    expect((await post({ ...review, website: 'spam.test' })).status).toBe(201);
    expect((await post(review, 'text/plain')).status).toBe(415);
    expect(github).not.toHaveBeenCalled();
    github.mockResolvedValueOnce(Response.json(Array.from({ length: 30 }, (_, i) => issue(i, []))));
    expect((await post(review)).status).toBe(429);
    expect(github).toHaveBeenCalledTimes(1);
  });

  it('says so, without leaking the token, when GitHub refuses or nothing is configured', async () => {
    github.mockResolvedValueOnce(Response.json({ message: 'Bad credentials' }, { status: 401 }));
    const refused = await post(review);
    expect(refused.status).toBe(502);
    expect(await refused.text()).not.toMatch(/test-token|credentials/i);
    vi.stubEnv('REVIEWS_GITHUB_TOKEN', '');
    expect((await post(review)).status).toBe(503);
    expect((await GET()).status).toBe(503);
  });
});

it('GET returns approved reviews only, open or closed, even if GitHub sends more', async () => {
  github.mockResolvedValueOnce(Response.json([issue(1, ['approved']), issue(2, []), issue(3, ['approved'], 'not a review')]));
  const res = await GET();
  expect(github.mock.calls[0]![0]).toContain('state=all&labels=approved');
  expect((await res.json()).reviews.map((r: { id: number }) => r.id)).toEqual([1]);
});

it('owner moderation talks only to api.github.com and explains a token without access', async () => {
  const service = createReviewsService({ repo: 'owner/reviews' });
  const creds = { pat: 'test-owner-token', gistId: 'g' };
  await service.moderate(creds, 7, 'approve');
  await service.moderate(creds, 7, 'hide');
  await service.moderate(creds, 7, 'reject');
  expect(github.mock.calls.map(([url, init]) => `${init.method} ${url}`)).toEqual([
    'POST https://api.github.com/repos/owner/reviews/issues/7/labels',
    'DELETE https://api.github.com/repos/owner/reviews/issues/7/labels/approved',
    'PATCH https://api.github.com/repos/owner/reviews/issues/7',
  ]);
  // The label alone keeps a review public, so rejecting has to drop it as well as close the issue.
  expect(JSON.parse(github.mock.calls[2]![1].body)).toEqual({ state: 'closed', state_reason: 'not_planned', labels: [] });
  github.mockResolvedValueOnce(new Response('', { status: 404 }));
  await expect(service.loadAll(creds)).rejects.toThrow(/Issues: Read and write/);
});

it('lists pending reviews first, then every live one, including those whose issue is closed', async () => {
  github.mockImplementation(async (url: string) =>
    Response.json(url.includes('state=closed&labels=approved') ? [issue(1, ['approved'])] : [issue(3, ['approved']), issue(2, [])]),
  );
  const found = await createReviewsService({ repo: 'owner/reviews' }).loadAll({ pat: 'test-owner-token', gistId: 'g' });
  expect(found.map((r) => r.id)).toEqual([2, 3, 1]);
});
