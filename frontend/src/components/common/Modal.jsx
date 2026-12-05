import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

/** Accessible dialog: closes on Escape or backdrop click, locks page scroll and returns focus when it closes. */
export default function Modal({ open, onClose, title, description, children, footer, size = 'md' }) {
  const panel = useRef(null)

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    const first = panel.current?.querySelector('input, textarea, select, button:not([aria-label="Close"])')
    first?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      previous?.focus?.()
    }
  }, [open, onClose])

  if (!open) return null
  const width = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl' }[size]
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="presentation">
      <div className="absolute inset-0 bg-ink/40" onClick={onClose} aria-hidden />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`toast-in relative flex max-h-[92vh] w-full flex-col rounded-t-[18px] bg-surface shadow-float sm:rounded-[18px] ${width}`}
      >
        <div className="flex items-start justify-between gap-4 border-b hairline px-5 py-4">
          <div>
            <h2 className="text-base font-medium text-ink">{title}</h2>
            {description && <p className="mt-0.5 text-[13px] text-ink-2">{description}</p>}
          </div>
          <button onClick={onClose} aria-label="Close" className="-mr-1 rounded-md p-1.5 text-ink-3 transition-colors duration-150 hover:bg-raised hover:text-ink">
            <X size={18} strokeWidth={1.5} />
          </button>
        </div>
        <div className="scroll-thin overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t hairline px-5 py-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}
