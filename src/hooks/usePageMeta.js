import { useEffect } from 'react'
import { OG_IMAGE, OG_IMAGE_ALT, SITE_ORIGIN } from '../data/pageMeta'

function setMeta(attr, key, content) {
  let el = document.querySelector(`meta[${attr}="${key}"]`)
  if (!content) {
    if (el) el.remove()
    return
  }
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function setCanonical(href) {
  let el = document.querySelector('link[rel="canonical"]')
  if (!el) {
    el = document.createElement('link')
    el.setAttribute('rel', 'canonical')
    document.head.appendChild(el)
  }
  el.setAttribute('href', href)
}

export default function usePageMeta({ title, description, ogTitle, ogDescription, path = '/', robots = '' }) {
  useEffect(() => {
    const prevTitle = document.title
    const url = `${SITE_ORIGIN}${path === '/' ? '/' : path}`
    document.title = title
    setMeta('name', 'description', description)
    setMeta('property', 'og:title', ogTitle || title)
    setMeta('property', 'og:description', ogDescription || description)
    setMeta('property', 'og:url', url)
    setMeta('property', 'og:image', OG_IMAGE)
    setMeta('property', 'og:image:alt', OG_IMAGE_ALT)
    setMeta('name', 'twitter:card', 'summary_large_image')
    setMeta('name', 'twitter:title', ogTitle || title)
    setMeta('name', 'twitter:description', ogDescription || description)
    setMeta('name', 'twitter:image', OG_IMAGE)
    setMeta('name', 'robots', robots)
    setCanonical(url)

    return () => {
      document.title = prevTitle
    }
  }, [title, description, ogTitle, ogDescription, path, robots])
}
