import { SignIn, SignUp } from '@clerk/clerk-react'
import AuthShell from './AuthShell'
import { clerkAppearance } from '../../utils/clerkAppearance'

/** Clerk draws the form (email and password, verification codes, password reset). The route ends in /* for its multi step screens. */
export function SignInPage() {
  return (
    <AuthShell title="Sign in" subtitle="Use your college email.">
      <SignIn routing="path" path="/login" signUpUrl="/register" fallbackRedirectUrl="/dashboard" appearance={clerkAppearance} />
    </AuthShell>
  )
}

export function SignUpPage() {
  return (
    <AuthShell title="Create your account" subtitle="Register with your college email. Clerk sends a code to confirm it." wide>
      <SignUp routing="path" path="/register" signInUrl="/login" fallbackRedirectUrl="/onboarding" appearance={clerkAppearance} />
    </AuthShell>
  )
}
