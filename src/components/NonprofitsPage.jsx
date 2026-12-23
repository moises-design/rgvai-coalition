import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import usePageMeta from '../hooks/usePageMeta'
import { metaFor } from '../data/pageMeta'
import organizations from '../data/hidalgoNonprofits.json'
import {
  DATA_CHECKED_LABEL,
  PAGE_SIZE,
  categoryOptions,
  cityOptions,
  contactFlags,
  filterOrganizations,
  filtersFromSearch,
  formatCategory,
  hasActiveFilters,
  profilePath,
  searchFromFilters,
  searchRank,
  statusBadge,
  typeOptions,
} from '../data/nonprofits'
import SiteHeader from './SiteHeader'
import SiteFooter from './SiteFooter'
import '../nonprofits.css'

function contactSummary(org) {
  const flags = contactFlags(org)
  const labels = []
  if (flags.website) labels.push('Website')
  if (flags.phone) labels.push('Phone')
  if (flags.email) labels.push('Email')
  if (flags.facebook) labels.push('Facebook')
  if (flags.donate) labels.push('Donate')
  return labels
}

export default function NonprofitsPage() {
  const [params, setParams] = useSearchParams()
  const filters = useMemo(() => filtersFromSearch(params.toString()), [params])
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const [filtersOpen, setFiltersOpen] = useState(false)

  usePageMeta(metaFor('/nonprofits'))

  const results = useMemo(
    () => filterOrganizations(organizations, filters).sort((a, b) => {
      const rank = searchRank(a, filters.query) - searchRank(b, filters.query)
      return rank !== 0 ? rank : a.name.localeCompare(b.name)
    }),
    [filters],
  )
  const categories = useMemo(() => categoryOptions(organizations, filters), [filters])
  const cities = useMemo(() => cityOptions(organizations, filters), [filters])
  const types = useMemo(() => typeOptions(organizations, filters), [filters])
  const shown = results.slice(0, visibleCount)

  function update(next) {
    const search = searchFromFilters({ ...filters, ...next })
    setVisibleCount(PAGE_SIZE)
    setParams(search ? new URLSearchParams(search.slice(1)) : {}, { replace: true })
  }

  function clearFilters() {
    setVisibleCount(PAGE_SIZE)
    setParams({}, { replace: true })
  }

  const chips = [
    filters.query && { key: 'query', label: `Search: ${filters.query}` },
    filters.category && { key: 'category', label: formatCategory(filters.category) },
    filters.city && { key: 'city', label: filters.city },
    filters.type && { key: 'type', label: filters.type },
    filters.directService && { key: 'directService', label: 'Direct service' },
    filters.includeChurchBooster && { key: 'includeChurchBooster', label: 'Churches & booster clubs' },
    filters.includeInstitutional && { key: 'includeInstitutional', label: 'Schools, hospitals & institutional orgs' },
    filters.includeStatusReview && { key: 'includeStatusReview', label: 'Status needs review' },
  ].filter(Boolean)

  return (
    <div className="page">
      <SiteHeader />

      <main className="dl-main np-main">
        <section className="dl-hero np-hero">
          <div className="event-badge">Hidalgo County</div>
          <h1 className="dl-hero-title">Nonprofit Directory</h1>
          <p className="dl-hero-subtitle">
            Search active Texas nonprofits in Hidalgo County. Open a listing to see who they serve,
            how to reach them, and their public Texas and IRS status.
          </p>
        </section>

        <p className="np-crosslink">
          Need AI training for a nonprofit team?
          {' '}
          <Link to="/ai-for-nonprofits">Open the AI for Nonprofits workshop</Link>
        </p>

        <aside className="np-banner" aria-label="Texas 211">
          <strong>Not sure where to start?</strong>
          <span>Call 211 for free local help in English or Español.</span>
          <a href="tel:211">Call 211</a>
        </aside>

        <p className="np-freshness">{DATA_CHECKED_LABEL}</p>

        <form className="np-toolbar" onSubmit={event => event.preventDefault()}>
          <label className="afh-sr-only" htmlFor="np-search">Search organizations</label>
          <input
            id="np-search"
            className="np-search"
            type="search"
            placeholder="Search by name, city, ZIP, or category"
            value={filters.query}
            onChange={event => update({ query: event.target.value })}
          />

          <button
            type="button"
            className="np-filters-toggle"
            aria-expanded={filtersOpen}
            aria-controls="np-filter-block"
            onClick={() => setFiltersOpen(open => !open)}
          >
            {filtersOpen ? 'Hide filters' : 'Filters'}
          </button>

          <div id="np-filter-block" className={`np-filter-block${filtersOpen ? ' is-open' : ''}`}>
            <div className="np-filters">
            <label>
              <span className="afh-sr-only">Category</span>
              <select className="np-select" value={filters.category} onChange={event => update({ category: event.target.value })}>
                <option value="">All categories</option>
                {categories.map(category => (
                  <option key={category} value={category}>{formatCategory(category)}</option>
                ))}
              </select>
            </label>
            <label>
              <span className="afh-sr-only">City</span>
              <select className="np-select" value={filters.city} onChange={event => update({ city: event.target.value })}>
                <option value="">All cities</option>
                {cities.map(city => (
                  <option key={city} value={city}>{city}</option>
                ))}
              </select>
            </label>
            <label>
              <span className="afh-sr-only">Organization type</span>
              <select className="np-select" value={filters.type} onChange={event => update({ type: event.target.value })}>
                <option value="">All types</option>
                {types.map(type => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </label>
            </div>

            <div className="np-toggles">
            <label className="np-toggle">
              <input
                type="checkbox"
                checked={filters.directService}
                onChange={event => update({ directService: event.target.checked })}
              />
              Direct-service organizations only
            </label>
            <label className="np-toggle">
              <input
                type="checkbox"
                checked={filters.includeChurchBooster}
                onChange={event => update({ includeChurchBooster: event.target.checked })}
              />
              Include churches & booster clubs
            </label>
            <label className="np-toggle">
              <input
                type="checkbox"
                checked={filters.includeInstitutional}
                onChange={event => update({ includeInstitutional: event.target.checked })}
              />
              Include schools, hospitals & institutional orgs
            </label>
            <label className="np-toggle">
              <input
                type="checkbox"
                checked={filters.includeStatusReview}
                onChange={event => update({ includeStatusReview: event.target.checked })}
              />
              Include listings whose status needs review
            </label>
            </div>
          </div>
        </form>

        <div className="np-status-row">
          <p className="np-count" aria-live="polite">
            {results.length} {results.length === 1 ? 'organization' : 'organizations'}
          </p>
          {hasActiveFilters(filters) && (
            <div className="np-active">
              {chips.map(chip => (
                <span key={chip.key} className="np-chip">{chip.label}</span>
              ))}
              <button type="button" className="np-clear" onClick={clearFilters}>Clear filters</button>
            </div>
          )}
        </div>

        {shown.length === 0 ? (
          <p className="np-empty">No organizations match these filters. Clear filters or try a broader search.</p>
        ) : (
          <div className="np-grid">
            {shown.map(org => {
              const contacts = contactSummary(org)
              const badge = statusBadge(org)
              return (
                <Link key={org.slug} to={`${profilePath(org)}${searchFromFilters(filters)}`} className="np-card">
                  <div className="np-badges">
                    <span className="np-badge">{formatCategory(org.category)}</span>
                    <span className={`np-badge${badge.tone === 'active' ? ' np-badge-active' : ' np-badge-review'}`}>{badge.label}</span>
                  </div>
                  <h2 className="np-card-name">{org.name}</h2>
                  <p className="np-card-meta">{org.city}{org.zip ? ` · ${org.zip}` : ''}</p>
                  <p className="np-card-meta">{org.type}{org.directService ? ' · Direct service' : ''}</p>
                  {contacts.length > 0 && (
                    <p className="np-contacts">{contacts.join(' · ')}</p>
                  )}
                </Link>
              )
            })}
          </div>
        )}

        {visibleCount < results.length && (
          <div className="np-more">
            <button type="button" className="cta-btn-secondary" onClick={() => setVisibleCount(count => count + PAGE_SIZE)}>
              Load more
            </button>
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  )
}
