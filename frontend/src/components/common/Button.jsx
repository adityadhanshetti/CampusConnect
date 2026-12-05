import { Link } from 'react-router-dom'
import { Loader2 } from 'lucide-react'

const VARIANTS = {
  primary: 'bg-accent text-white hover:bg-accent-hover disabled:bg-accent/50',
  secondary: 'bg-surface text-ink border border-ink/10 hover:bg-raised disabled:text-ink-3',
  ghost: 'text-ink-2 hover:bg-raised hover:text-ink disabled:text-ink-3',
  danger: 'bg-surface text-danger border border-ink/10 hover:bg-danger-soft disabled:text-danger/50',
  dangerSolid: 'bg-danger text-white hover:bg-red-800 disabled:bg-danger/50',
}

const SIZES = {
  sm: 'h-8 px-3 text-[13px] gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  lg: 'h-12 px-5 text-[15px] gap-2',
}

/** Renders a <Link> when `to` is given, otherwise a <button>. */
export default function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  to,
  href,
  className = '',
  children,
  disabled,
  type = 'button',
  ...rest
}) {
  const classes = `inline-flex shrink-0 items-center justify-center rounded-control font-medium whitespace-nowrap transition-[color,background-color,border-color,transform] duration-150 ease-out active:scale-[0.98] ${VARIANTS[variant]} ${SIZES[size]} ${className}`
  if (to) {
    return (
      <Link to={to} className={classes} {...rest}>
        {children}
      </Link>
    )
  }
  if (href) {
    return (
      <a href={href} className={classes} {...rest}>
        {children}
      </a>
    )
  }
  return (
    <button type={type} disabled={disabled || loading} className={classes} {...rest}>
      {loading && <Loader2 size={16} strokeWidth={1.5} className="animate-spin" aria-hidden />}
      {children}
    </button>
  )
}
