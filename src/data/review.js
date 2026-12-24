// Peer review rules shared by the site, Edit Mode and the server function.
// Plain JS on purpose: Vercel runs api/reviews.js as it is, so it can only import JS.
import { z } from 'zod';

export const REVIEW_MAX = 480;
/** The one thing that makes a review public. */
export const APPROVED_LABEL = 'approved';

const line = (/** @type {number} */ max) => z.string().trim().min(1).max(max);

export const ReviewSchema = z.object({
  name: line(60),
  role: line(80),
  organization: line(80),
  message: line(REVIEW_MAX),
  /** Square JPEG data URL made in the reviewer's browser, or '' for initials. */
  photo: z
    .string()
    .max(40_000)
    .regex(/^(data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2})?$/)
    .default(''),
});

/** The GitHub issue that holds a review while it waits. JSON keeps user text from being read as markdown or @mentions. */
export function reviewToIssue(/** @type {z.infer<typeof ReviewSchema>} */ review) {
  return {
    title: `Review from ${review.name}`,
    body: `\`\`\`json\n${JSON.stringify(review, null, 2)}\n\`\`\`\n\nTo show it on the site, add the label \`${APPROVED_LABEL}\`; remove the label to take it down. To reject it, close this issue without the label.${
      review.photo ? '\nIt includes a photo: open Edit Mode → Reviews to see it first.' : ''
    }`,
  };
}

/**
 * Reads a review back from an issue; null when the issue is not a valid review.
 * @param {{ number: number, body?: string | null, created_at: string, labels?: (string | { name?: string })[] }} issue
 */
export function issueToReview(issue) {
  const json = /```json\r?\n([\s\S]*?)\r?\n```/.exec(issue.body ?? '')?.[1];
  if (!json) return null;
  let raw;
  try {
    raw = JSON.parse(json);
  } catch {
    return null;
  }
  const review = ReviewSchema.safeParse(raw);
  if (!review.success) return null;
  const approved = (issue.labels ?? []).some((l) => (typeof l === 'string' ? l : l.name) === APPROVED_LABEL);
  return { id: issue.number, date: issue.created_at.slice(0, 10), approved, ...review.data };
}
