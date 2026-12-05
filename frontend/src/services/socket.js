import { Client } from '@stomp/stompjs'
import { API_URL } from './api'

/**
 * One shared STOMP connection for notifications and workspace chat.
 * Subscriptions made before the socket is ready are remembered and attached once it connects,
 * and they are restored automatically after a reconnect.
 */
let client = null
let connected = false
const subscriptions = new Map() // id -> { destination, handler, live }
const statusListeners = new Set()
let nextId = 1

const wsUrl = () => API_URL.replace(/^http/, 'ws') + '/ws'

function setConnected(value) {
  connected = value
  statusListeners.forEach((fn) => fn(value))
}

function attach(id, sub) {
  if (!client || !connected) return
  sub.live = client.subscribe(sub.destination, (frame) => {
    try {
      sub.handler(JSON.parse(frame.body))
    } catch {
      sub.handler(frame.body)
    }
  })
}

/** `getToken` returns a fresh Clerk token. It is asked again on every (re)connect because the tokens are short-lived. */
export function connectSocket(getToken) {
  if (client) return
  client = new Client({
    brokerURL: wsUrl(),
    beforeConnect: async () => {
      const token = await getToken()
      client.connectHeaders = { Authorization: `Bearer ${token}` }
    },
    reconnectDelay: 4000,
    heartbeatIncoming: 10000,
    heartbeatOutgoing: 10000,
    onConnect: () => {
      setConnected(true)
      subscriptions.forEach((sub, id) => attach(id, sub))
    },
    onWebSocketClose: () => setConnected(false),
    onStompError: () => setConnected(false),
  })
  client.activate()
}

export function disconnectSocket() {
  if (client) {
    client.deactivate()
    client = null
  }
  subscriptions.clear()
  setConnected(false)
}

/** Returns a function that cancels the subscription. */
export function subscribe(destination, handler) {
  const id = nextId++
  const sub = { destination, handler, live: null }
  subscriptions.set(id, sub)
  attach(id, sub)
  return () => {
    subscriptions.delete(id)
    try {
      sub.live?.unsubscribe()
    } catch {
      /* the connection may already be gone */
    }
  }
}

/** True when the message was handed to the socket; false means the caller should use the REST fallback. */
export function publish(destination, body) {
  if (!client || !connected) return false
  client.publish({ destination, body: JSON.stringify(body) })
  return true
}

export function onSocketStatus(fn) {
  statusListeners.add(fn)
  fn(connected)
  return () => statusListeners.delete(fn)
}
