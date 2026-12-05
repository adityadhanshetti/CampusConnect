import { useCallback, useEffect, useRef, useState } from 'react'
import { errorMessage } from '../services/api'

/**
 * Runs an async loader and tracks loading and error state.
 * `loader` is re-run when `deps` change. Stale responses are ignored, so quick filter changes never show old results.
 */
export function useAsync(loader, deps = [], { immediate = true } = {}) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(immediate)
  const [error, setError] = useState(null)
  const counter = useRef(0)
  const loaderRef = useRef(loader)
  loaderRef.current = loader

  const run = useCallback(async () => {
    const id = ++counter.current
    setLoading(true)
    setError(null)
    try {
      const result = await loaderRef.current()
      if (id === counter.current) setData(result)
      return result
    } catch (e) {
      if (id === counter.current) setError(errorMessage(e))
      return null
    } finally {
      if (id === counter.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (immediate) run()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return { data, setData, loading, error, reload: run }
}
