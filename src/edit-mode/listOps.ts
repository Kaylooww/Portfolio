// Pure list helpers for the editors (unit-tested in tests/edit-mode/listOps.test.ts).

/** Move item i by delta (-1 up/left, +1 down/right); out of range → same array. */
export function move<T>(list: readonly T[], i: number, delta: number): T[] {
  const j = i + delta;
  if (i < 0 || i >= list.length || j < 0 || j >= list.length) return [...list];
  const next = [...list];
  [next[i], next[j]] = [next[j]!, next[i]!];
  return next;
}

export function remove<T>(list: readonly T[], i: number): T[] {
  return list.filter((_, k) => k !== i);
}

export function replace<T>(list: readonly T[], i: number, item: T): T[] {
  return list.map((x, k) => (k === i ? item : x));
}

/** Unique id with a readable prefix, e.g. "proj-lq3k9x". */
export function newId(prefix: string, taken: readonly { id: string }[]): string {
  let id: string;
  do id = `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
  while (taken.some((x) => x.id === id));
  return id;
}

/** Copy item i right after itself with a fresh id. */
export function duplicate<T extends { id: string }>(list: readonly T[], i: number, prefix: string): T[] {
  const item = list[i];
  if (!item) return [...list];
  const next = [...list];
  next.splice(i + 1, 0, { ...structuredClone(item), id: newId(prefix, list) });
  return next;
}
