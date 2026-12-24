import type { z } from 'zod';
import { APPROVED_LABEL, issueToReview, type ReviewSchema } from '../data/review.js';
import { StorageError, type Creds } from './storageService';

export type NewReview = z.infer<typeof ReviewSchema>;
export type Review = NewReview & { id: number; date: string; approved: boolean };

export interface ReviewsService {
  /** False until VITE_REVIEWS_REPO is set: the car then shows no form. */
  readonly open: boolean;
  loadApproved(): Promise<Review[]>;
  /** `website` is the hidden bot trap; people leave it empty. */
  submit(review: NewReview & { website: string }): Promise<void>;
  /** Owner only: every open review, pending first. */
  loadAll(creds: Creds): Promise<Review[]>;
  /** Owner only. approve: public · hide: back to pending · reject: closes the issue. */
  moderate(creds: Creds, id: number, action: 'approve' | 'hide' | 'reject'): Promise<void>;
}

type Deps = { repo: string; fetch?: typeof fetch };

const offline = () => new StorageError('network', "Couldn't reach the inbox. Check your connection and try again.");

/** Posts a visitor's form to one of our server functions; throws a message that is safe to show. */
export async function postToInbox(path: string, body: unknown, fallback: string, doFetch: typeof fetch = (input, init) => globalThis.fetch(input, init)) {
  const res = await doFetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => {
    throw offline();
  });
  if (res.ok) return;
  const { error } = (await res.json().catch(() => ({}))) as { error?: string };
  throw new StorageError('unknown', error ?? fallback);
}

export function createReviewsService({ repo, fetch: doFetch = (input, init) => globalThis.fetch(input, init) }: Deps): ReviewsService {
  // Owner calls go straight to api.github.com with the owner's own token (docs/04), never through our server.
  async function github(creds: Creds, method: string, path: string, body?: unknown): Promise<Response> {
    const res = await doFetch(`https://api.github.com/repos/${repo}/issues${path}`, {
      method,
      cache: 'no-store',
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        Authorization: `Bearer ${creds.pat.trim()}`,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    }).catch(() => {
      throw offline();
    });
    if (res.ok) return res;
    throw [401, 403, 404].includes(res.status)
      ? new StorageError('unauthorized', "This token can't manage reviews. Give it Issues: Read and write on your reviews repo (docs/09).")
      : new StorageError('unknown', `GitHub returned an unexpected error (${res.status}).`);
  }

  return {
    open: repo !== '',

    async loadApproved() {
      try {
        const res = await doFetch('/api/reviews');
        if (!res.ok) throw offline();
        return ((await res.json()) as { reviews: Review[] }).reviews;
      } catch {
        throw offline();
      }
    },

    submit: (review) => postToInbox('/api/reviews', review, "Your review couldn't be sent. Please try again later.", doFetch),

    async loadAll(creds) {
      // Closed issues count only while they carry the label, because those reviews are still public.
      const lists = await Promise.all(
        ['?state=open&per_page=100', `?state=closed&labels=${APPROVED_LABEL}&per_page=100`].map(
          async (query) => (await (await github(creds, 'GET', query)).json()) as Parameters<typeof issueToReview>[0][],
        ),
      );
      const found = lists.flat().map(issueToReview).filter((r) => r !== null);
      return found.sort((a, b) => Number(a.approved) - Number(b.approved));
    },

    async moderate(creds, id, action) {
      if (action === 'approve') await github(creds, 'POST', `/${id}/labels`, { labels: [APPROVED_LABEL] });
      else if (action === 'hide') await github(creds, 'DELETE', `/${id}/labels/${APPROVED_LABEL}`);
      else await github(creds, 'PATCH', `/${id}`, { state: 'closed', state_reason: 'not_planned', labels: [] });
    },
  };
}

export const reviewsService = createReviewsService({ repo: import.meta.env.VITE_REVIEWS_REPO ?? '' });

const PHOTO_SIZE = 160;

/** Centre-crops a picked photo to a small square JPEG. Redrawing it also drops hidden data such as GPS location. */
export async function readPhoto(file: File): Promise<string> {
  try {
    const image = await createImageBitmap(file);
    const side = Math.min(image.width, image.height);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = PHOTO_SIZE;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff'; // JPEG has no transparency
    ctx.fillRect(0, 0, PHOTO_SIZE, PHOTO_SIZE);
    ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
    image.close();
    return canvas.toDataURL('image/jpeg', 0.82);
  } catch {
    throw new StorageError('unknown', "That photo couldn't be read. Use a JPG, PNG or WebP image.");
  }
}
