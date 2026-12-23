// Titles and descriptions stamped into each route's HTML at build time
// (scripts/stamp-html-meta.mjs) and applied in the browser by usePageMeta.
// Crawlers read the HTML, so a change here has to ship in both places.
// Add a public page to this list in the same change as its route.

export const SITE_ORIGIN = 'https://rgvaicoalition.com'

export const OG_IMAGE_PATH = '/og-image.png'
export const OG_IMAGE = `${SITE_ORIGIN}${OG_IMAGE_PATH}?v=3`
export const OG_IMAGE_ALT = 'RGV AI Coalition logo on a light background. AI the Valley can trust.'

export const PAGES = [
  {
    path: '/',
    title: 'RGV AI Coalition: AI the Valley can trust',
    description: 'AI the Valley can trust. The Rio Grande Valley\'s AI community. Learn AI in plain language, use it responsibly, and build with it alongside your neighbors.',
    sitemap: true,
  },
  {
    path: '/workshops',
    title: 'Hands-on AI Workshops — RGV AI Coalition',
    description: 'Hands-on AI workshops for clinics, small businesses, nonprofits, educators and local government in the Rio Grande Valley. Laptops out, real tasks, prompts to take home.',
    sitemap: true,
  },
  {
    path: '/ai-for-healthcare',
    title: 'AI Front Desk Automation for Healthcare — RGV AI Coalition',
    description: 'Follow along with the AI Front Desk Automation for Healthcare workshop: the slides, four hands-on prompts ready to copy, and take-home front desk scripts.',
    sitemap: true,
  },
  {
    path: '/ai-for-small-business',
    title: 'AI for Small Business — RGV AI Coalition',
    description: 'Follow along with the AI for Small Business workshop: the slides and four hands-on prompts ready to copy, for reviews, social posts, quote follow-ups and more.',
    sitemap: true,
  },
  {
    path: '/ai-for-nonprofits',
    title: 'AI for Nonprofits — RGV AI Coalition',
    description: 'Follow along with the AI for Nonprofits workshop: the slides and four hands-on prompts ready to copy, for grant writing, volunteer schedules, donor thank-yous and more.',
    sitemap: true,
  },
  {
    path: '/nonprofits',
    title: 'Hidalgo County Nonprofit Directory — RGV AI Coalition',
    description: 'Search active Texas nonprofits in Hidalgo County by name, city, ZIP or category. Open a listing for contact details, Texas SOS status and IRS information.',
    sitemap: true,
  },
  {
    path: '/digital-literacy',
    title: 'Digital Literacy & AI Access — RGV AI Coalition',
    description: 'RGV AI Coalition helps Rio Grande Valley residents, nonprofits, small businesses, educators, and local leaders build digital and AI skills through workshops, training, and community partnerships.',
    ogDescription: 'Workshops, training, and partnerships to help the Rio Grande Valley build digital and AI skills for students, businesses, nonprofits, educators, and community organizations.',
    sitemap: true,
  },
  {
    path: '/learn',
    title: 'Learn or teach — RGV AI Coalition',
    description: 'Tell the RGV AI Coalition what you want to learn about AI and what you could teach. No account needed.',
    ogTitle: 'What do you want to learn about AI?',
    sitemap: true,
  },
  {
    path: '/showcase',
    title: 'Built in the Valley — RGV AI Coalition',
    description: 'Projects built with AI by people in the Rio Grande Valley. Share yours, no account needed.',
    ogTitle: 'Built in the Valley, with AI',
    sitemap: true,
  },
  {
    path: '/support',
    title: 'Support — RGV AI Coalition',
    description: 'Sponsor a workshop, host a session or teach. How to support free, hands-on AI learning in the Rio Grande Valley.',
    ogTitle: 'Support hands-on AI learning in the Valley',
    sitemap: true,
  },
  {
    path: '/privacy',
    title: 'Privacy Policy — RGV AI Coalition',
    description: 'What information the RGV AI Coalition website collects, why, which services handle it, and how to ask us to change or delete it.',
    sitemap: true,
  },
  {
    path: '/unsubscribe',
    title: 'Email preferences — RGV AI Coalition',
    description: 'Stop or restart reminder emails from the RGV AI Coalition.',
    robots: 'noindex',
  },
  {
    path: '/member',
    title: 'Member portal — RGV AI Coalition',
    description: 'Member sign-in for the RGV AI Coalition.',
    robots: 'noindex',
  },
  {
    path: '/admin',
    title: 'Admin — RGV AI Coalition',
    description: 'RGV AI Coalition admin sign-in.',
    robots: 'noindex',
  },
  {
    path: '/superadmin',
    title: 'Super admin — RGV AI Coalition',
    description: 'RGV AI Coalition super admin sign-in.',
    robots: 'noindex',
  },
]

const byPath = new Map(PAGES.map(page => [page.path, page]))

export function metaFor(path) {
  const page = byPath.get(path)
  if (!page) throw new Error(`No page meta for ${path}`)
  return {
    title: page.title,
    description: page.description,
    ogTitle: page.ogTitle || page.title,
    ogDescription: page.ogDescription || page.description,
    path: page.path,
    robots: page.robots || '',
  }
}

export const KNOWN_PATHS = PAGES.map(page => page.path)
