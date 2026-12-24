import { useId, useState, type ReactNode } from 'react';
import { isSafeUrl, type PortfolioData } from '../data/schema';
import { duplicate, move, newId, remove, replace } from './listOps';

type Data = PortfolioData;
type Set<T> = (next: T) => void;

const input =
  'w-full rounded-md border border-slate-600 bg-space px-3 py-2 text-sm text-white placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-cyan';
const smallBtn =
  'min-h-8 rounded-md border border-slate-600 px-2.5 text-xs text-slate-200 hover:border-cyan hover:text-white focus-visible:outline-2 focus-visible:outline-cyan disabled:opacity-40';

function Field({ label, error, children }: { label: string; error?: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block font-mono text-[11px] tracking-[0.12em] text-slate-300 uppercase">
        {label}
      </label>
      {children(id)}
      {error && (
        <p role="alert" className="text-xs text-rose-300">
          {error}
        </p>
      )}
    </div>
  );
}

function Text({ label, value, onChange, url = false }: { label: string; value: string; onChange: Set<string>; url?: boolean }) {
  const error = url && !isSafeUrl(value.trim()) ? 'Must start with https://, http://, mailto: or /' : undefined;
  return (
    <Field label={label} error={error}>
      {(id) => (
        <input
          id={id}
          className={input}
          value={value}
          type={url ? 'url' : 'text'}
          aria-invalid={!!error}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </Field>
  );
}

function Area({ label, value, onChange }: { label: string; value: string; onChange: Set<string> }) {
  return (
    <Field label={label}>
      {(id) => <textarea id={id} rows={3} className={input} value={value} onChange={(e) => onChange(e.target.value)} />}
    </Field>
  );
}

function Check({ label, value, onChange }: { label: string; value: boolean; onChange: Set<boolean> }) {
  return (
    <label className="flex items-center gap-2 text-sm text-slate-200">
      <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-cyan" />
      {label}
    </label>
  );
}

/** Pills with × remove and a "+ Add" input (skills, coursework, tags, highlights). */
function Tags({ label, items, onChange, addLabel }: { label: string; items: string[]; onChange: Set<string[]>; addLabel: string }) {
  const [next, setNext] = useState('');
  const add = () => {
    const value = next.trim();
    if (value) onChange([...items, value]);
    setNext('');
  };
  return (
    <Field label={label}>
      {(id) => (
        <div className="space-y-2">
          <ul className="flex flex-wrap gap-1.5">
            {items.map((item, i) => (
              <li key={`${i}-${item}`} className="flex items-center gap-1 rounded-full border border-cyan/30 bg-steel py-0.5 pr-1 pl-2.5 text-xs text-slate-100">
                {item}
                <button
                  type="button"
                  aria-label={`Remove ${item}`}
                  onClick={() => onChange(remove(items, i))}
                  className="grid size-6 place-items-center rounded-full text-slate-400 hover:bg-rose-500/20 hover:text-rose-200"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            <input
              id={id}
              className={input}
              value={next}
              placeholder={addLabel}
              onChange={(e) => setNext(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  add();
                }
              }}
            />
            <button type="button" className={smallBtn} onClick={add}>
              + Add
            </button>
          </div>
        </div>
      )}
    </Field>
  );
}

/** Ordered list of cards with Add / Duplicate / Move / Delete-with-confirm. */
function List<T extends { id: string }>({
  items,
  onChange,
  prefix,
  noun,
  blank,
  title,
  children,
}: {
  items: T[];
  onChange: Set<T[]>;
  prefix: string;
  noun: string;
  blank: () => Omit<T, 'id'>;
  title: (item: T) => string;
  children: (item: T, set: Set<T>) => ReactNode;
}) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="space-y-3">
      {items.map((item, i) => {
        const name = title(item) || `Untitled ${noun}`;
        const expanded = open === item.id;
        return (
          <article key={item.id} className="rounded-lg border border-slate-700 bg-glass/60">
            <div className="flex flex-wrap items-center gap-1.5 p-2">
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => setOpen(expanded ? null : item.id)}
                className="min-h-8 flex-1 truncate rounded-md px-2 text-left text-sm font-medium text-white hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-cyan"
              >
                {expanded ? '▾' : '▸'} {name}
              </button>
              <button type="button" className={smallBtn} aria-label={`Move ${name} up`} disabled={i === 0} onClick={() => onChange(move(items, i, -1))}>
                ↑
              </button>
              <button type="button" className={smallBtn} aria-label={`Move ${name} down`} disabled={i === items.length - 1} onClick={() => onChange(move(items, i, 1))}>
                ↓
              </button>
              <button type="button" className={smallBtn} aria-label={`Duplicate ${name}`} onClick={() => onChange(duplicate(items, i, prefix))}>
                Duplicate
              </button>
              <button
                type="button"
                className={`${smallBtn} hover:border-rose-400 hover:text-rose-200`}
                aria-label={`Delete ${name}`}
                onClick={() => window.confirm(`Delete "${name}"? This only changes your draft.`) && onChange(remove(items, i))}
              >
                Delete
              </button>
            </div>
            {expanded && <div className="space-y-3 border-t border-slate-700 p-3">{children(item, (next) => onChange(replace(items, i, next)))}</div>}
          </article>
        );
      })}
      <button
        type="button"
        onClick={() => {
          const id = newId(prefix, items);
          onChange([...items, { ...blank(), id } as T]);
          setOpen(id);
        }}
        className="w-full rounded-lg border border-dashed border-cyan/40 py-2.5 text-sm text-cyan hover:bg-cyan/5 focus-visible:outline-2 focus-visible:outline-cyan"
      >
        + Add New {noun}
      </button>
    </div>
  );
}

const KINDS = ['award', 'hackathon', 'competition', 'certification', 'coursework'] as const;

export const SECTIONS = ['Profile', 'Education', 'Skills', 'Projects', 'Certifications', 'Experience'] as const;
export type Section = (typeof SECTIONS)[number];

export function SectionEditor({ section, data, onChange }: { section: Section; data: Data; onChange: Set<Data> }) {
  const set = <K extends keyof Data>(key: K) => (value: Data[K]) => onChange({ ...data, [key]: value });

  switch (section) {
    case 'Profile': {
      const p = data.profile;
      const setP = <K extends keyof Data['profile']>(key: K) => (value: Data['profile'][K]) => set('profile')({ ...p, [key]: value });
      return (
        <div className="space-y-3">
          <Text label="Name" value={p.name} onChange={setP('name')} />
          <Text label="Handle" value={p.handle} onChange={setP('handle')} />
          <Text label="Role" value={p.role} onChange={setP('role')} />
          <Text label="Tagline (hero headline)" value={p.tagline} onChange={setP('tagline')} />
          <Area label="Bio (front page)" value={p.bio} onChange={setP('bio')} />
          <Area label="About me (Car 01)" value={p.about} onChange={setP('about')} />
          <Text label="Location" value={p.location} onChange={setP('location')} />
          <Check label="Available for work" value={p.availableForWork} onChange={setP('availableForWork')} />
          <Text label="Photo URL" url value={p.avatarUrl} onChange={setP('avatarUrl')} />
          {p.avatarUrl.trim() && !p.avatarUrl.trim().startsWith('mailto:') && isSafeUrl(p.avatarUrl.trim()) && (
            <img src={p.avatarUrl.trim()} alt="Preview of your photo" className="size-24 rounded-full border border-slate-700 object-cover object-top" />
          )}
          <Text label="Résumé URL" url value={p.resumeUrl} onChange={setP('resumeUrl')} />
          <h3 className="pt-2 font-mono text-xs tracking-[0.12em] text-cyan uppercase">Socials</h3>
          <List items={p.socials} onChange={setP('socials')} prefix="soc" noun="Link" blank={() => ({ platform: '', url: '' })} title={(s) => s.platform}>
            {(s, setS) => (
              <>
                <Text label="Platform" value={s.platform} onChange={(platform) => setS({ ...s, platform })} />
                <Text label="URL" url value={s.url} onChange={(url) => setS({ ...s, url })} />
              </>
            )}
          </List>
        </div>
      );
    }
    case 'Education':
      return (
        <List items={data.education} onChange={set('education')} prefix="edu" noun="Education" blank={() => ({ period: '', degree: '', institution: '', detail: '', coursework: [] })} title={(e) => e.degree}>
          {(e, setE) => (
            <>
              <Text label="Years" value={e.period} onChange={(period) => setE({ ...e, period })} />
              <Text label="Degree" value={e.degree} onChange={(degree) => setE({ ...e, degree })} />
              <Text label="Institution" value={e.institution} onChange={(institution) => setE({ ...e, institution })} />
              <Text label="Detail" value={e.detail} onChange={(detail) => setE({ ...e, detail })} />
              <Tags label="Coursework" addLabel="Add course" items={e.coursework} onChange={(coursework) => setE({ ...e, coursework })} />
            </>
          )}
        </List>
      );
    case 'Skills':
      return (
        <List items={data.skills} onChange={set('skills')} prefix="cat" noun="Category" blank={() => ({ category: '', items: [] })} title={(c) => c.category}>
          {(c, setC) => (
            <>
              <Text label="Category" value={c.category} onChange={(category) => setC({ ...c, category })} />
              <Tags label="Skills" addLabel="+ Add Skill" items={c.items} onChange={(items) => setC({ ...c, items })} />
            </>
          )}
        </List>
      );
    case 'Projects':
      return (
        <List
          items={data.projects}
          onChange={set('projects')}
          prefix="proj"
          noun="Project"
          blank={() => ({ title: '', category: '', year: '', description: '', imageUrl: '', tags: [], liveUrl: '', repoUrl: '', featured: false, role: '', details: '', highlights: [], links: [] })}
          title={(p) => p.title}
        >
          {(p, setP) => (
            <>
              <Text label="Title" value={p.title} onChange={(title) => setP({ ...p, title })} />
              <Text label="Corner label" value={p.category} onChange={(category) => setP({ ...p, category })} />
              <Text label="Year (groups the projects)" value={p.year} onChange={(year) => setP({ ...p, year })} />
              <Area label="Description" value={p.description} onChange={(description) => setP({ ...p, description })} />
              <Area label="My role" value={p.role} onChange={(role) => setP({ ...p, role })} />
              <Text label="Image URL" url value={p.imageUrl} onChange={(imageUrl) => setP({ ...p, imageUrl })} />
              {p.imageUrl.trim() && !p.imageUrl.trim().startsWith('mailto:') && isSafeUrl(p.imageUrl.trim()) && (
                <img src={p.imageUrl.trim()} alt={`Preview of ${p.title || 'project'} image`} className="max-h-40 rounded-md border border-slate-700 object-cover" />
              )}
              <Tags label="Tech tags" addLabel="Add tag" items={p.tags} onChange={(tags) => setP({ ...p, tags })} />
              <Text label="Live URL" url value={p.liveUrl} onChange={(liveUrl) => setP({ ...p, liveUrl })} />
              <Text label="Repo URL" url value={p.repoUrl} onChange={(repoUrl) => setP({ ...p, repoUrl })} />
              <Check label="Featured" value={p.featured} onChange={(featured) => setP({ ...p, featured })} />
              <Area label="Details (shown when expanded)" value={p.details} onChange={(details) => setP({ ...p, details })} />
              <Tags label="Highlights" addLabel="Add highlight" items={p.highlights} onChange={(highlights) => setP({ ...p, highlights })} />
              <h3 className="pt-2 font-mono text-xs tracking-[0.12em] text-cyan uppercase">Other links</h3>
              <List items={p.links} onChange={(links) => setP({ ...p, links })} prefix="lnk" noun="Link" blank={() => ({ label: '', url: '' })} title={(l) => l.label}>
                {(l, setL) => (
                  <>
                    <Text label="Label (e.g. Demo video)" value={l.label} onChange={(label) => setL({ ...l, label })} />
                    <Text label="URL" url value={l.url} onChange={(url) => setL({ ...l, url })} />
                  </>
                )}
              </List>
            </>
          )}
        </List>
      );
    case 'Certifications':
      return (
        <List
          items={data.certifications}
          onChange={set('certifications')}
          prefix="cert"
          noun="Certification"
          blank={() => ({ title: '', issuer: '', date: '', startDate: '', kind: 'certification' as const, group: '', tags: [], url: '', highlights: [], imageUrl: '', pdfUrl: '' })}
          title={(c) => c.title}
        >
          {(c, setC) => (
            <>
              <Text label="Title" value={c.title} onChange={(title) => setC({ ...c, title })} />
              <Text label="Issuer" value={c.issuer} onChange={(issuer) => setC({ ...c, issuer })} />
              <Text label="Group (heading in Car 05)" value={c.group} onChange={(group) => setC({ ...c, group })} />
              <Text label="Date (YYYY-MM, blank if undated)" value={c.date} onChange={(date) => setC({ ...c, date })} />
              <Text label="Start date (YYYY-MM, only for a date range)" value={c.startDate} onChange={(startDate) => setC({ ...c, startDate })} />
              <Field label="Kind">
                {(id) => (
                  <select id={id} className={input} value={c.kind} onChange={(e) => setC({ ...c, kind: e.target.value as (typeof KINDS)[number] })}>
                    {KINDS.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <Tags label="Tags" addLabel="Add tag" items={c.tags} onChange={(tags) => setC({ ...c, tags })} />
              <Text label="Link" url value={c.url} onChange={(url) => setC({ ...c, url })} />
              <Tags label="Highlights (the first is the card description)" addLabel="Add a highlight bullet" items={c.highlights} onChange={(highlights) => setC({ ...c, highlights })} />
              <Text label="Preview image URL" url value={c.imageUrl} onChange={(imageUrl) => setC({ ...c, imageUrl })} />
              <Text label="PDF URL" url value={c.pdfUrl} onChange={(pdfUrl) => setC({ ...c, pdfUrl })} />
            </>
          )}
        </List>
      );
    case 'Experience':
      return (
        <List items={data.experience} onChange={set('experience')} prefix="exp" noun="Experience" blank={() => ({ role: '', company: '', period: '', highlights: [] })} title={(x) => x.role}>
          {(x, setX) => (
            <>
              <Text label="Role" value={x.role} onChange={(role) => setX({ ...x, role })} />
              <Text label="Company" value={x.company} onChange={(company) => setX({ ...x, company })} />
              <Text label="Period" value={x.period} onChange={(period) => setX({ ...x, period })} />
              <Tags label="Highlights" addLabel="Add a highlight bullet" items={x.highlights} onChange={(highlights) => setX({ ...x, highlights })} />
            </>
          )}
        </List>
      );
  }
}
