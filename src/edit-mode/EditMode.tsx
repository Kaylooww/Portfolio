import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { PortfolioSchema, firstIssue, type PortfolioData } from '../data/schema';
import { StorageError, downloadBlob, storageService, type Creds, type StorageService } from '../storage/storageService';
import { reviewsService, type ReviewsService } from '../storage/reviewsService';
import { SECTIONS, SectionEditor, type Section } from './Editors';
import { ReviewModeration } from './ReviewModeration';

// Lazy chunk: nothing here is downloaded or rendered until an Edit Mode trigger fires (docs/04).

type Props = {
  /** Last content the public site loaded; the starting point for Offline Preview. */
  live: PortfolioData;
  /** Valid draft to preview behind the editor, or null to show live content again. */
  onPreview: (data: PortfolioData | null) => void;
  onClose: () => void;
  service?: StorageService;
  reviews?: ReviewsService;
};

type Toast = { kind: 'ok' | 'error'; text: string };
const AUTOSAVE_MS = 500;
const TOAST_MS = 5000;
const message = (e: unknown) => (e instanceof StorageError ? e.message : 'Something went wrong — your draft is still saved locally.');

const btn =
  'min-h-10 rounded-lg border px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan disabled:cursor-not-allowed disabled:opacity-40';
const primary = `${btn} border-cyan bg-cyan text-space hover:bg-white`;
const ghost = `${btn} border-slate-600 text-slate-100 hover:border-cyan`;
const field =
  'w-full rounded-md border border-slate-600 bg-space px-3 py-2 text-sm text-white focus-visible:outline-2 focus-visible:outline-cyan';

export default function EditMode({ live, onPreview, onClose, service = storageService, reviews = reviewsService }: Props) {
  const [stage, setStage] = useState<'auth' | 'edit'>('auth');
  const [creds, setCreds] = useState<Creds | null>(null); // null = Offline Preview Mode
  const [base, setBase] = useState(live); // last fetched live JSON (Discard reverts to it)
  const [draft, setDraft] = useState(live);
  const [section, setSection] = useState<Section | 'Reviews'>('Profile');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const [exiting, setExiting] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(base), [draft, base]);
  const check = useMemo(() => PortfolioSchema.safeParse(draft), [draft]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(t);
  }, [toast]);

  // Preview only drafts that pass the schema, so an unsafe URL never reaches an href (docs/04).
  useEffect(() => {
    if (stage === 'edit' && check.success) onPreview(check.data);
  }, [stage, check, onPreview]);
  useEffect(() => () => onPreview(null), [onPreview]);

  // Autosave the draft (debounced); a draft equal to live is cleared instead.
  useEffect(() => {
    if (stage !== 'edit') return;
    const t = setTimeout(() => {
      try {
        if (dirty) service.saveDraft(draft);
        else service.clearDraft();
      } catch (e) {
        setToast({ kind: 'error', text: message(e) });
      }
    }, AUTOSAVE_MS);
    return () => clearTimeout(t);
  }, [stage, draft, dirty, service]);

  function start(next: Creds | null, fetched: PortfolioData) {
    setCreds(next);
    setBase(fetched);
    setDraft(service.loadDraft() ?? fetched);
    setStage('edit');
  }

  async function unlock(next: Creds) {
    await service.verifyCredentials(next);
    service.saveCredentials(next);
    try {
      start(next, (await service.loadForOwner(next)).data);
    } catch (e) {
      // e.g. a brand-new Gist with no portfolio.json yet: edit from the public copy, publish creates the file.
      start(next, live);
      setToast({ kind: 'error', text: message(e) });
    }
  }

  async function publish() {
    if (!creds || !check.success) return;
    setBusy(true);
    try {
      const { data } = await service.publish(draft, creds);
      setBase(data);
      setDraft(data);
      service.clearDraft();
      setToast({ kind: 'ok', text: 'Published — the live site picks it up within a few minutes.' });
    } catch (e) {
      setToast({ kind: 'error', text: message(e) });
    } finally {
      setBusy(false);
    }
  }

  async function importFile(file: File | undefined) {
    if (!file) return;
    try {
      setDraft(await service.importJson(file));
      setToast({ kind: 'ok', text: 'Imported — review it, then Save & Publish.' });
    } catch (e) {
      setToast({ kind: 'error', text: message(e) });
    }
  }

  function exit(clear: boolean) {
    if (clear) service.clearCredentials();
    onPreview(null);
    onClose();
  }

  const toastEl = toast && (
    <div
      role={toast.kind === 'error' ? 'alert' : 'status'}
      className={`fixed bottom-6 left-1/2 z-[60] max-w-md -translate-x-1/2 rounded-lg border px-4 py-3 text-sm shadow-glass ${
        toast.kind === 'error' ? 'border-rose-400/60 bg-rose-950 text-rose-100' : 'border-emerald/60 bg-panel text-emerald'
      }`}
    >
      {toast.text}
    </div>
  );

  if (stage === 'auth') {
    return (
      <div data-edit-ui>
        <AuthModal service={service} onUnlock={unlock} onOffline={() => start(null, live)} onCancel={onClose} />
        {toastEl}
      </div>
    );
  }

  return (
    <div data-edit-ui>
      <header
        role="toolbar"
        aria-label="Edit Mode"
        className="fixed inset-x-0 top-0 z-50 flex flex-wrap items-center gap-2 border-b border-cyan/30 bg-panel/95 px-4 py-2 text-white backdrop-blur"
      >
        <span className="font-mono text-xs tracking-[0.14em] text-cyan">EDIT MODE ACTIVE</span>
        {!creds && <span className="rounded-full border border-slate-500 px-2 py-0.5 text-xs text-slate-300">Offline preview</span>}
        {dirty && <span className="rounded-full bg-amber-300 px-2 py-0.5 text-xs font-semibold text-space">Unsaved Draft</span>}
        {!check.success && (
          <span role="alert" className="max-w-xs truncate text-xs text-rose-300" title={firstIssue(check.error)}>
            Fix before publishing: {firstIssue(check.error)}
          </span>
        )}
        <div className="ml-auto flex flex-wrap gap-2">
          <button
            type="button"
            className={primary}
            disabled={!creds || busy || !check.success}
            title={creds ? undefined : 'Unlock with a token to publish'}
            onClick={() => void publish()}
          >
            {busy ? 'Publishing…' : 'Save & Publish'}
          </button>
          <button
            type="button"
            className={ghost}
            disabled={!dirty}
            onClick={() => {
              if (!window.confirm('Discard your draft and go back to the live version?')) return;
              setDraft(base);
              service.clearDraft();
            }}
          >
            Discard Draft
          </button>
          <button type="button" className={ghost} onClick={() => downloadBlob(service.exportJson(draft), 'portfolio.json')}>
            Export JSON
          </button>
          <button type="button" className={ghost} onClick={() => fileInput.current?.click()}>
            Import JSON
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              void importFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <button type="button" className={ghost} aria-expanded={exiting} onClick={() => setExiting((v) => !v)}>
            Exit &amp; Lock
          </button>
        </div>
        {exiting && (
          <div className="flex w-full flex-wrap items-center justify-end gap-2 pt-1 text-sm">
            <span className="text-slate-300">Your draft stays in this browser.</span>
            <button type="button" className={ghost} onClick={() => exit(false)}>
              Exit, keep credentials
            </button>
            <button type="button" className={`${ghost} border-rose-400/60 text-rose-200`} onClick={() => exit(true)}>
              Exit &amp; clear credentials
            </button>
          </div>
        )}
      </header>

      <aside
        aria-label="Content editor"
        className="fixed top-14 right-0 bottom-0 z-50 flex w-full max-w-md flex-col border-l border-cyan/20 bg-panel/95 text-white backdrop-blur"
      >
        <nav aria-label="Editor sections" className="flex flex-wrap gap-1 border-b border-slate-700 p-2">
          {([...SECTIONS, 'Reviews'] as const).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={s === section}
              onClick={() => setSection(s)}
              className={`min-h-9 rounded-md px-2.5 text-xs ${s === section ? 'bg-cyan text-space' : 'text-slate-200 hover:bg-white/5'}`}
            >
              {s}
            </button>
          ))}
        </nav>
        <div className="flex-1 overflow-y-auto overscroll-contain p-4">
          {section === 'Reviews' ? (
            <ReviewModeration creds={creds} service={reviews} />
          ) : (
            <SectionEditor section={section} data={draft} onChange={setDraft} />
          )}
        </div>
      </aside>
      {toastEl}
    </div>
  );
}

function AuthModal({
  service,
  onUnlock,
  onOffline,
  onCancel,
}: {
  service: StorageService;
  onUnlock: (creds: Creds) => Promise<void>;
  onOffline: () => void;
  onCancel: () => void;
}) {
  const saved = service.loadCredentials();
  const [gistId, setGistId] = useState(saved?.gistId ?? import.meta.env.VITE_GIST_ID ?? '');
  const [pat, setPat] = useState(saved?.pat ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ids = { title: useId(), gist: useId(), pat: useId(), error: useId() };

  // Give focus back to whatever had it (e.g. the footer year) when the dialog closes.
  useEffect(() => {
    const before = document.activeElement;
    return () => {
      if (before instanceof HTMLElement) before.focus();
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-space/80 p-4 backdrop-blur-sm">
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby={ids.title}
        className="w-full max-w-md space-y-4 rounded-card border border-cyan/30 bg-panel p-6 text-white shadow-glass"
        onKeyDown={(e) => {
          // Focus trap: Tab / Shift+Tab cycle inside the dialog (aria-modal).
          if (e.key !== 'Tab') return;
          const items = [...e.currentTarget.querySelectorAll<HTMLElement>('input, button:not([disabled])')];
          const first = items[0];
          const last = items[items.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last?.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first?.focus();
          }
        }}
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError('');
          try {
            await onUnlock({ gistId, pat });
          } catch (err) {
            setError(message(err));
          } finally {
            setPat(''); // the token field is cleared after every verify attempt
            setBusy(false);
          }
        }}
      >
        <h2 id={ids.title} className="font-display text-xl font-bold">
          Owner Edit Mode
        </h2>
        <p className="text-sm text-slate-300">
          GitHub decides who can publish: only a token that can write this Gist works. It is kept only in this browser.
        </p>
        <div className="space-y-1">
          <label htmlFor={ids.gist} className="block text-sm text-slate-200">
            Gist ID
          </label>
          <input id={ids.gist} className={field} value={gistId} onChange={(e) => setGistId(e.target.value)} autoComplete="off" />
        </div>
        <div className="space-y-1">
          <label htmlFor={ids.pat} className="block text-sm text-slate-200">
            GitHub token
          </label>
          <input
            id={ids.pat}
            className={field}
            type="password"
            autoComplete="off"
            value={pat}
            onChange={(e) => setPat(e.target.value)}
            aria-describedby={error ? ids.error : undefined}
            autoFocus
          />
        </div>
        {error && (
          <p id={ids.error} role="alert" className="text-sm text-rose-300">
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-2 pt-1">
          <button type="submit" className={primary} disabled={busy}>
            {busy ? 'Verifying…' : 'Verify & Unlock'}
          </button>
          <button type="button" className={ghost} onClick={onOffline}>
            Offline Preview Mode
          </button>
          <button type="button" className={`${ghost} ml-auto border-transparent`} onClick={onCancel}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
