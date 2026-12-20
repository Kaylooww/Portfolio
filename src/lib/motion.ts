// Motion helpers for the scene choreography (docs/03 §Motion). Every zoom is one transform on one container.

export const reducedMotion = (): boolean =>
  typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Runs a Web Animation and resolves when it ends or is cancelled; resolves at once where WAAPI is missing (jsdom). */
export function play(el: Element | null | undefined, keyframes: Keyframe[], options: KeyframeAnimationOptions): Promise<void> {
  if (!el || typeof el.animate !== 'function') return Promise.resolve();
  return el.animate(keyframes, { fill: 'both', ...options }).finished.then(
    () => undefined,
    () => undefined,
  );
}

/** Cancels running/filled animations so an element returns to its CSS state. */
export function stopAnimations(els: (Element | null | undefined)[]) {
  for (const el of els) el?.getAnimations?.().forEach((a) => a.cancel());
}

/** True when the page itself scrolls — then the wheel scrolls content instead of switching scenes. */
export const pageScrolls = (): boolean => document.documentElement.scrollHeight > window.innerHeight + 1;

/** Keys typed into a field, or keys/wheel inside the Edit Mode UI, must never move the train. */
export const isTyping = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || !!target.closest('[data-edit-ui]'));
