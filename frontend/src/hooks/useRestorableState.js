// useState that survives a browser refresh.
//
// The value is kept in sessionStorage against the current browser-history
// entry. So:
//   - Refresh: same entry, the screen comes back as it was.
//   - Back / Forward: that entry's screen comes back too.
//   - A sidebar click or any new navigation: a new entry, so it opens fresh.
//   - Closing the tab forgets everything.
// Values must be plain JSON (strings, numbers, booleans, objects, arrays).
import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { getSessionUser } from '../services/api'

const PREFIX = 'restore:'
const entryKey = () => window.history.state?.key || 'default'

const read = (key) => {
  try {
    const raw = sessionStorage.getItem(key)
    return raw === null ? undefined : JSON.parse(raw)
  } catch {
    return undefined
  }
}

export default function useRestorableState(name, initial) {
  const location = useLocation()
  const user = getSessionUser()?.username || ''
  const key = `${PREFIX}${user}:${location.key}:${location.pathname}:${name}`

  const [value, setValue] = useState(() => {
    const saved = read(key)
    if (saved !== undefined) return saved
    return typeof initial === 'function' ? initial() : initial
  })

  useEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify(value ?? null))
    } catch {
      // storage full or blocked: the screen still works, it just isn't remembered
    }
  }, [key, value])

  // A view closed on the same history entry (not by leaving the page) is
  // forgotten, so opening it again starts fresh.
  const latest = useRef({ key, entry: location.key })
  useEffect(() => {
    latest.current = { key, entry: location.key }
  })
  useEffect(
    () => () => {
      const { key: lastKey, entry } = latest.current
      if (entryKey() === entry) sessionStorage.removeItem(lastKey)
    },
    []
  )

  return [value, setValue]
}
