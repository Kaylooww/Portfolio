import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { GlassCard } from '../../components/ui/GlassCard';
import { REVIEW_MAX } from '../../data/review.js';
import { formatMonth, pad2 } from '../../lib/format';
import { readPhoto, reviewsService, type Review, type ReviewsService } from '../../storage/reviewsService';

const primary =
  'min-h-11 rounded-pill bg-cyan px-6 font-mono text-xs font-bold tracking-[0.12em] text-space uppercase hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan disabled:opacity-50';
const secondary =
  'min-h-11 rounded-pill border border-cyan/40 px-5 font-mono text-xs tracking-[0.12em] text-cyan uppercase hover:bg-cyan/15 focus-visible:outline-2 focus-visible:outline-cyan';
const field =
  'w-full rounded-xl border border-slate-500 bg-space/70 px-4 py-3 text-base text-white placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-cyan';

/** Shareable link that opens the review form directly: kylecastro.vercel.app/#review */
export const REVIEW_HASH = '#review';

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Please try again.');

/** Car 07: approved peer reviews, and a form whose submissions stay hidden until the owner approves them (docs/09). */
export function ReviewsCar({ owner, service = reviewsService }: { owner: string; service?: ReviewsService }) {
  const [view, setView] = useState<'list' | 'form' | 'sent'>(() => (service.open && window.location.hash === REVIEW_HASH ? 'form' : 'list'));
  const [reviews, setReviews] = useState<Review[] | null>(null);
  const [error, setError] = useState('');
  const add = useRef<HTMLButtonElement>(null);
  const first = owner.split(' ')[0] ?? owner;

  useEffect(() => {
    if (!service.open) return setReviews([]);
    let gone = false;
    service.loadApproved().then(
      (r) => !gone && setReviews(r),
      () => !gone && setError("Reviews couldn't be loaded right now."),
    );
    return () => {
      gone = true;
    };
  }, [service]);

  const back = () => {
    setView('list');
    requestAnimationFrame(() => add.current?.focus());
  };

  return (
    <GlassCard
      number="07"
      label="Peer Reviews"
      meta={reviews?.length ? `Reviews · ${pad2(reviews.length)}` : 'End of line · Car 07'}
      title={view === 'form' ? `Worked with ${first}?` : 'What teammates say'}
      className="max-w-[880px]"
    >
      {view === 'form' ? (
        <ReviewForm first={first} service={service} onBack={back} onSent={() => setView('sent')} />
      ) : (
        <>
          {view === 'sent' && (
            <p role="status" className="mt-5 rounded-2xl border border-emerald/50 bg-emerald/10 p-4 text-emerald">
              Thank you! Your review was sent. It will appear here once {first} approves it.
            </p>
          )}
          {error ? (
            <p role="alert" className="mt-5 text-slate-200">
              {error}
            </p>
          ) : reviews === null ? (
            <p role="status" className="mt-5 text-slate-300">
              Loading reviews…
            </p>
          ) : reviews.length === 0 ? (
            <p className="mt-5 text-slate-200">
              {service.open
                ? `No approved reviews yet. Worked with ${first} on a project, hackathon or team? Leave a note, and it will appear here once ${first} approves it.`
                : 'No reviews yet. Reviews open soon.'}
            </p>
          ) : (
            <ul className="mt-6 grid gap-4 md:grid-cols-2">
              {reviews.map((r) => (
                <li key={r.id} className="flex flex-col rounded-2xl border border-white/8 bg-panel/40 p-5">
                  <blockquote className="leading-7 break-words whitespace-pre-line text-slate-100">{`“${r.message}”`}</blockquote>
                  <div className="mt-auto flex items-center gap-3 pt-5">
                    <Avatar name={r.name} photo={r.photo} />
                    <div className="min-w-0 text-sm break-words">
                      <h3 className="font-display text-base font-bold text-white">{r.name}</h3>
                      <p className="text-slate-300">{`${r.role} · ${r.organization}`}</p>
                      <p className="mt-0.5 text-mono-caption text-slate-300">{formatMonth(r.date.slice(0, 7))}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {service.open && view === 'list' && (
            <button ref={add} type="button" className={`${primary} mt-6`} onClick={() => setView('form')}>
              <span aria-hidden="true">+ </span>
              {reviews?.length === 0 ? 'Be the first to leave a review' : 'Add review'}
            </button>
          )}
        </>
      )}
    </GlassCard>
  );
}

export function Avatar({ name, photo }: { name: string; photo: string }) {
  if (photo) return <img src={photo} alt="" width={48} height={48} className="size-12 shrink-0 rounded-full border border-cyan/30 object-cover" />;
  const words = name.trim().split(/\s+/);
  const initials = `${words[0]?.[0] ?? ''}${words.length > 1 ? (words.at(-1)?.[0] ?? '') : ''}`.toUpperCase();
  return (
    <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full border border-cyan/40 bg-cyan/10 font-display font-bold text-cyan">
      {initials || '?'}
    </span>
  );
}

function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-mono-caption text-slate-200">
        {label} <span aria-hidden="true">*</span>
      </label>
      {children(id)}
      {hint}
    </div>
  );
}

function ReviewForm({ first, service, onBack, onSent }: { first: string; service: ReviewsService; onBack: () => void; onSent: () => void }) {
  const [form, setForm] = useState({ name: '', role: '', organization: '', message: '', photo: '', website: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function pickPhoto(picked: File | undefined) {
    if (!picked) return;
    setError('');
    try {
      const photo = await readPhoto(picked);
      setForm((f) => ({ ...f, photo }));
    } catch (e) {
      setError(errorText(e));
    }
  }

  return (
    <form
      className="mt-5 space-y-5"
      // Arrow keys and Esc move the train; inside the form they would throw away what was typed.
      onKeyDown={(e) => e.stopPropagation()}
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError('');
        try {
          await service.submit(form);
          onSent();
        } catch (err) {
          setError(errorText(err));
          setBusy(false);
        }
      }}
    >
      <p className="text-slate-200">
        Share what it was like to work together. {first} reads every review first; if approved, your name, role, photo and review are shown publicly.
      </p>

      <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-white/10 bg-panel/40 p-4">
        <Avatar name={form.name} photo={form.photo} />
        <div>
          <button type="button" className={secondary} onClick={() => file.current?.click()}>
            {form.photo ? 'Change photo' : 'Upload profile photo'}
          </button>
          {form.photo && (
            <button type="button" className={`${secondary} ml-2`} onClick={() => setForm((f) => ({ ...f, photo: '' }))}>
              Remove
            </button>
          )}
          <p className="mt-2 text-sm text-slate-300">Optional. JPG, PNG or WebP, cropped to a square.</p>
        </div>
        <input
          ref={file}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-label="Profile photo"
          hidden
          onChange={(e) => {
            void pickPhoto(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </div>

      <Field label="Your name">
        {(id) => <input id={id} className={field} required maxLength={60} autoComplete="name" autoFocus placeholder="e.g. Alex Santos" value={form.name} onChange={set('name')} />}
      </Field>
      <div className="grid gap-5 md:grid-cols-2">
        <Field label="Position / role">
          {(id) => <input id={id} className={field} required maxLength={80} placeholder="e.g. Lead Developer, Teammate" value={form.role} onChange={set('role')} />}
        </Field>
        <Field label="Organization / affiliation">
          {(id) => <input id={id} className={field} required maxLength={80} autoComplete="organization" placeholder="e.g. CIT-University" value={form.organization} onChange={set('organization')} />}
        </Field>
      </div>
      <Field
        label="Review / experience"
        hint={
          <p className="mt-1 text-right font-mono text-xs text-slate-300">
            {form.message.length} / {REVIEW_MAX}
          </p>
        }
      >
        {(id) => (
          <textarea id={id} rows={5} className={field} required maxLength={REVIEW_MAX} placeholder={`What was it like working with ${first}?`} value={form.message} onChange={set('message')} />
        )}
      </Field>
      {/* Bot trap: people never see or reach this field. */}
      <div aria-hidden="true" className="absolute -left-[9999px]">
        <label>
          Website <input tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')} />
        </label>
      </div>

      {error && (
        <p role="alert" className="text-rose-300">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button type="submit" className={primary} disabled={busy}>
          {busy ? 'Sending…' : 'Submit review for approval'}
        </button>
        <button type="button" className={secondary} onClick={onBack}>
          <span aria-hidden="true">← </span>View reviews
        </button>
      </div>
    </form>
  );
}
