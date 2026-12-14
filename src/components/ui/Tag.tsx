/** Mono pill list (Figma component "Tag"). */
export function TagList({ items, className = '' }: { items: string[]; className?: string }) {
  if (items.length === 0) return null;
  return (
    <ul className={`flex flex-wrap gap-2 ${className}`}>
      {items.map((item, i) => (
        <li
          key={`${i}-${item}`}
          className="rounded-pill border border-cyan/25 bg-steel/50 px-[13px] py-[6px] font-mono text-[13px] leading-[18px] text-slate-100"
        >
          {item}
        </li>
      ))}
    </ul>
  );
}
