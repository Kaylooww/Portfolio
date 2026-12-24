// Vercel function for the contact form (docs/09): files a message as an issue in the owner's private repo.
// Nothing on the site ever reads messages back.
import { MESSAGE_TITLE, MessageSchema, messageToIssue } from '../src/data/message.js';
import { configured, failed, issues, json, readPost } from './_inbox.js';

const MAX_UNREAD = 30; // shortcut: caps spam without storing visitor data; add Vercel rate limiting if it ever fills up

export async function POST(/** @type {Request} */ request) {
  if (!configured()) return json(503, { error: "The contact form isn't open yet. Please email me instead." });
  const body = await readPost(request, 20_000);
  if (body instanceof Response) return body;
  const message = MessageSchema.safeParse(body);
  if (!message.success) return json(400, { error: 'Write a message and check the email address, then try again.' });

  const open = await issues('?state=open&per_page=100');
  if (!open) return failed();
  const unread = open.filter((/** @type {{ title?: string }} */ i) => i.title?.startsWith(MESSAGE_TITLE));
  if (unread.length >= MAX_UNREAD) return json(429, { error: 'The inbox is full right now. Please email me instead.' });

  const created = await issues('', { method: 'POST', body: JSON.stringify(messageToIssue(message.data)) });
  return created ? json(201, { ok: true }) : failed();
}
