import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { OG_IMAGE, OG_IMAGE_ALT, PAGES, SITE_ORIGIN } from '../src/data/pageMeta.js'
import organizations from '../src/data/hidalgoNonprofits.json' with { type: 'json' }
import { includeProfileInSitemap, profileRobots } from '../src/data/nonprofits.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const templatePath = join(dist, 'index.html')
const template = readFileSync(templatePath, 'utf8')

const app = readFileSync(join(root, 'src/App.jsx'), 'utf8')
const routes = [...app.matchAll(/<Route\s+path="([^"]+)"/g)].map(match => match[1]).filter(path => path !== '*')
const staticRoutes = routes.filter(path => !path.includes(':'))
const metaPaths = new Set(PAGES.map(page => page.path))
const missing = staticRoutes.filter(path => !metaPaths.has(path))
const extra = [...metaPaths].filter(path => !staticRoutes.includes(path))
if (missing.length || extra.length) {
  throw new Error(`pageMeta.js is out of sync with App.jsx routes. Missing: ${missing.join(', ') || 'none'}. Extra: ${extra.join(', ') || 'none'}.`)
}
if (!routes.includes('/nonprofits/:slug')) {
  throw new Error('App.jsx is missing the /nonprofits/:slug profile route.')
}

function escapeAttr(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
}

function upsertMeta(html, attr, key, content) {
  const tag = content ? `<meta ${attr}="${key}" content="${escapeAttr(content)}" />` : ''
  const pattern = new RegExp(`\\s*<meta ${attr}="${key}" content="[^"]*" />`)
  if (pattern.test(html)) {
    return html.replace(pattern, tag ? `\n    ${tag}` : '')
  }
  if (!tag) return html
  return html.replace('</head>', `    ${tag}\n  </head>`)
}

function stamp(page) {
  const url = `${SITE_ORIGIN}${page.path === '/' ? '/' : page.path}`
  const title = page.title
  const description = page.description
  const ogTitle = page.ogTitle || title
  const ogDescription = page.ogDescription || description
  let html = template
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${escapeAttr(title)}</title>`)
  html = upsertMeta(html, 'name', 'description', description)
  html = upsertMeta(html, 'property', 'og:title', ogTitle)
  html = upsertMeta(html, 'property', 'og:description', ogDescription)
  html = upsertMeta(html, 'property', 'og:url', url)
  html = upsertMeta(html, 'property', 'og:image', OG_IMAGE)
  html = upsertMeta(html, 'property', 'og:image:width', '1200')
  html = upsertMeta(html, 'property', 'og:image:height', '630')
  html = upsertMeta(html, 'property', 'og:image:alt', OG_IMAGE_ALT)
  html = upsertMeta(html, 'property', 'og:type', 'website')
  html = upsertMeta(html, 'name', 'twitter:card', 'summary_large_image')
  html = upsertMeta(html, 'name', 'twitter:title', ogTitle)
  html = upsertMeta(html, 'name', 'twitter:description', ogDescription)
  html = upsertMeta(html, 'name', 'twitter:image', OG_IMAGE)
  html = upsertMeta(html, 'name', 'robots', page.robots || '')
  const canonical = `<link rel="canonical" href="${escapeAttr(url)}" />`
  if (/<link rel="canonical"[^>]*>/.test(html)) {
    html = html.replace(/<link rel="canonical"[^>]*>/, canonical)
  } else {
    html = html.replace('</head>', `    ${canonical}\n  </head>`)
  }
  return html
}

for (const page of PAGES) {
  const html = stamp(page)
  const file = page.path === '/'
    ? join(dist, 'index.html')
    : join(dist, page.path.slice(1), 'index.html')
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, html)
}

const profilePages = organizations.map(org => ({
  path: `/nonprofits/${org.slug}`,
  title: `${org.name} — Hidalgo County Nonprofit Directory`,
  description: `${org.name} in ${org.city}, Hidalgo County. ${org.category}. Texas SOS and IRS status checked ${org.statusCheckedDate || '2026-12-15'}.`,
  robots: profileRobots(org),
  sitemap: includeProfileInSitemap(org),
}))

for (const page of profilePages) {
  const html = stamp(page)
  const file = join(dist, page.path.slice(1), 'index.html')
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, html)
}

const sitemapPages = [...PAGES.filter(page => page.sitemap), ...profilePages.filter(page => page.sitemap)]
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapPages.map(page => `  <url><loc>${SITE_ORIGIN}${page.path === '/' ? '/' : page.path}</loc></url>`).join('\n')}
</urlset>
`
writeFileSync(join(dist, 'sitemap.xml'), sitemap)
writeFileSync(join(root, 'public', 'sitemap.xml'), sitemap)

console.log(`stamped ${PAGES.length} routes, ${profilePages.length} nonprofit profiles and sitemap.xml`)
