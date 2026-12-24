// Contact form rules shared by the site and the server function (plain JS for the same reason as review.js).
import { z } from 'zod';

export const MESSAGE_MAX = 2000;
export const MESSAGE_TITLE = 'Message from ';

export const MessageSchema = z.object({
  name: z.string().trim().max(60).default(''),
  email: z.union([z.literal(''), z.email().max(254)]).default(''),
  message: z.string().trim().min(1).max(MESSAGE_MAX),
});

/** The private GitHub issue a message arrives as. */
export function messageToIssue(/** @type {z.infer<typeof MessageSchema>} */ { name, email, message }) {
  // GitHub doesn't wrap code blocks, so break long lines at a space.
  const wrapped = message.replace(/(?=.{91})(.{1,90})[ \t]+/g, '$1\n');
  const text = `Name: ${name || 'Anonymous'}\nEmail: ${email || 'not given'}\n\n${wrapped}\n`;
  return {
    title: `${MESSAGE_TITLE}${name || 'Anonymous'}`,
    // Four leading spaces make a code block: nothing typed here is read as markdown, a mention or a review.
    body: `${text.replace(/^/gm, '    ')}\n\nClose this issue once you have read it.`,
  };
}
