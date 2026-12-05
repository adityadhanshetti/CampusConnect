import axios from 'axios'

export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8080').replace(/\/$/, '')
const api = axios.create({ baseURL: `${API_URL}/api`, timeout: 20000 })

// Clerk issues short-lived session tokens, so each request asks Clerk for the current one.
let tokenGetter = async () => null
export function setTokenGetter(fn) {
  tokenGetter = fn
}

api.interceptors.request.use(async (config) => {
  const token = await tokenGetter()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

/** Every endpoint answers { success, message, data }. This returns data. */
export const unwrap = (promise) => promise.then((res) => res.data.data)

/** Same, but also returns the server's message for toasts. */
export const unwrapWithMessage = (promise) =>
  promise.then((res) => ({ data: res.data.data, message: res.data.message }))

/** Turns any failure into text a student can act on. */
export function errorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (error?.code === 'ECONNABORTED') return 'The server took too long to answer. Please try again.'
  if (!error?.response) return 'Cannot reach the server. Check that the backend is running.'
  // A bare 401 (no specific reason from the API) means the token expired; login failures carry their own message.
  if (error.response.status === 401 && (!error.response.data?.message || /^unauthori[sz]ed/i.test(error.response.data.message)))
    return 'Your session has ended. Please sign in again.'
  const body = error.response.data
  if (body?.data && typeof body.data === 'object') {
    const first = Object.values(body.data)[0]
    if (typeof first === 'string') return first
  }
  return body?.message || fallback
}

/** Field level errors from validation, as { fieldName: message }. */
export function fieldErrors(error) {
  const data = error?.response?.data?.data
  return data && typeof data === 'object' && !Array.isArray(data) ? data : {}
}

export default api
