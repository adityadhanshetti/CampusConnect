export default function ProgressBar({ value, label, className = '', tone = 'accent' }) {
  const v = Math.max(0, Math.min(100, Math.round(value || 0)))
  const fill = tone === 'match' ? 'bg-match' : 'bg-accent'
  return (
    <div className={className}>
      <div
        className="h-1.5 w-full overflow-hidden rounded-full bg-raised"
        role="progressbar"
        aria-valuenow={v}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label || 'Progress'}
      >
        <div className={`h-full rounded-full ${fill} transition-[width] duration-500 ease-out`} style={{ width: `${v}%` }} />
      </div>
    </div>
  )
}
