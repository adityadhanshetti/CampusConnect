/** Compact list of skills. Skills in `highlight` (for example the ones that matched) are shown in teal. */
export default function SkillChips({ skills = [], highlight = [], max = 6, className = '' }) {
  const marked = new Set(highlight.map((s) => s.toLowerCase()))
  const shown = skills.slice(0, max)
  const rest = skills.length - shown.length
  return (
    <ul className={`flex flex-wrap gap-1.5 ${className}`}>
      {shown.map((s) => (
        <li
          key={s}
          className={`inline-flex h-6 items-center rounded-md px-2 text-xs ${
            marked.has(s.toLowerCase()) ? 'bg-match-soft font-medium text-match' : 'bg-raised text-ink-2'
          }`}
        >
          {s}
        </li>
      ))}
      {rest > 0 && <li className="inline-flex h-6 items-center px-1 font-mono text-xs text-ink-3">+{rest}</li>}
    </ul>
  )
}
