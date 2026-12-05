import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth as useClerkAuth } from '@clerk/clerk-react'
import { setTokenGetter, errorMessage } from '../services/api'
import { authApi } from '../services/endpoints'
import { connectSocket, disconnectSocket } from '../services/socket'

const AuthContext = createContext(null)

/**
 * Clerk handles sign in, sign up, passwords and email verification. This context adds the CampusConnect account
 * behind it: the local user (role, college details, onboarding state) loaded from the API once Clerk says the
 * person is signed in.
 */
export function AuthProvider({ children }) {
  const { isLoaded, isSignedIn, getToken, signOut } = useClerkAuth()
  const [user, setUser] = useState(null)
  const [accountLoading, setAccountLoading] = useState(false)
  const [error, setError] = useState(null)
  const getTokenRef = useRef(getToken)
  getTokenRef.current = getToken

  // Every API call and the WebSocket ask Clerk for a fresh short-lived token
  useEffect(() => {
    setTokenGetter(() => getTokenRef.current())
  }, [])

  const load = useCallback(async () => {
    setAccountLoading(true)
    setError(null)
    try {
      const me = await authApi.me()
      setUser(me)
      connectSocket(() => getTokenRef.current())
    } catch (e) {
      setUser(null)
      setError(errorMessage(e))
    } finally {
      setAccountLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!isLoaded) return
    if (isSignedIn) {
      load()
    } else {
      setUser(null)
      setError(null)
      disconnectSocket()
    }
  }, [isLoaded, isSignedIn, load])

  const logout = useCallback(async () => {
    disconnectSocket()
    setUser(null)
    await signOut()
  }, [signOut])

  const patchUser = useCallback((fields) => setUser((u) => (u ? { ...u, ...fields } : u)), [])

  const value = useMemo(
    () => ({
      user,
      // true while Clerk starts up or while the account behind a signed-in session is loading
      loading: !isLoaded || (isSignedIn && !user && !error) || accountLoading,
      signedIn: Boolean(isSignedIn),
      error,
      reload: load,
      logout,
      patchUser,
      isAdmin: user?.role === 'ADMIN',
    }),
    [user, isLoaded, isSignedIn, accountLoading, error, load, logout, patchUser],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
