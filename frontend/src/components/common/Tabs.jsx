/** Underlined tabs. `items` is [{ id, label, count? }]. */
export default function Tabs({ items, active, onChange, className = '' }) {
  return (
    <div role="tablist" className={`scroll-thin flex gap-1 overflow-x-auto border-b hairline ${className}`}>
      {items.map((t) => {
        const on = t.id === active
        return (
          <button
            key={t.id}
            role="tab"
            aria-selected={on}
            onClick={() => onChange(t.id)}
            className={`-mb-px inline-flex h-10 items-center gap-2 whitespace-nowrap border-b-2 px-3 text-sm transition-colors duration-150 ${
              on ? 'border-accent font-medium text-ink' : 'border-transparent text-ink-2 hover:text-ink'
            }`}
          >
            {t.label}
            {t.count !== undefined && t.count > 0 && (
              <span className="tabular rounded-md bg-raised px-1.5 text-xs text-ink-2">{t.count}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}
