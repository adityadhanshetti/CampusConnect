/**
 * The signature element: a bar made of the real pieces of a match score.
 * Each segment is one factor (skills, interests, ...) sized by the points it contributed, so the
 * bar and the percentage always agree and a student can see why someone was recommended.
 */
export default function MatchMeter({ score, breakdown = {}, size = 'md', showBreakdown = false }) {
  const parts = Object.entries(breakdown).filter(([, pts]) => pts > 0)
  const summary = parts.map(([k, v]) => `${k} ${v}`).join(', ')
  return (
    <div className="min-w-0" title={summary ? `How this match was calculated: ${summary}` : undefined}>
      <div className="flex items-baseline gap-2">
        <span className={`tabular font-mono font-medium text-match ${size === 'lg' ? 'text-3xl' : 'text-xl'}`}>{score}%</span>
        <span className="text-xs text-ink-3">match</span>
      </div>
      <div className="mt-1.5 flex h-1.5 w-full gap-[2px] overflow-hidden rounded-full bg-raised" role="img" aria-label={`${score} percent match. ${summary}`}>
        {parts.map(([factor, pts], i) => (
          <span key={factor} className="h-full bg-match" style={{ width: `${pts}%`, opacity: 1 - i * 0.11 }} />
        ))}
      </div>
      {showBreakdown && (
        <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1">
          {parts.map(([factor, pts]) => (
            <li key={factor} className="flex items-center justify-between text-xs text-ink-2">
              <span>{factor}</span>
              <span className="tabular font-mono text-ink-3">{pts}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
