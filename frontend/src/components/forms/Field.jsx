import { forwardRef, useId } from 'react'

const control =
  'w-full rounded-control border border-ink/15 bg-surface px-3 text-sm text-ink placeholder:text-ink-3 transition-colors duration-150 hover:border-ink/25 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:bg-raised disabled:text-ink-3'

export function Field({ label, hint, error, children, htmlFor, className = '' }) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={htmlFor} className="mb-1.5 block text-[13px] font-medium text-ink">
          {label}
        </label>
      )}
      {children}
      {error ? (
        <p role="alert" className="mt-1.5 text-[13px] text-danger">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-[13px] text-ink-3">{hint}</p>
      )}
    </div>
  )
}

/** Text input with its label, hint and error wired together. */
export const Input = forwardRef(function Input({ label, hint, error, className = '', wrapperClass = '', ...props }, ref) {
  const id = useId()
  return (
    <Field label={label} hint={hint} error={error} htmlFor={id} className={wrapperClass}>
      <input
        id={id}
        ref={ref}
        aria-invalid={Boolean(error)}
        className={`${control} h-10 ${error ? 'border-danger' : ''} ${className}`}
        {...props}
      />
    </Field>
  )
})

export const Textarea = forwardRef(function Textarea({ label, hint, error, className = '', wrapperClass = '', rows = 4, ...props }, ref) {
  const id = useId()
  return (
    <Field label={label} hint={hint} error={error} htmlFor={id} className={wrapperClass}>
      <textarea
        id={id}
        ref={ref}
        rows={rows}
        aria-invalid={Boolean(error)}
        className={`${control} resize-y py-2.5 leading-relaxed ${error ? 'border-danger' : ''} ${className}`}
        {...props}
      />
    </Field>
  )
})

export function Select({ label, hint, error, options, placeholder, className = '', wrapperClass = '', ...props }) {
  const id = useId()
  return (
    <Field label={label} hint={hint} error={error} htmlFor={id} className={wrapperClass}>
      <select id={id} aria-invalid={Boolean(error)} className={`${control} h-10 appearance-none bg-[length:16px] bg-[right_12px_center] bg-no-repeat pr-9 ${error ? 'border-danger' : ''} ${className}`}
        style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%2366708a' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")` }}
        {...props}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => {
          const [value, text] = Array.isArray(o) ? o : [o, o]
          return (
            <option key={value} value={value}>
              {text}
            </option>
          )
        })}
      </select>
    </Field>
  )
}

export { control as controlClass }
