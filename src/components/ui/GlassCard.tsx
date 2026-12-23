import type { ReactNode } from 'react';

type Props = {
  number: string;
  label: string;
  meta: string;
  title?: string;
  accent?: 'cyan' | 'violet';
  className?: string;
  children: ReactNode;
};

/** Frosted cabin card (Figma "Glass Card", expanded variant). */
export function GlassCard({ number, label, meta, title, accent = 'cyan', className = '', children }: Props) {
  const violet = accent === 'violet';
  return (
    <section
      className={`w-full rounded-card border bg-glass/88 p-6 shadow-glass backdrop-blur-[24px] md:p-10 ${
        violet ? 'border-violet/20' : 'border-cyan/25'
      } ${className}`}
    >
      <header className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 className={`text-mono-label ${violet ? 'text-violet' : 'text-cyan'}`}>
          <span aria-hidden="true">{number} // </span>
          {label}
        </h2>
        <p className="text-mono-label text-slate-300">{meta}</p>
      </header>
      {title && (
        <p className="mt-5 font-display text-[30px] leading-9 font-bold tracking-[-0.01em] text-white">{title}</p>
      )}
      {children}
    </section>
  );
}
