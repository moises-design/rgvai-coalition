import { useLayoutEffect } from 'react'
import { useLocation } from 'react-router-dom'

// React Router updates the hash without the browser's native scroll, and on a
// full load the target is not in the page until React renders. This scrolls
// to the matching id, below the sticky header, for same-page links, links
// from another page, and a URL opened with a hash.

function headerOffset() {
  const header = document.querySelector('.site-header')
  const height = header ? header.offsetHeight : 60
  return height + 12
}

function scrollToHash(hash) {
  if (!hash || hash === '#') return false
  let id = hash.slice(1)
  try {
    id = decodeURIComponent(id)
  } catch {
    return false
  }
  const el = document.getElementById(id)
  if (!el) return false
  const top = el.getBoundingClientRect().top + window.scrollY - headerOffset()
  const root = document.documentElement
  const previous = root.style.scrollBehavior
  root.style.scrollBehavior = 'auto'
  window.scrollTo(0, Math.max(0, top))
  root.style.scrollBehavior = previous
  return true
}

export default function HashScroll() {
  const { pathname, hash, key } = useLocation()

  useLayoutEffect(() => {
    if (!hash) return undefined
    let cancelled = false
    const run = () => {
      if (!cancelled) scrollToHash(hash)
    }
    run()
    const frame = requestAnimationFrame(run)
    const timer = setTimeout(run, 150)
    window.addEventListener('load', run)
    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
      clearTimeout(timer)
      window.removeEventListener('load', run)
    }
  }, [pathname, hash, key])

  return null
}
