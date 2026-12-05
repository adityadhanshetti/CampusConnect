import { AlertCircle, Loader2 } from 'lucide-react'
import Button from './Button'

export function Spinner({ className = '' }) {
  return <Loader2 size={18} strokeWidth={1.5} className={`animate-spin text-ink-3 ${className}`} aria-label="Loading" />
}

export function PageLoader({ label = 'Loading' }) {
  return (
    <div className="flex min-h-[40vh] items-center justify-center gap-2 text-sm text-ink-3" role="status">
      <Spinner /> {label}
    </div>
  )
}

export function SkeletonRows({ rows = 3, height = 'h-24' }) {
  return (
    <div className="space-y-3" aria-hidden>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className={`skeleton ${height} w-full`} />
      ))}
    </div>
  )
}

export function EmptyState({ icon: Icon, title, message, action, className = '' }) {
  return (
    <div className={`flex flex-col items-center rounded-card border border-dashed border-ink/15 px-6 py-12 text-center ${className}`}>
      {Icon && (
        <span className="mb-3 inline-flex size-10 items-center justify-center rounded-full bg-raised text-ink-2">
          <Icon size={18} strokeWidth={1.5} />
        </span>
      )}
      <p className="text-[15px] font-medium text-ink">{title}</p>
      {message && <p className="mt-1 max-w-sm text-sm text-ink-2">{message}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function ErrorState({ message, onRetry }) {
  return (
    <div role="alert" className="flex flex-col items-center rounded-card border border-danger/20 bg-danger-soft px-6 py-10 text-center">
      <AlertCircle size={20} strokeWidth={1.5} className="mb-2 text-danger" />
      <p className="text-sm font-medium text-danger">{message || 'Something went wrong'}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}

/** Shows the right state for a useAsync result: loading, error, empty, or the real content. */
export function AsyncView({ state, skeleton, isEmpty, empty, children }) {
  if (state.loading && !state.data) return skeleton || <SkeletonRows />
  if (state.error && !state.data) return <ErrorState message={state.error} onRetry={state.reload} />
  if (state.data && isEmpty?.(state.data)) return empty
  if (!state.data) return null
  return children(state.data)
}
