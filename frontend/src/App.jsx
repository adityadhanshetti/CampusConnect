import { BrowserRouter, useNavigate } from 'react-router-dom'
import { ClerkProvider } from '@clerk/clerk-react'
import { AuthProvider } from './context/AuthContext'
import { NotificationProvider } from './context/NotificationContext'
import { ToastProvider } from './context/ToastContext'
import AppRoutes from './routes/AppRoutes'
import ScrollToTop from './components/common/ScrollToTop'
import Logo from './components/common/Logo'
import { clerkAppearance } from './utils/clerkAppearance'

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY

function MissingClerkKey() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-5">
      <Logo />
      <h1 className="mt-8 text-[28px] text-ink">Clerk is not set up yet</h1>
      <p className="mt-2 text-ink-2">
        CampusConnect uses Clerk for sign in. Create a free application at clerk.com, then put its publishable key in <code className="font-mono">frontend/.env</code>:
      </p>
      <pre className="mt-4 overflow-x-auto rounded-control bg-raised p-4 font-mono text-[13px] text-ink">VITE_CLERK_PUBLISHABLE_KEY=pk_test_...</pre>
      <p className="mt-4 text-sm text-ink-3">Restart <code className="font-mono">npm run dev</code> afterwards. The README lists the matching backend settings.</p>
    </main>
  )
}

/** Clerk needs to navigate with the router so its multi step screens do not reload the page. */
function WithClerk({ children }) {
  const navigate = useNavigate()
  return (
    <ClerkProvider
      publishableKey={PUBLISHABLE_KEY}
      appearance={clerkAppearance}
      routerPush={(to) => navigate(to)}
      routerReplace={(to) => navigate(to, { replace: true })}
      signInUrl="/login"
      signUpUrl="/register"
      afterSignOutUrl="/"
    >
      {children}
    </ClerkProvider>
  )
}

export default function App() {
  if (!PUBLISHABLE_KEY) return <MissingClerkKey />
  return (
    <BrowserRouter>
      <ToastProvider>
        <WithClerk>
          <AuthProvider>
            <NotificationProvider>
              <ScrollToTop />
              <AppRoutes />
            </NotificationProvider>
          </AuthProvider>
        </WithClerk>
      </ToastProvider>
    </BrowserRouter>
  )
}
