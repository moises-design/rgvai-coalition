import { KNOWN_PATHS } from './src/data/pageMeta.js'

const known = new Set(KNOWN_PATHS)

export const config = {
  matcher: ['/((?!api/).*)'],
}

export default function middleware(request) {
  const url = new URL(request.url)
  const { pathname } = url
  if (pathname.includes('.')) return

  const path = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
  if (known.has(path)) {
    if (path !== pathname) {
      url.pathname = path
      return Response.redirect(url, 308)
    }
    return
  }

  return new Response(null, {
    status: 404,
    headers: {
      'x-middleware-rewrite': '/404.html',
      'x-robots-tag': 'noindex',
    },
  })
}
