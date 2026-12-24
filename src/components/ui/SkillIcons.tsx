import { useState, type ReactNode } from 'react';
import { BRAND_LOGOS } from './brandLogos';

/** Skill logos; pressing one expands it to "[logo] Name". */
export function SkillIcons({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((item, i) => (
        <li key={`${i}-${item}`}>
          <SkillIcon name={item} />
        </li>
      ))}
    </ul>
  );
}

/** The logo in its own colours, or `fallback` when none is on file. Decorative: always shown beside its name. */
export function BrandLogo({ name, fallback = null }: { name: string; fallback?: ReactNode }) {
  const logo = BRAND_LOGOS[name.trim().toLowerCase()];
  if (!logo) return fallback;
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="size-5 shrink-0">
      {logo.map(([d, color]) => (
        <path key={d} d={d} fill={color} />
      ))}
    </svg>
  );
}

function SkillIcon({ name }: { name: string }) {
  const [open, setOpen] = useState(false);
  return (
    <button
      type="button"
      title={name}
      aria-expanded={open}
      onClick={() => setOpen(!open)}
      className={`flex h-11 min-w-11 cursor-pointer items-center justify-center rounded-pill border px-[11px] transition-colors ${
        open ? 'border-violet bg-violet/20 text-white' : 'border-cyan/25 bg-steel/50 text-slate-100 hover:border-violet'
      }`}
    >
      <BrandLogo
        name={name}
        fallback={
          <span aria-hidden="true" className="w-5 shrink-0 text-center font-mono text-[13px] font-bold">
            {name.trim().slice(0, 2)}
          </span>
        }
      />
      {/* Clipped, not hidden, while closed: it is the button's accessible name. */}
      <span className={`grid transition-[grid-template-columns] duration-200 ease-out ${open ? 'grid-cols-[1fr]' : 'grid-cols-[0fr]'}`}>
        <span className="overflow-hidden font-mono text-[13px] leading-[18px] whitespace-nowrap">
          <span className="pr-1 pl-2">{name}</span>
        </span>
      </span>
    </button>
  );
}
