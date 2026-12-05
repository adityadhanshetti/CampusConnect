import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { CheckCircle2, Info, X, XCircle } from 'lucide-react'

const ToastContext = createContext(null)

const STYLES = {
  success: { icon: CheckCircle2, color: 'text-ok' },
  error: { icon: XCircle, color: 'text-danger' },
  info: { icon: Info, color: 'text-accent' },
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const nextId = useRef(1)

  const dismiss = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), [])

  const push = useCallback(
    (kind, message, title) => {
      const id = nextId.current++
      setToasts((list) => [...list.slice(-3), { id, kind, message, title }])
      setTimeout(() => dismiss(id), kind === 'error' ? 6000 : 4000)
    },
    [dismiss],
  )

  const api = useMemo(
    () => ({
      success: (message, title) => push('success', message, title),
      error: (message, title) => push('error', message, title),
      info: (message, title) => push('info', message, title),
    }),
    [push],
  )

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[100] flex flex-col items-center gap-2 p-4 sm:items-end" aria-live="polite">
        {toasts.map((t) => {
          const { icon: Icon, color } = STYLES[t.kind]
          return (
            <div
              key={t.id}
              role={t.kind === 'error' ? 'alert' : 'status'}
              className="toast-in pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-[14px] border hairline bg-surface p-3 pr-2 shadow-float"
            >
              <Icon size={18} strokeWidth={1.5} className={`mt-0.5 shrink-0 ${color}`} />
              <div className="min-w-0 flex-1">
                {t.title && <p className="text-sm font-medium text-ink">{t.title}</p>}
                <p className="text-sm text-ink-2">{t.message}</p>
              </div>
              <button
                onClick={() => dismiss(t.id)}
                className="rounded-md p-1 text-ink-3 transition-colors duration-150 hover:bg-raised hover:text-ink"
                aria-label="Dismiss"
              >
                <X size={16} strokeWidth={1.5} />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside ToastProvider')
  return ctx
}
