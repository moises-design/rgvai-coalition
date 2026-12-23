import { KNOWN_PATHS } from './src/data/pageMeta.js'
import { NONPROFIT_SLUGS } from './src/data/nonprofitSlugs.js'

const known = new Set(KNOWN_PATHS)
const nonprofitSlugs = new Set(NONPROFIT_SLUGS)

export function isNonprofitProfilePath(pathname) {
  const match = /^\/nonprofits\/([^/]+)$/.exec(pathname)
  return Boolean(match && nonprofitSlugs.has(match[1]))
}

// Real files under these prefixes, plus the named files at the site root.
// Anything else with a dot (for example /wp-login.php or /foo.pdf) is not a page.
const STATIC_PREFIXES = [
  '/assets/',
  '/ai-for-healthcare/',
  '/ai-for-small-business/',
  '/ai-for-nonprofits/',
  '/learn/',
  '/founder/',
  '/workshop-events/',
]

const ROOT_FILES = new Set([
  '/robots.txt',
  '/sitemap.xml',
  '/favicon.svg',
  '/favicon.ico',
  '/apple-touch-icon.png',
  '/og-image.png',
  '/rgvai-community-logo.webp',
  '/rgvai-community-logo-light.png',
  '/rgvai-logo.png',
  '/hidalgo-county-courthouse.webp',
  '/host-a-workshop.pdf',
  '/icon-512.svg',
  '/icons.svg',
  '/404.html',
])

export function isStaticAsset(pathname) {
  if (ROOT_FILES.has(pathname)) return true
  return STATIC_PREFIXES.some(prefix => pathname.startsWith(prefix))
}

export const config = {
  matcher: ['/((?!api/).*)'],
}

function notFound() {
  return new Response(null, {
    status: 404,
    headers: {
      'x-middleware-rewrite': '/404.html',
      'x-robots-tag': 'noindex',
    },
  })
}

export default function middleware(request) {
  const url = new URL(request.url)
  const { pathname } = url

  if (pathname.includes('.')) {
    if (isStaticAsset(pathname)) return
    return notFound()
  }

  const path = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
  if (known.has(path) || isNonprofitProfilePath(path)) {
    if (path !== pathname) {
      url.pathname = path
      return Response.redirect(url, 308)
    }
    return
  }

  return notFound()
}
