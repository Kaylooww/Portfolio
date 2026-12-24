import { useEffect, useState } from 'react';
import { Avatar } from '../features/cabin/ReviewsCar';
import type { Review, ReviewsService } from '../storage/reviewsService';
import type { Creds } from '../storage/storageService';

const btn =
  'min-h-9 rounded-md border px-3 text-xs font-medium focus-visible:outline-2 focus-visible:outline-cyan disabled:opacity-40';

/** Edit Mode → Reviews. Works on GitHub directly, so it is not part of the draft or Save & Publish. */
export function ReviewModeration({ creds, service }: { creds: Creds | null; service: ReviewsService }) {
  const [reviews, setReviews] = useState<Review[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fail = (e: unknown) => setError(e instanceof Error ? e.message : 'Something went wrong.');

  useEffect(() => {
    if (creds && service.open) service.loadAll(creds).then(setReviews, fail);
  }, [creds, service]);

  if (!service.open) return <p className="text-sm text-slate-300">Reviews aren't set up yet. Follow docs/09_REVIEWS_SETUP.md, then redeploy.</p>;
  if (!creds) return <p className="text-sm text-slate-300">Unlock with your GitHub token to approve reviews. Offline Preview can't see them.</p>;

  async function act(review: Review, action: 'approve' | 'hide' | 'reject') {
    if (action === 'reject' && !window.confirm(`Reject the review from ${review.name}? It leaves the site and its GitHub issue is closed; you can reopen it there.`)) return;
    setBusy(true);
    setError('');
    try {
      await service.moderate(creds!, review.id, action);
      setReviews(
        (list) =>
          list && (action === 'reject' ? list.filter((r) => r.id !== review.id) : list.map((r) => (r.id === review.id ? { ...r, approved: action === 'approve' } : r))),
      );
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-xs text-slate-300">Changes here apply at once, without Save &amp; Publish. Visitors see them within a few minutes.</p>
      {error && (
        <p role="alert" className="text-sm text-rose-300">
          {error}
        </p>
      )}
      {!reviews && !error && <p className="text-sm text-slate-300">Loading…</p>}
      {reviews?.length === 0 && <p className="text-sm text-slate-300">No reviews are waiting.</p>}
      {reviews?.map((r) => (
        <article key={r.id} aria-label={`Review from ${r.name}`} className="rounded-lg border border-slate-700 bg-glass/60 p-4">
          <div className="flex items-center gap-3">
            <Avatar name={r.name} photo={r.photo} />
            <div className="min-w-0 flex-1 text-sm break-words">
              <p className="font-medium text-white">{r.name}</p>
              <p className="text-xs text-slate-300">{`${r.role} · ${r.organization} · ${r.date}`}</p>
            </div>
            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${r.approved ? 'bg-emerald text-space' : 'bg-amber-300 text-space'}`}>
              {r.approved ? 'Live' : 'Pending'}
            </span>
          </div>
          <p className="mt-3 text-sm break-words whitespace-pre-line text-slate-100">{r.message}</p>
          <div className="mt-3 flex gap-2">
            <button type="button" disabled={busy} onClick={() => void act(r, r.approved ? 'hide' : 'approve')} className={`${btn} border-cyan ${r.approved ? 'text-cyan' : 'bg-cyan text-space'}`}>
              {r.approved ? 'Hide' : 'Approve'}
            </button>
            <button type="button" disabled={busy} onClick={() => void act(r, 'reject')} className={`${btn} border-rose-400/60 text-rose-200`}>
              Reject
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}
