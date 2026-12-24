import { POST } from '../../api/messages.js';
import { messageToIssue } from '../../src/data/message.js';
import { issueToReview } from '../../src/data/review.js';

const message = { name: 'Alex', email: 'alex@example.com', message: 'Hello!\n@everyone **bold**' };
const post = (body: unknown, type = 'application/json') =>
  POST(new Request('https://site.test/api/messages', { method: 'POST', headers: { 'content-type': type }, body: JSON.stringify(body) }));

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

it('files a message in the private inbox as plain text', async () => {
  expect((await post(message)).status).toBe(201);
  const [url, init] = github.mock.calls.at(-1)!;
  expect(url).toBe('https://api.github.com/repos/owner/reviews/issues');
  const sent = JSON.parse(init.body);
  expect(sent.title).toBe('Message from Alex');
  // Four leading spaces make a code block: no markdown, no mentions.
  expect(sent.body).toContain('    Email: alex@example.com\n');
  expect(sent.body).toContain('    Hello!\n    @everyone **bold**\n');
});

it('accepts an anonymous message', async () => {
  expect((await post({ name: '', email: '', message: 'Hi' })).status).toBe(201);
  expect(JSON.parse(github.mock.calls.at(-1)![1].body).title).toBe('Message from Anonymous');
});

it('wraps long lines without losing words', () => {
  const words = Array.from({ length: 120 }, (_, i) => `word${i}`).join(' ');
  const { body } = messageToIssue({ name: '', email: '', message: words });
  expect(Math.max(...body.split('\n').map((l) => l.length))).toBeLessThanOrEqual(94);
  expect(body.replace(/\s+/g, ' ')).toContain(words);
});

it('can never pass for a review, even if one is pasted in and the issue is labelled approved', () => {
  const review = JSON.stringify({ name: 'Fake', role: 'CEO', organization: 'X', message: 'Great', photo: '' });
  const { body } = messageToIssue({ name: '', email: '', message: `\`\`\`json\n${review}\n\`\`\`` });
  expect(issueToReview({ number: 1, body, created_at: '2026-12-24T00:00:00Z', labels: ['approved'] })).toBeNull();
});

it.each([
  ['an empty message', { ...message, message: '  ' }],
  ['a message over 2000 characters', { ...message, message: 'x'.repeat(2001) }],
  ['a broken email address', { ...message, email: 'alex@' }],
])('rejects %s without calling GitHub', async (_what, body) => {
  expect((await post(body)).status).toBe(400);
  expect(github).not.toHaveBeenCalled();
});

it('drops bots and non-JSON posts, and stops at 30 unread messages without counting reviews', async () => {
  expect((await post({ ...message, website: 'spam.test' })).status).toBe(201);
  expect((await post(message, 'text/plain')).status).toBe(415);
  expect(github).not.toHaveBeenCalled();
  const open = (title: string) => Response.json(Array.from({ length: 30 }, (_, i) => ({ number: i, title })));
  github.mockResolvedValueOnce(open('Review from Alex'));
  expect((await post(message)).status).toBe(201);
  github.mockResolvedValueOnce(open('Message from Alex'));
  expect((await post(message)).status).toBe(429);
});

it('says so, without leaking the token, when GitHub refuses or nothing is configured', async () => {
  github.mockResolvedValueOnce(Response.json({ message: 'Bad credentials' }, { status: 401 }));
  const refused = await post(message);
  expect(refused.status).toBe(502);
  expect(await refused.text()).not.toMatch(/test-token|credentials/i);
  vi.stubEnv('REVIEWS_GITHUB_TOKEN', '');
  expect((await post(message)).status).toBe(503);
});
