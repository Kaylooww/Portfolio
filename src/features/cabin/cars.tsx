import { useEffect, useRef, useState } from 'react';
import { ExternalLink } from '../../components/ui/ExternalLink';
import { GlassCard } from '../../components/ui/GlassCard';
import { ArrowUpRight, ChevronRight, CopyIcon } from '../../components/ui/icons';
import { SkillIcons } from '../../components/ui/SkillIcons';
import { TagList } from '../../components/ui/Tag';
import type { PortfolioData } from '../../data/schema';
import { formatMonth, pad2 } from '../../lib/format';
import { ReviewsCar } from './ReviewsCar';

/** The six cars, in train order (docs/02 §Section → car mapping). */
export const CARS = [
  { label: 'Education', ambient: 'cyan' },
  { label: 'Skills', ambient: 'violet' },
  { label: 'Projects', ambient: 'cyan' },
  { label: 'Certifications & Awards', ambient: 'cyan' },
  { label: 'Contact Me', ambient: 'cyan' },
  { label: 'Peer Reviews', ambient: 'cyan' },
] as const;

export function CarContent({ car, data }: { car: number; data: PortfolioData }) {
  switch (car) {
    case 0:
      return <EducationCar education={data.education} />;
    case 1:
      return <SkillsCar skills={data.skills} />;
    case 2:
      return <ProjectsCar projects={data.projects} />;
    case 3:
      return <CertificationsCar certifications={data.certifications} />;
    case 4:
      return <ContactCar profile={data.profile} />;
    default:
      return <ReviewsCar owner={data.profile.name} />;
  }
}

function EducationCar({ education }: { education: PortfolioData['education'] }) {
  const courses = education.reduce((n, e) => n + e.coursework.length, 0);
  return (
    <GlassCard number="01" label="Education" meta={`Coursework · ${pad2(courses)}`} className="max-w-[760px]">
      {education.map((e) => (
        <div key={e.id} className="mt-5">
          <h3 className="font-display text-[30px] leading-9 font-bold tracking-[-0.01em] text-white">{e.degree}</h3>
          <p className="mt-5 text-lg text-slate-300">{[e.institution, e.detail].filter(Boolean).join('  •  ')}</p>
          {e.coursework.length > 0 && (
            <>
              <div className="my-6 h-px bg-white/10" />
              <p className="text-mono-caption text-slate-300">Coursework</p>
              <TagList items={e.coursework} className="mt-4" />
            </>
          )}
        </div>
      ))}
    </GlassCard>
  );
}

function SkillsCar({ skills }: { skills: PortfolioData['skills'] }) {
  const total = skills.reduce((n, s) => n + s.items.length, 0);
  return (
    <GlassCard
      number="02"
      label="Skills"
      meta={`Tech stack · ${total} tools`}
      title="Tools I build with"
      accent="violet"
      className="max-w-[880px]"
    >
      <div className="mt-6 divide-y divide-white/8 border-t border-white/8">
        {skills.map((s) => (
          <div key={s.id} className="grid gap-3 py-5 md:grid-cols-[192px_1fr] md:items-center md:gap-x-0">
            <div>
              <h3 className="text-mono-label text-violet">{s.category}</h3>
              <p className="mt-1 text-mono-caption text-slate-300 normal-case">{pad2(s.items.length)} items</p>
            </div>
            <SkillIcons items={s.items} />
          </div>
        ))}
      </div>
    </GlassCard>
  );
}

function ProjectsCar({ projects }: { projects: PortfolioData['projects'] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const lastOpened = useRef<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const index = projects.findIndex((p) => p.id === openId);

  // Back on the grid: return focus to the card that was opened.
  useEffect(() => {
    if (openId === null && lastOpened.current) {
      listRef.current?.querySelector<HTMLButtonElement>(`[data-project="${lastOpened.current}"]`)?.focus();
    }
  }, [openId]);

  const open = (id: string) => {
    lastOpened.current = id;
    setOpenId(id);
  };

  return (
    <GlassCard number="03" label="Projects" meta={`Featured · ${pad2(projects.length)} builds`} className="max-w-[1120px]">
      {index >= 0 ? (
        <ProjectDetail project={projects[index]!} n={index + 1} onClose={() => setOpenId(null)} />
      ) : (
      <ul ref={listRef} className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {projects.map((p, i) => (
          <li
            key={p.id}
            className={`flex flex-col rounded-2xl border p-5 ${
              p.featured ? 'border-cyan/50 bg-cyan/5' : 'border-white/8 bg-panel/40'
            }`}
          >
            <div className="flex items-baseline justify-between gap-3 text-mono-label">
              <span className="text-cyan">P/{pad2(i + 1)}</span>
              <span className="text-right text-slate-300">{p.category}</span>
            </div>
            <h3 className="mt-3 font-display text-xl font-medium text-white">{p.title}</h3>
            <p className="mt-2 text-[13px] leading-5 text-slate-300">{p.description}</p>
            <TagList items={p.tags} className="mt-3" />
            <p className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-5">
              <button
                type="button"
                data-project={p.id}
                onClick={() => open(p.id)}
                aria-label={`Details: ${p.title}`}
                className="min-h-6 rounded font-mono text-xs tracking-[0.12em] text-white uppercase hover:text-cyan focus-visible:outline-2 focus-visible:outline-cyan"
              >
                Details <span aria-hidden="true">→</span>
              </button>
              {p.liveUrl && <ExternalLink href={p.liveUrl}>Live</ExternalLink>}
              {p.repoUrl && <ExternalLink href={p.repoUrl}>GitHub</ExternalLink>}
            </p>
          </li>
        ))}
      </ul>
      )}
    </GlassCard>
  );
}

function ProjectDetail({ project: p, n, onClose }: { project: PortfolioData['projects'][number]; n: number; onClose: () => void }) {
  const back = useRef<HTMLButtonElement>(null);
  useEffect(() => back.current?.focus(), []);
  const links = [
    ...(p.liveUrl ? [{ id: 'live', label: 'Live site', url: p.liveUrl }] : []),
    ...(p.repoUrl ? [{ id: 'repo', label: 'GitHub repo', url: p.repoUrl }] : []),
    ...p.links,
  ];
  const showImage = p.imageUrl && !p.imageUrl.startsWith('mailto:');

  return (
    <article
      className="mt-6"
      aria-labelledby={`${p.id}-title`}
      onKeyDown={(e) => {
        // Esc closes the detail first; without this it would step off the train (Cabin).
        if (e.key === 'Escape') {
          e.stopPropagation();
          onClose();
        }
      }}
    >
      <button
        ref={back}
        type="button"
        onClick={onClose}
        className="min-h-6 rounded font-mono text-xs tracking-[0.12em] text-cyan uppercase hover:text-white focus-visible:outline-2 focus-visible:outline-cyan"
      >
        <span aria-hidden="true">← </span>All projects
      </button>
      <div className="mt-5">
          <div className="flex items-baseline gap-4 text-mono-label">
            <span className="text-cyan">P/{pad2(n)}</span>
            <span className="text-slate-300">{p.category}</span>
          </div>
          <h3 id={`${p.id}-title`} className="mt-3 font-display text-[30px] leading-9 font-bold tracking-[-0.01em] text-white">
            {p.title}
          </h3>
          <p className="mt-4 text-lg text-slate-300">{p.description}</p>
          {p.details && <p className="mt-4 leading-7 whitespace-pre-line text-slate-300">{p.details}</p>}
          {p.highlights.length > 0 && (
            <>
              <p className="mt-6 text-mono-caption text-slate-300">Highlights</p>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-slate-300 marker:text-cyan">
                {p.highlights.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
            </>
          )}
          <p className="mt-6 text-mono-caption text-slate-300">Built with</p>
          <TagList items={p.tags} className="mt-3" />
          {links.length > 0 && (
            <p className="mt-6 flex flex-wrap gap-x-6 gap-y-3">
              {links.map((l) => (
                <ExternalLink key={l.id} href={l.url}>
                  {l.label}
                </ExternalLink>
              ))}
            </p>
          )}
      </div>
      {showImage && (
        <img src={p.imageUrl} alt={`Screenshot of ${p.title}`} loading="lazy" className="mt-8 w-full rounded-2xl border border-white/10" />
      )}
    </article>
  );
}

function CertificationsCar({ certifications }: { certifications: PortfolioData['certifications'] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const lastOpened = useRef<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const selected = certifications.find((c) => c.id === openId);

  // Back on the list: return focus to the card that was opened.
  useEffect(() => {
    if (openId === null && lastOpened.current) {
      listRef.current?.querySelector<HTMLButtonElement>(`[data-cert="${lastOpened.current}"]`)?.focus();
    }
  }, [openId]);

  const open = (id: string) => {
    lastOpened.current = id;
    setOpenId(id);
  };

  // Groups keep the order they first appear in the data; newest first inside each ("YYYY-MM" sorts as text).
  const groups = new Map<string, PortfolioData['certifications']>();
  for (const c of certifications) {
    const g = c.group.trim() || 'Other';
    groups.set(g, [...(groups.get(g) ?? []), c]);
  }
  return (
    <GlassCard
      number="04"
      label="Certifications & Awards"
      meta={`Records · ${pad2(certifications.length)}`}
      title="Milestones on the line"
      className="max-w-[880px]"
    >
      {selected && <CertificateDetail cert={selected} onClose={() => setOpenId(null)} />}
      {/* Hidden, not unmounted, so expanded groups are still expanded on the way back. */}
      <div ref={listRef} hidden={!!selected} className="mt-6 space-y-4">
        {[...groups].map(([group, items]) => (
          <section key={group} aria-label={group}>
            <details className="group">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 rounded border-b border-white/8 hover:border-cyan/60 focus-visible:outline-2 focus-visible:outline-cyan [&::-webkit-details-marker]:hidden">
                <h3 className="flex items-baseline gap-3 text-mono-label text-cyan">
                  {group}
                  <span className="text-mono-caption text-slate-300">{pad2(items.length)}</span>
                </h3>
                <ChevronRight className="ml-auto size-4 text-cyan transition-transform group-open:rotate-90 motion-reduce:transition-none" />
              </summary>
              <ul className="mt-4 mb-4 grid gap-4 md:grid-cols-2">
                {[...items]
                  .sort((a, b) => (b.date || '0').localeCompare(a.date || '0'))
                  .map((c) => (
                    <CertificateCard key={c.id} cert={c} onOpen={() => open(c.id)} />
                  ))}
              </ul>
            </details>
          </section>
        ))}
      </div>
    </GlassCard>
  );
}

type Certificate = PortfolioData['certifications'][number];

function CertificateMeta({ cert: c }: { cert: Certificate }) {
  const win = c.kind === 'award' || c.kind === 'hackathon' || c.kind === 'competition';
  const dates = [c.startDate, c.date].map(formatMonth).filter(Boolean).join(' – ');
  return <p className={`text-mono-label ${win ? 'text-emerald' : 'text-cyan'}`}>{[dates, c.kind].filter(Boolean).join(' · ')}</p>;
}

/** Preview, title and one description (the first highlight); everything else is in the detail view. */
function CertificateCard({ cert: c, onOpen }: { cert: Certificate; onOpen: () => void }) {
  return (
    <li className="flex flex-col overflow-hidden rounded-2xl border border-white/8 bg-panel/40">
      {c.imageUrl && (
        // Mouse shortcut only: the "View details" button below is the one keyboard and screen readers use.
        <button type="button" onClick={onOpen} tabIndex={-1} aria-hidden="true" className="block w-full cursor-pointer bg-black/30">
          <img src={c.imageUrl} alt="" loading="lazy" className="aspect-[13/10] w-full object-contain" />
        </button>
      )}
      <div className="flex grow flex-col items-start p-5">
        <CertificateMeta cert={c} />
        <h4 className="mt-2 font-display text-lg font-medium text-white">{c.title}</h4>
        <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-300">{c.highlights[0] || c.issuer}</p>
        <div className="mt-auto pt-4">
          <button
            type="button"
            data-cert={c.id}
            onClick={onOpen}
            aria-label={`View details: ${c.title}`}
            className="min-h-6 cursor-pointer rounded font-mono text-xs tracking-[0.12em] text-white uppercase hover:text-cyan focus-visible:outline-2 focus-visible:outline-cyan"
          >
            View details <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
    </li>
  );
}

function CertificateDetail({ cert: c, onClose }: { cert: Certificate; onClose: () => void }) {
  const back = useRef<HTMLButtonElement>(null);
  useEffect(() => back.current?.focus(), []);
  const file = c.pdfUrl || c.imageUrl;
  return (
    <article
      className="mt-6"
      aria-labelledby={`${c.id}-title`}
      onKeyDown={(e) => {
        // Esc closes the detail first; without this it would step off the train (Cabin).
        if (e.key === 'Escape') {
          e.stopPropagation();
          onClose();
        }
      }}
    >
      <button
        ref={back}
        type="button"
        onClick={onClose}
        className="mb-5 min-h-6 cursor-pointer rounded font-mono text-xs tracking-[0.12em] text-cyan uppercase hover:text-white focus-visible:outline-2 focus-visible:outline-cyan"
      >
        <span aria-hidden="true">← </span>All certifications
      </button>
      <CertificateMeta cert={c} />
      <h3 id={`${c.id}-title`} className="mt-3 font-display text-[30px] leading-9 font-bold tracking-[-0.01em] text-white">
        {c.title}
      </h3>
      {c.issuer && <p className="mt-3 text-slate-300">{c.issuer}</p>}
      {c.highlights.length > 0 && (
        <ul className="mt-5 list-disc space-y-2 pl-5 leading-7 text-slate-300 marker:text-cyan">
          {c.highlights.map((h) => (
            <li key={h}>{h}</li>
          ))}
        </ul>
      )}
      <TagList items={c.tags} className="mt-5" />
      {(file || c.url) && (
        <p className="mt-6 flex flex-wrap gap-x-6 gap-y-3">
          {file && <ExternalLink href={file}>{c.pdfUrl ? 'Open PDF' : 'Open certificate'}</ExternalLink>}
          {c.url && <ExternalLink href={c.url}>{c.kind === 'certification' ? 'Verify' : 'View project'}</ExternalLink>}
        </p>
      )}
      {c.imageUrl && (
        <img src={c.imageUrl} alt={`Certificate: ${c.title}`} loading="lazy" className="mt-8 w-full rounded-2xl border border-white/10" />
      )}
    </article>
  );
}

type Tile = { id: string; label: string; value: string } & ({ copy: string } | { href: string });

function ContactCar({ profile }: { profile: PortfolioData['profile'] }) {
  const [status, setStatus] = useState<{ id: string; ok: boolean } | null>(null);
  useEffect(() => {
    if (!status) return;
    const timer = setTimeout(() => setStatus(null), 1600);
    return () => clearTimeout(timer);
  }, [status]);

  const tiles: Tile[] = profile.socials.map((s) =>
    s.url.startsWith('mailto:')
      ? { id: s.id, label: s.platform, value: s.url.slice(7), copy: s.url.slice(7) }
      : { id: s.id, label: s.platform, value: s.url.replace(/^https?:\/\//, '').replace(/\/$/, ''), href: s.url },
  );
  if (profile.location) tiles.push({ id: 'location', label: 'Location', value: profile.location, copy: profile.location });

  async function copy(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setStatus({ id, ok: true });
    } catch {
      setStatus({ id, ok: false });
    }
  }

  const action =
    'inline-flex items-center gap-1.5 rounded-pill border border-cyan/30 bg-cyan/5 px-3 py-1.5 font-mono text-xs tracking-[0.12em] text-cyan hover:bg-cyan/15 focus-visible:outline-2 focus-visible:outline-cyan';

  return (
    <GlassCard
      number="05"
      label="Contact Me"
      meta={`Channels · ${pad2(tiles.length)}`}
      title="Let’s build something together."
      className="max-w-[780px]"
    >
      <div className="mt-4 flex items-center gap-4">
        {profile.avatarUrl && (
          <img
            src={profile.avatarUrl}
            alt={`Photo of ${profile.name}`}
            width={80}
            height={80}
            className="size-20 shrink-0 rounded-full border border-cyan/30 object-cover object-top"
          />
        )}
        <div>
          <p className="font-display text-lg font-bold text-white">{profile.name}</p>
          <p className="text-[15px] text-slate-300">Email is the fastest way to reach me. Code lives on GitHub.</p>
        </div>
      </div>
      <ul className="mt-6 grid gap-4 md:grid-cols-2">
        {tiles.map((t, i) => (
          <li
            key={t.id}
            className={`rounded-2xl border p-5 ${i === 0 ? 'border-cyan/40 bg-cyan/5' : 'border-white/8 bg-panel/40'}`}
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-mono-caption text-slate-300">{t.label}</h3>
              {'copy' in t ? (
                <button type="button" className={action} onClick={() => copy(t.id, t.copy)} aria-label={`Copy ${t.label}`}>
                  <CopyIcon className="size-3.5" />
                  {status?.id === t.id ? (status.ok ? 'Copied' : 'Copy failed') : 'Copy'}
                </button>
              ) : (
                <a href={t.href} target="_blank" rel="noopener noreferrer" className={action} aria-label={`Open ${t.label} (opens in a new tab)`}>
                  <ArrowUpRight className="size-3.5" />
                  Open
                </a>
              )}
            </div>
            <p className="mt-4 text-lg break-all text-slate-100">{t.value}</p>
          </li>
        ))}
      </ul>
      <p className="sr-only" aria-live="polite">
        {status ? (status.ok ? 'Copied to clipboard' : 'Could not copy — select the text instead') : ''}
      </p>
    </GlassCard>
  );
}
