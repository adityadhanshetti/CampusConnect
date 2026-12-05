import { Star } from 'lucide-react'

/** Read-only star row. Stars are the one place we use a warm fill, because gold means "rating" everywhere. */
export function Stars({ value = 0, size = 14 }) {
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} strokeWidth={1.5} className={n <= Math.round(value) ? 'fill-[#d99a1c] text-[#d99a1c]' : 'text-ink/20'} />
      ))}
    </span>
  )
}

export function RatingInput({ label, value, onChange }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm text-ink">{label}</span>
      <div className="flex gap-1" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            type="button"
            key={n}
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} out of 5`}
            onClick={() => onChange(n)}
            className="rounded p-0.5 transition-transform duration-150 active:scale-95"
          >
            <Star size={22} strokeWidth={1.5} className={n <= value ? 'fill-[#d99a1c] text-[#d99a1c]' : 'text-ink/25 hover:text-ink/40'} />
          </button>
        ))}
      </div>
    </div>
  )
}

export function RatingSummary({ avg, count }) {
  if (!count) return <span className="text-[13px] text-ink-3">No ratings yet</span>
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] text-ink-2">
      <Stars value={avg} />
      <span className="tabular font-mono">{avg.toFixed(1)}</span>
      <span className="text-ink-3">({count})</span>
    </span>
  )
}
