import { ArrowUpRight } from './icons';

/** Link out of the site. href must already have passed the schema's safe-URL check. */
export function ExternalLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 rounded font-mono text-xs tracking-[0.12em] text-cyan hover:text-white focus-visible:outline-2 focus-visible:outline-cyan"
    >
      {children}
      <ArrowUpRight className="size-3" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
