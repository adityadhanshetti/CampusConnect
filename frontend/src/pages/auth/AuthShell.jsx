import Logo from '../../components/common/Logo'
import { useTitle } from '../../hooks/useTitle'

/** Shared frame for the sign-in family of pages: a quiet form on the left, a short statement on the right. */
export default function AuthShell({ title, subtitle, children, footer, wide = false, pageTitle }) {
  useTitle(pageTitle || title)
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
      <main className="flex flex-col px-5 py-8 sm:px-10">
        <Logo />
        <div className={`mx-auto flex w-full flex-1 flex-col justify-center py-10 ${wide ? 'max-w-xl' : 'max-w-md'}`}>
          <h1 className="text-[32px] leading-tight text-ink">{title}</h1>
          {subtitle && <p className="mt-2 text-[15px] text-ink-2">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <p className="mt-6 text-sm text-ink-2">{footer}</p>}
        </div>
      </main>
      <aside className="relative hidden overflow-hidden bg-ink lg:block" aria-hidden>
        <div className="absolute inset-0 flex flex-col justify-end p-14">
          <svg className="absolute right-[-80px] top-16 opacity-90" width="520" height="520" viewBox="0 0 520 520" fill="none">
            <circle cx="200" cy="260" r="170" stroke="#4338ca" strokeWidth="28" />
            <circle cx="320" cy="260" r="170" stroke="#2dd4bf" strokeWidth="28" strokeOpacity="0.85" />
          </svg>
          <p className="relative max-w-sm font-display text-[34px] leading-[1.15] text-white">
            The right teammate is usually one department away.
          </p>
          <p className="relative mt-4 max-w-sm text-sm text-white/70">
            Post what you are stuck on, see who on campus has the skills, and work together in a private space.
          </p>
        </div>
      </aside>
    </div>
  )
}
