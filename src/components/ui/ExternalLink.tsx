import { ArrowUpRight } from './icons';

/** Link out of the site. href must already have passed the schema's safe-URL check. */
export function ExternalLink({
  href,
  children,
  className = 'inline-flex items-center gap-1 rounded font-mono text-xs tracking-[0.12em] text-cyan hover:text-white focus-visible:outline-2 focus-visible:outline-cyan',
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
    >
      {children}
      <ArrowUpRight className="size-3" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
