import { useId, useState, type ReactNode } from 'react';
import { MESSAGE_MAX } from '../../data/message.js';
import { sendMessage, type NewMessage } from '../../storage/messagesService';

const line =
  'mt-2 block w-full border-b border-slate-500 bg-transparent py-2.5 text-base text-white placeholder:text-slate-400 focus:border-sky-200 focus:shadow-[0_1px_0_0_var(--color-sky-200)] focus:outline-hidden';
const EMPTY: NewMessage = { name: '', email: '', message: '', website: '' };

/** "Page the conductor": an optionally anonymous message to the owner's private inbox (docs/09). */
export function ContactForm({ send = sendMessage }: { send?: (message: NewMessage) => Promise<void> }) {
  const id = useId();
  const [form, setForm] = useState(EMPTY);
  const [state, setState] = useState<'idle' | 'busy' | 'sent'>('idle');
  const [error, setError] = useState('');
  const set = (key: keyof NewMessage) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <form
      className="mt-8 rounded-2xl border border-slate-700 bg-panel/70 p-5 md:p-9"
      // Arrow keys and Esc move the train; inside the form they would throw away what was typed.
      onKeyDown={(e) => e.stopPropagation()}
      onSubmit={async (e) => {
        e.preventDefault();
        setState('busy');
        setError('');
        try {
          await send(form);
          setForm(EMPTY);
          setState('sent');
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
          setState('idle');
        }
      }}
    >
      <Label htmlFor={`${id}-name`} optional>
        Name
      </Label>
      <input id={`${id}-name`} className={line} maxLength={60} autoComplete="name" placeholder="Anonymous" value={form.name} onChange={set('name')} />

      <div className="mt-6">
        <Label htmlFor={`${id}-email`} optional>
          Email
        </Label>
        <input id={`${id}-email`} type="email" className={line} maxLength={254} autoComplete="email" placeholder="you@example.com" aria-describedby={`${id}-hint`} value={form.email} onChange={set('email')} />
        <p id={`${id}-hint`} className="mt-3 font-mono text-xs leading-5 text-slate-300">
          Leave blank to stay anonymous. I just won’t be able to reply.
        </p>
      </div>

      <div className="mt-7">
        <div className="flex items-baseline justify-between gap-3">
          <Label htmlFor={`${id}-message`}>Message</Label>
          <p className="font-mono text-xs text-slate-300">
            {form.message.length} / {MESSAGE_MAX}
          </p>
        </div>
        <textarea id={`${id}-message`} rows={5} className={`${line} resize-y`} required maxLength={MESSAGE_MAX} placeholder="What’s on your mind?" value={form.message} onChange={set('message')} />
      </div>

      {/* Bot trap: people never see or reach this field. */}
      <div aria-hidden="true" className="absolute -left-[9999px]">
        <label>
          Website <input tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')} />
        </label>
      </div>

      {error && (
        <p role="alert" className="mt-5 text-rose-300">
          {error}
        </p>
      )}
      {state === 'sent' && (
        <p role="status" className="mt-5 text-emerald">
          Message sent. Thank you!
        </p>
      )}
      <button
        type="submit"
        disabled={state === 'busy'}
        className="mt-6 min-h-11 rounded-pill border border-sky-200 bg-sky-200/10 px-6 font-mono text-xs font-medium tracking-[0.16em] text-sky-200 uppercase hover:bg-sky-200/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-200 disabled:opacity-50"
      >
        {state === 'busy' ? 'Sending…' : 'Send intercom'}
      </button>
    </form>
  );
}

function Label({ htmlFor, optional, children }: { htmlFor: string; optional?: boolean; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="font-mono text-xs font-bold tracking-[0.12em] text-slate-100">
      <span className="uppercase">{children}</span>
      {optional && <span className="font-normal text-slate-300"> (optional)</span>}
    </label>
  );
}
