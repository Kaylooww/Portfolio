import type { Ref } from 'react';

/** Shared anchor so the loader's emblem and the hero's flying emblem sit on the same pixel (Figma: centre − 30px). */
export const EMBLEM_ANCHOR = 'fixed top-[calc(50%-30px)] left-1/2 -translate-x-1/2 -translate-y-1/2';

/** "KC" monogram disc (Figma frame 01, "Emblem Disc" + "KC Monogram"). */
export function KcEmblem({ ref, className = '' }: { ref?: Ref<HTMLDivElement>; className?: string }) {
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={`grid size-[168px] place-items-center rounded-full border border-ink/12 bg-white shadow-depth-light ${className}`}
    >
      <span className="font-display text-[80px] leading-none font-bold tracking-[-0.06em] text-ink">KC</span>
    </div>
  );
}
