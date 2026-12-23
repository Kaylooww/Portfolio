import { useEffect, useRef } from 'react';
import { ChevronLeft } from '../../components/ui/icons';

/** Leaves a details view. Starts it at the top of the page, then stays on screen (below the header) while it scrolls. */
export function BackButton({ children, onClick }: { children: string; onClick: () => void }) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    button.current?.focus({ preventScroll: true });
    document.documentElement.scrollTop = 0;
  }, []);
  return (
    <button
      ref={button}
      type="button"
      onClick={onClick}
      className="sticky top-24 z-10 flex min-h-11 w-fit cursor-pointer items-center gap-2 rounded-pill bg-cyan pr-5 pl-4 text-sm font-bold text-space shadow-lg shadow-space/60 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan"
    >
      <ChevronLeft className="size-5" />
      {children}
    </button>
  );
}
