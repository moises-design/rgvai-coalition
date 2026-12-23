// Hidalgo County Nonprofit Directory helpers. Search and filters run in the
// browser against the static JSON; nothing is sent to a server.

export const DATA_CHECKED_LABEL = 'Texas SOS & IRS status verified Dec 15, 2026'
export const DATA_CHECKED_DATE = '2026-12-15'
export const PAGE_SIZE = 30

export const PRIORITY_CATEGORIES = [
  'food',
  'housing/homeless',
  'domestic violence',
  'women in need',
  'health',
  'mental health',
  'youth',
  'education',
  'entrepreneurs/small business',
  'seniors',
  'veterans',
  'disability',
  'immigrants/legal aid',
  'animals',
]

export const EMPTY_FILTERS = {
  query: '',
  category: '',
  city: '',
  type: '',
  directService: false,
  includeChurchBooster: false,
  includeInstitutional: false,
  includeStatusReview: false,
}

export const CLAIM_UPDATE_EMAIL = 'hello@rgvaicoalition.com'
export const CLAIM_UPDATE_NOTE = 'Are you on the board or staff of this organization? Nonprofit listing claims and profile updates are coming soon — contact hello@rgvaicoalition.com to request an update.'

// Phase 2 (resident questionnaire) and Phase 3 (listing claims) should reuse
// these helpers. Phase 1 stays a static directory: no intake form, no claim form.

export function needsStatusReview(org) {
  return org?.irsExemptionCurrentlyRevoked === true
}

export function isVerifiedListing(org) {
  return org?.defaultLaunchVisible === true
    && needsStatusReview(org) === false
    && String(org.texasStatus || '').startsWith('Active')
}

export function isDefaultVisible(org) {
  return isVerifiedListing(org)
}

export function isShown(org, filters = EMPTY_FILTERS) {
  if (needsStatusReview(org)) return filters.includeStatusReview === true
  if (isDefaultVisible(org)) return true
  if (filters.includeChurchBooster && org.hiddenGroup === 'church-booster') return true
  if (filters.includeInstitutional && org.hiddenGroup === 'institutional') return true
  return false
}

// Common local short names that are not in the IRS legal name.
const SEARCH_ALIASES = {
  'LA UNION DEL PUEBLO ENTERO': ['LUPE', 'La Union del Pueblo Entero'],
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function fieldMatches(value, needle) {
  const text = String(value || '').toLowerCase()
  if (!text) return false
  // Short acronyms such as LUPE should match whole words, not GUADALUPE.
  if (needle.length <= 4 && !/^\d+$/.test(needle)) {
    return new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(needle)}(?:$|[^a-z0-9])`).test(text)
  }
  return text.includes(needle)
}

export function matchesQuery(org, query) {
  const needle = String(query || '').trim().toLowerCase()
  if (!needle) return true
  const aliases = SEARCH_ALIASES[org.name] || []
  return [org.name, org.city, org.zip, org.category, ...aliases]
    .some(value => fieldMatches(value, needle))
}

export function searchRank(org, query) {
  const needle = String(query || '').trim().toLowerCase()
  if (!needle) return 0
  const aliases = (SEARCH_ALIASES[org.name] || []).map(value => value.toLowerCase())
  if (aliases.some(alias => alias === needle || fieldMatches(alias, needle))) return 0
  if (String(org.name || '').toLowerCase() === needle) return 1
  if (fieldMatches(org.name, needle)) return 2
  return 3
}

export function profileRobots(org) {
  return needsStatusReview(org) ? 'noindex, follow' : ''
}

export function includeProfileInSitemap(org) {
  return !needsStatusReview(org)
}

export function filterOrganizations(organizations, filters = EMPTY_FILTERS) {
  return organizations.filter(org => {
    if (!isShown(org, filters)) return false
    if (filters.category && org.category !== filters.category) return false
    if (filters.city && org.city !== filters.city) return false
    if (filters.type && org.type !== filters.type) return false
    if (filters.directService && org.directService !== true) return false
    return matchesQuery(org, filters.query)
  })
}

export function uniqueSorted(values) {
  return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b))
}

export function categoryOptions(organizations, filters = EMPTY_FILTERS) {
  const present = uniqueSorted(
    organizations.filter(org => isShown(org, filters)).map(org => org.category),
  )
  const priority = PRIORITY_CATEGORIES.filter(category => present.includes(category))
  const rest = present.filter(category => !PRIORITY_CATEGORIES.includes(category))
  return [...priority, ...rest]
}

export function cityOptions(organizations, filters = EMPTY_FILTERS) {
  return uniqueSorted(
    organizations.filter(org => isShown(org, filters)).map(org => org.city),
  )
}

export function typeOptions(organizations, filters = EMPTY_FILTERS) {
  return uniqueSorted(
    organizations.filter(org => isShown(org, filters)).map(org => org.type),
  )
}

export function hasActiveFilters(filters = EMPTY_FILTERS) {
  return Boolean(
    filters.query
    || filters.category
    || filters.city
    || filters.type
    || filters.directService
    || filters.includeChurchBooster
    || filters.includeInstitutional
    || filters.includeStatusReview,
  )
}

export function filtersFromSearch(search) {
  const params = new URLSearchParams(search)
  return {
    query: params.get('q') || '',
    category: params.get('category') || '',
    city: params.get('city') || '',
    type: params.get('type') || '',
    directService: params.get('direct') === '1',
    includeChurchBooster: params.get('churches') === '1',
    includeInstitutional: params.get('institutional') === '1',
    includeStatusReview: params.get('review') === '1',
  }
}

export function searchFromFilters(filters = EMPTY_FILTERS) {
  const params = new URLSearchParams()
  if (filters.query) params.set('q', filters.query)
  if (filters.category) params.set('category', filters.category)
  if (filters.city) params.set('city', filters.city)
  if (filters.type) params.set('type', filters.type)
  if (filters.directService) params.set('direct', '1')
  if (filters.includeChurchBooster) params.set('churches', '1')
  if (filters.includeInstitutional) params.set('institutional', '1')
  if (filters.includeStatusReview) params.set('review', '1')
  const text = params.toString()
  return text ? `?${text}` : ''
}

export function safeHttpUrl(value) {
  try {
    const url = new URL(String(value || '').trim())
    if (url.protocol === 'http:' || url.protocol === 'https:') return url.href
    return ''
  } catch {
    return ''
  }
}

export function telHref(phone) {
  const raw = String(phone || '').trim()
  const digits = raw.replace(/\D/g, '')
  if (digits.length < 10) return ''
  return `tel:${digits}`
}

export function mailtoHref(email) {
  const value = String(email || '').trim()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return ''
  return `mailto:${value}`
}

export function formatRevenue(value) {
  if (!Number.isFinite(value) || value <= 0) return ''
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value)
}

export function formatCategory(category) {
  if (!category) return ''
  return category.replace(/\b\w/g, letter => letter.toUpperCase())
}

export function texasStatusLabel(org) {
  const checked = org.statusCheckedDate || DATA_CHECKED_DATE
  if (needsStatusReview(org)) {
    return `Status needs review (Texas SOS active, checked ${checked}; IRS exemption currently revoked)`
  }
  if (String(org.texasStatus || '').startsWith('Active')) {
    return `Texas status: Active (checked ${checked})`
  }
  return org.texasStatus || 'Texas status unknown'
}

export function statusBadge(org) {
  if (needsStatusReview(org)) {
    return { label: 'Status needs review', tone: 'review' }
  }
  if (isVerifiedListing(org) || String(org.texasStatus || '').startsWith('Active')) {
    return { label: 'Texas Active', tone: 'active' }
  }
  return { label: 'Status needs review', tone: 'review' }
}

export function hasPublicContact(org) {
  const flags = contactFlags(org)
  return flags.website || flags.phone || flags.email || flags.facebook || flags.donate
}

export function isCrisisCategory(org) {
  return org?.category === 'domestic violence'
}

export function findBySlug(organizations, slug) {
  return organizations.find(org => org.slug === slug) || null
}

export function profilePath(org) {
  return `/nonprofits/${org.slug}`
}

export function contactFlags(org) {
  return {
    website: Boolean(safeHttpUrl(org.website)),
    phone: Boolean(telHref(org.phone)),
    email: Boolean(mailtoHref(org.email)),
    facebook: Boolean(safeHttpUrl(org.facebook)),
    donate: Boolean(safeHttpUrl(org.donationUrl)),
  }
}
