import { useEffect, useState } from 'react'
import { platformApi } from '../services/endpoints'

let cache = null
let inflight = null

/** Categories managed by admins, cached for the whole session. */
export function useSkills() {
  const [skills, setSkills] = useState(cache || [])
  const [loading, setLoading] = useState(!cache)

  useEffect(() => {
    if (cache) return
    inflight = inflight || platformApi.skills().finally(() => (inflight = null))
    let alive = true
    inflight
      .then((list) => {
        cache = list
        if (alive) setSkills(list)
      })
      .catch(() => {})
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [])

  const names = (type) => skills.filter((s) => s.type === type).map((s) => s.name)
  return {
    loading,
    technical: names('TECHNICAL'),
    nonTechnical: names('NON_TECHNICAL'),
    discussion: names('DISCUSSION_CATEGORY'),
    interests: [...names('TECHNICAL'), ...names('NON_TECHNICAL')],
  }
}

export function clearSkillsCache() {
  cache = null
}
