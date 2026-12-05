import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { notificationApi } from '../services/endpoints'
import { subscribe } from '../services/socket'
import { useAuth } from './AuthContext'
import { useToast } from './ToastContext'

const NotificationContext = createContext(null)

/** Keeps the unread badge in sync and shows live notifications pushed over the WebSocket. */
export function NotificationProvider({ children }) {
  const { user } = useAuth()
  const toast = useToast()
  const [unread, setUnread] = useState(0)
  const [lastPushed, setLastPushed] = useState(null)

  const refresh = useCallback(() => {
    notificationApi
      .unread()
      .then((r) => setUnread(r.count))
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!user) {
      setUnread(0)
      return
    }
    refresh()
    const off = subscribe('/user/queue/notifications', (n) => {
      setUnread((c) => c + 1)
      setLastPushed(n)
      toast.info(n.message, n.title)
    })
    return off
  }, [user, refresh, toast])

  const value = useMemo(() => ({ unread, setUnread, refresh, lastPushed }), [unread, refresh, lastPushed])
  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>
}

export function useNotifications() {
  const ctx = useContext(NotificationContext)
  if (!ctx) throw new Error('useNotifications must be used inside NotificationProvider')
  return ctx
}
