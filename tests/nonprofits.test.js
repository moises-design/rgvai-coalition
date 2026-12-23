import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import organizations from '../src/data/hidalgoNonprofits.json' with { type: 'json' }
import { NONPROFIT_SLUGS } from '../src/data/nonprofitSlugs.js'
import { makeSlug } from '../src/data/nonprofitSlug.js'
import {
  EMPTY_FILTERS,
  filterOrganizations,
  formatRevenue,
  hasPublicContact,
  isCrisisCategory,
  isVerifiedListing,
  mailtoHref,
  needsStatusReview,
  includeProfileInSitemap,
  profileRobots,
  safeHttpUrl,
  statusBadge,
  telHref,
} from '../src/data/nonprofits.js'
import { isNonprofitProfilePath } from '../middleware.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const INTERNAL = ['type before Phase 0', 'category before Phase 0', 'type review note']

describe('nonprofit dataset integrity', () => {
  it('keeps every launch-active row and drops internal cleanup columns', () => {
    const csv = readFileSync(join(root, 'data/hidalgo_nonprofits_launch_active.csv'), 'utf8')
    const csvRows = csv.trim().split('\n').length - 1
    assert.equal(organizations.length, 1281)
    assert.equal(csvRows, 1281)
    assert.equal(new Set(organizations.map(org => org.ein)).size, 1281)
    for (const org of organizations) {
      for (const column of INTERNAL) {
        assert.equal(column in org, false)
      }
      assert.equal('sourceNotes' in org, false)
    }
  })

  it('uses unique URL-safe slugs based on name and EIN', () => {
    const slugs = organizations.map(org => org.slug)
    assert.equal(new Set(slugs).size, organizations.length)
    assert.deepEqual(slugs, NONPROFIT_SLUGS)
    for (const org of organizations) {
      assert.equal(org.slug, makeSlug(org.name, org.ein))
      assert.match(org.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    }
  })
})

describe('default launch visibility', () => {
  it('shows only verified default-visible organizations until the opt-in toggles are on', () => {
    const defaults = filterOrganizations(organizations, EMPTY_FILTERS)
    assert.equal(defaults.length, 717)
    assert.equal(defaults.every(org => org.defaultLaunchVisible === true), true)
    assert.equal(defaults.every(org => isVerifiedListing(org)), true)
    assert.equal(defaults.some(org => org.hiddenGroup === 'church-booster'), false)
    assert.equal(defaults.some(org => org.hiddenGroup === 'institutional'), false)
    assert.equal(defaults.some(org => needsStatusReview(org)), false)
  })

  it('includes churches and booster clubs only when that toggle is on', () => {
    const withChurches = filterOrganizations(organizations, {
      ...EMPTY_FILTERS,
      includeChurchBooster: true,
    })
    assert.equal(withChurches.length, 717 + 475)
    assert.equal(withChurches.filter(org => org.hiddenGroup === 'church-booster').length, 475)
    assert.equal(withChurches.some(org => org.hiddenGroup === 'institutional'), false)
  })

  it('includes schools, hospitals and institutional orgs only when that toggle is on', () => {
    const withInstitutional = filterOrganizations(organizations, {
      ...EMPTY_FILTERS,
      includeInstitutional: true,
    })
    assert.equal(withInstitutional.length, 717 + 77)
    assert.equal(withInstitutional.filter(org => org.hiddenGroup === 'institutional').length, 77)
    assert.equal(withInstitutional.some(org => org.hiddenGroup === 'church-booster'), false)
  })

  it('can show every kept row when the opt-in toggles are on', () => {
    const all = filterOrganizations(organizations, {
      ...EMPTY_FILTERS,
      includeChurchBooster: true,
      includeInstitutional: true,
      includeStatusReview: true,
    })
    assert.equal(all.length, 1281)
  })
})

describe('IRS exemption currently revoked', () => {
  it('never shows a revoked IRS exemption as verified in the default view', () => {
    const revoked = organizations.filter(org => org.irsExemptionCurrentlyRevoked === true)
    assert.equal(revoked.length, 12)
    const defaults = filterOrganizations(organizations, EMPTY_FILTERS)
    for (const org of revoked) {
      assert.equal(needsStatusReview(org), true)
      assert.equal(isVerifiedListing(org), false)
      assert.equal(statusBadge(org).label, 'Status needs review')
      assert.equal(statusBadge(org).tone, 'review')
      assert.equal(defaults.some(row => row.slug === org.slug), false)
    }
    assert.equal(defaults.some(org => org.irsExemptionCurrentlyRevoked === true), false)
    assert.equal(defaults.every(org => statusBadge(org).label !== 'Status needs review'), true)
  })

  it('shows revoked listings only behind the status-review opt-in, still unbadged as verified', () => {
    const reviewed = filterOrganizations(organizations, {
      ...EMPTY_FILTERS,
      includeStatusReview: true,
    })
    const revoked = reviewed.filter(org => needsStatusReview(org))
    assert.equal(revoked.length, 12)
    assert.equal(revoked.every(org => isVerifiedListing(org) === false), true)
    assert.equal(revoked.every(org => statusBadge(org).tone !== 'active'), true)
  })

  it('keeps revoked profiles reachable but out of search indexing and the sitemap', () => {
    const revoked = organizations.filter(org => org.irsExemptionCurrentlyRevoked === true)
    assert.equal(revoked.length, 12)
    for (const org of revoked) {
      assert.equal(profileRobots(org), 'noindex, follow')
      assert.equal(includeProfileInSitemap(org), false)
      assert.equal(isNonprofitProfilePath(`/nonprofits/${org.slug}`), true)
    }
    const verified = organizations.find(org => org.defaultLaunchVisible && !org.irsExemptionCurrentlyRevoked)
    assert.equal(profileRobots(verified), '')
    assert.equal(includeProfileInSitemap(verified), true)
  })
})

describe('local community listings in the default view', () => {
  it('keeps named community nonprofits and chambers visible by default when they are in the CSV', () => {
    const defaults = filterOrganizations(organizations, EMPTY_FILTERS)
    const names = [
      'TRUCHA',
      'LA UNION DEL PUEBLO ENTERO',
      'COMMUNITIES IN SCHOOLS OF HIDALGO-WILLACY COUNTIES INC',
      'MCALLEN CHAMBER OF COMMERCE INC',
      'RGV HISPANIC CHAMBER OF COMMERCE',
    ]
    for (const name of names) {
      assert.equal(defaults.some(org => org.name === name), true, `${name} should be in the default view`)
    }
    const lupe = filterOrganizations(organizations, { ...EMPTY_FILTERS, query: 'LUPE' })
    assert.equal(lupe.some(org => org.name === 'LA UNION DEL PUEBLO ENTERO'), true)
    assert.equal(lupe.some(org => /guadalupe/i.test(org.name)), false)
    assert.equal(organizations.some(org => /hispanic women.?s network/i.test(org.name) || /hwnt/i.test(org.name)), false)
  })
})

describe('search and filters', () => {
  it('searches name, city, ZIP and category inside the current visibility set', () => {
    const byName = filterOrganizations(organizations, { ...EMPTY_FILTERS, query: 'Women Together' })
    assert.equal(byName.length, 1)
    assert.equal(byName[0].category, 'domestic violence')

    const byZip = filterOrganizations(organizations, { ...EMPTY_FILTERS, query: '78501' })
    assert.ok(byZip.length > 0)
    assert.equal(byZip.every(org => org.zip === '78501' || org.name.includes('78501') || org.city.includes('78501') || org.category.includes('78501')), true)

    const hiddenChurch = organizations.find(org => org.hiddenGroup === 'church-booster')
    const hiddenSearch = filterOrganizations(organizations, { ...EMPTY_FILTERS, query: hiddenChurch.name })
    assert.equal(hiddenSearch.length, 0)
    const shownSearch = filterOrganizations(organizations, {
      ...EMPTY_FILTERS,
      query: hiddenChurch.name,
      includeChurchBooster: true,
    })
    assert.equal(shownSearch.some(org => org.slug === hiddenChurch.slug), true)
  })

  it('filters by category, city, type and direct service', () => {
    const food = filterOrganizations(organizations, { ...EMPTY_FILTERS, category: 'food' })
    assert.ok(food.length > 0)
    assert.equal(food.every(org => org.category === 'food'), true)

    const edinburg = filterOrganizations(organizations, { ...EMPTY_FILTERS, city: 'Edinburg' })
    assert.ok(edinburg.length > 0)
    assert.equal(edinburg.every(org => org.city === 'Edinburg'), true)

    const chambers = filterOrganizations(organizations, {
      ...EMPTY_FILTERS,
      type: 'chamber/business or professional association',
    })
    assert.ok(chambers.length > 0)
    assert.equal(chambers.every(org => org.type === 'chamber/business or professional association'), true)

    const direct = filterOrganizations(organizations, { ...EMPTY_FILTERS, directService: true })
    assert.ok(direct.length > 0)
    assert.equal(direct.every(org => org.directService === true), true)
    assert.ok(direct.length < 717)
  })
})

describe('safe contact links and formatting', () => {
  it('allows only http and https URLs', () => {
    assert.equal(safeHttpUrl('https://accessclinics.org'), 'https://accessclinics.org/')
    assert.equal(safeHttpUrl('http://example.org/donate'), 'http://example.org/donate')
    assert.equal(safeHttpUrl('javascript:alert(1)'), '')
    assert.equal(safeHttpUrl('data:text/html,hi'), '')
    assert.equal(safeHttpUrl('not a url'), '')
    assert.equal(safeHttpUrl(''), '')
  })

  it('builds tel and mailto links only from usable values', () => {
    assert.equal(telHref('(956) 688-3700'), 'tel:9566883700')
    assert.equal(telHref('123'), '')
    assert.equal(mailtoHref('info@accessclinics.org'), 'mailto:info@accessclinics.org')
    assert.equal(mailtoHref('javascript:alert(1)'), '')
    assert.equal(mailtoHref('not-an-email'), '')
  })

  it('formats revenue only when it is present and greater than zero', () => {
    assert.equal(formatRevenue(10590419), '$10,590,419')
    assert.equal(formatRevenue(0), '')
    assert.equal(formatRevenue(null), '')
    assert.equal(formatRevenue(undefined), '')
  })

  it('treats missing contact fields as absent rather than as buttons', () => {
    const bare = organizations.find(org => !hasPublicContact(org))
    assert.ok(bare)
    assert.equal(hasPublicContact(bare), false)
    assert.equal(safeHttpUrl(bare.website), '')
    assert.equal(telHref(bare.phone), '')
    assert.equal(mailtoHref(bare.email), '')
  })

  it('flags the domestic violence listing as a crisis category', () => {
    const crisis = organizations.find(org => org.category === 'domestic violence')
    assert.equal(isCrisisCategory(crisis), true)
    assert.equal(isCrisisCategory(organizations[0]), organizations[0].category === 'domestic violence')
  })
})

describe('nonprofit profile routes', () => {
  it('treats known slugs as real pages and unknown slugs as missing', () => {
    assert.equal(isNonprofitProfilePath('/nonprofits/women-together-foundation-inc-742007536'), true)
    assert.equal(isNonprofitProfilePath('/nonprofits/not-a-real-org'), false)
    assert.equal(isNonprofitProfilePath('/nonprofits'), false)
  })
})
