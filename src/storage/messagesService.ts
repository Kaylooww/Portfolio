import type { z } from 'zod';
import type { MessageSchema } from '../data/message.js';
import { postToInbox, reviewsService } from './reviewsService';

/** `website` is the hidden bot trap; people leave it empty. */
export type NewMessage = z.infer<typeof MessageSchema> & { website: string };

/** The contact form shares the reviews' private inbox, so it opens with it (docs/09). */
export const messagesOpen = reviewsService.open;

export const sendMessage = (message: NewMessage) =>
  postToInbox('/api/messages', message, "Your message couldn't be sent. Please try again later, or email me instead.");
