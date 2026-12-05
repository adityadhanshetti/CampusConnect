import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Button from '../components/common/Button'
import { PageLoader } from '../components/common/States'

function AccountProblem() {
  const { error, reload, logout } = useAuth()
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-5 text-center" role="alert">
      <h1 className="text-[28px] text-ink">We could not open your account</h1>
      <p className="mt-2 text-ink-2">{error}</p>
      <div className="mt-6 flex gap-2">
        <Button onClick={reload}>Try again</Button>
        <Button variant="secondary" onClick={logout}>Sign out</Button>
      </div>
    </div>
  )
}

/**
 * Signed-in users only. Anyone else goes to the sign in page and comes back afterwards.
 * Students who have not entered their college details yet are sent to onboarding first.
 */
export function ProtectedRoute() {
  const { user, loading, signedIn, error } = useAuth()
  const location = useLocation()
  if (loading) return <PageLoader label="Checking your session" />
  if (!signedIn) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  if (error || !user) return <AccountProblem />
  if (!user.onboarded && location.pathname !== '/onboarding') return <Navigate to="/onboarding" replace />
  return <Outlet />
}

export function AdminRoute() {
  const { user, isAdmin } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (!isAdmin) return <Navigate to="/dashboard" replace />
  return <Outlet />
}

/** Students only: administrators have no student profile, so they are sent to their own dashboard. */
export function StudentRoute() {
  const { isAdmin } = useAuth()
  if (isAdmin) return <Navigate to="/admin" replace />
  return <Outlet />
}

/** The sign in and sign up pages are not useful once signed in. */
export function PublicOnlyRoute() {
  const { user, loading, signedIn, isAdmin } = useAuth()
  if (loading) return <PageLoader />
  if (signedIn && user) return <Navigate to={isAdmin ? '/admin' : user.onboarded ? '/dashboard' : '/onboarding'} replace />
  return <Outlet />
}
