import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

/** New page, new scroll position. Hash links are left alone. */
export default function ScrollToTop() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0)
  }, [pathname, hash])
  return null
}
