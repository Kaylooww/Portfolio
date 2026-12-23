// Vercel function: the only server code on the site (docs/09).
// POST files a peer review as an issue in the owner's private repo; GET returns the approved ones.
// REVIEWS_GITHUB_TOKEN can only touch issues in that repo. It lives in Vercel and never reaches the browser.
import { APPROVED_LABEL, ReviewSchema, issueToReview, reviewToIssue } from '../src/data/review.js';

const MAX_BODY = 60_000;
const MAX_PENDING = 30; // shortcut: caps spam without storing visitor data; add Vercel rate limiting if it ever fills up

const json = (/** @type {number} */ status, /** @type {unknown} */ body, headers = {}) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });

const closed = () => json(503, { error: "Reviews aren't open yet." });
const failed = () => json(502, { error: 'The review inbox is unavailable right now. Please try again later.' });

/** Returns the issues API's JSON, or null when GitHub can't be reached or refuses. */
async function issues(query = '', /** @type {RequestInit} */ init = {}) {
  try {
    const res = await fetch(`https://api.github.com/repos/${process.env.VITE_REVIEWS_REPO}/issues${query}`, {
      ...init,
      signal: AbortSignal.timeout(8000),
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'portfolio-reviews',
        Authorization: `Bearer ${process.env.REVIEWS_GITHUB_TOKEN}`,
      },
    });
    if (res.ok) return await res.json();
    console.error(`GitHub issues API returned ${res.status}`);
  } catch (e) {
    console.error('GitHub issues API unreachable:', e instanceof Error ? e.name : 'unknown');
  }
  return null;
}

const configured = () => !!process.env.VITE_REVIEWS_REPO && !!process.env.REVIEWS_GITHUB_TOKEN;

export async function GET() {
  if (!configured()) return closed();
  const found = await issues(`?state=open&labels=${APPROVED_LABEL}&per_page=100`);
  if (!found) return failed();
  const reviews = found.map(issueToReview).filter((/** @type {{ approved: boolean } | null} */ r) => r?.approved);
  return json(200, { reviews }, { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' });
}

export async function POST(/** @type {Request} */ request) {
  if (!configured()) return closed();
  // Requiring JSON makes browsers preflight cross-site requests, which then fail: only this site's form can post.
  if (!request.headers.get('content-type')?.startsWith('application/json')) return json(415, { error: 'Send JSON.' });
  const text = await request.text();
  if (text.length > MAX_BODY) return json(413, { error: 'That review is too large.' });
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    return json(400, { error: 'Send JSON.' });
  }
  if (body?.website) return json(201, { ok: true }); // hidden field: only bots fill it, so drop it quietly
  const review = ReviewSchema.safeParse(body);
  if (!review.success) return json(400, { error: 'Fill in every required field, then try again.' });

  const open = await issues('?state=open&per_page=100');
  if (!open) return failed();
  const pending = open.map(issueToReview).filter((/** @type {{ approved: boolean } | null} */ r) => r && !r.approved);
  if (pending.length >= MAX_PENDING) return json(429, { error: 'Lots of reviews are waiting right now. Please try again later.' });

  const created = await issues('', { method: 'POST', body: JSON.stringify(reviewToIssue(review.data)) });
  return created ? json(201, { ok: true }) : failed();
}
