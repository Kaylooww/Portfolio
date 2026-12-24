// Vercel function for peer reviews (docs/09).
// POST files a review as an issue in the owner's private repo; GET returns the approved ones.
import { APPROVED_LABEL, ReviewSchema, issueToReview, reviewToIssue } from '../src/data/review.js';
import { configured, failed, issues, json, readPost } from './_inbox.js';

const MAX_BODY = 60_000;
const MAX_PENDING = 30; // shortcut: caps spam without storing visitor data; add Vercel rate limiting if it ever fills up

const closed = () => json(503, { error: "Reviews aren't open yet." });

export async function GET() {
  if (!configured()) return closed();
  // The label alone decides: closing an issue does not take its review down.
  const found = await issues(`?state=all&labels=${APPROVED_LABEL}&per_page=100`);
  if (!found) return failed();
  const reviews = found.map(issueToReview).filter((/** @type {{ approved: boolean } | null} */ r) => r?.approved);
  return json(200, { reviews }, { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' });
}

export async function POST(/** @type {Request} */ request) {
  if (!configured()) return closed();
  const body = await readPost(request, MAX_BODY);
  if (body instanceof Response) return body;
  const review = ReviewSchema.safeParse(body);
  if (!review.success) return json(400, { error: 'Fill in every required field, then try again.' });

  const open = await issues('?state=open&per_page=100');
  if (!open) return failed();
  const pending = open.map(issueToReview).filter((/** @type {{ approved: boolean } | null} */ r) => r && !r.approved);
  if (pending.length >= MAX_PENDING) return json(429, { error: 'Lots of reviews are waiting right now. Please try again later.' });

  const created = await issues('', { method: 'POST', body: JSON.stringify(reviewToIssue(review.data)) });
  return created ? json(201, { ok: true }) : failed();
}
