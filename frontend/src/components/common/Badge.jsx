const TONES = {
  neutral: 'bg-raised text-ink-2',
  accent: 'bg-accent-soft text-accent',
  match: 'bg-match-soft text-match',
  warn: 'bg-warn-soft text-warn',
  danger: 'bg-danger-soft text-danger',
  ok: 'bg-match-soft text-ok',
}

export default function Badge({ tone = 'neutral', children, className = '', dot = false }) {
  return (
    <span className={`inline-flex h-6 items-center gap-1.5 rounded-md px-2 text-xs font-medium whitespace-nowrap ${TONES[tone]} ${className}`}>
      {dot && <span aria-hidden className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  )
}

/** Maps backend statuses to a tone so every screen colours them the same way. */
export const STATUS_TONE = {
  OPEN: 'match',
  IN_PROGRESS: 'accent',
  CLOSED: 'neutral',
  PENDING: 'warn',
  ACCEPTED: 'ok',
  REJECTED: 'danger',
  CANCELLED: 'neutral',
  COMPLETED: 'ok',
  ACTIVE: 'accent',
  FULL: 'neutral',
  TODO: 'neutral',
  AVAILABLE: 'match',
  BUSY: 'warn',
  UNAVAILABLE: 'neutral',
  SUSPENDED: 'danger',
  WITHDRAWN: 'neutral',
  RESOLVED: 'ok',
  DISMISSED: 'neutral',
}
