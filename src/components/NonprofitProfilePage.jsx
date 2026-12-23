import { Link, useParams, useSearchParams } from 'react-router-dom'
import usePageMeta from '../hooks/usePageMeta'
import { SITE_ORIGIN } from '../data/pageMeta'
import organizations from '../data/hidalgoNonprofits.json'
import {
  CLAIM_UPDATE_EMAIL,
  CLAIM_UPDATE_NOTE,
  findBySlug,
  formatCategory,
  formatRevenue,
  hasPublicContact,
  isCrisisCategory,
  mailtoHref,
  needsStatusReview,
  profilePath,
  profileRobots,
  safeHttpUrl,
  searchFromFilters,
  filtersFromSearch,
  statusBadge,
  telHref,
  texasStatusLabel,
} from '../data/nonprofits'
import SiteHeader from './SiteHeader'
import SiteFooter from './SiteFooter'
import '../nonprofits.css'

function ActionLink({ href, children, external = false }) {
  if (!href) return null
  return (
    <a
      className="cta-btn-secondary"
      href={href}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {children}
    </a>
  )
}

export default function NonprofitProfilePage() {
  const { slug } = useParams()
  const [params] = useSearchParams()
  const org = findBySlug(organizations, slug)
  const directoryHref = `/nonprofits${searchFromFilters(filtersFromSearch(params.toString()))}`

  usePageMeta(org ? {
    title: `${org.name} — Hidalgo County Nonprofit Directory`,
    description: `${org.name} in ${org.city}, Hidalgo County. Category: ${formatCategory(org.category)}. Texas status checked ${org.statusCheckedDate || '2026-12-15'}.`,
    ogTitle: org.name,
    path: profilePath(org),
    robots: profileRobots(org),
  } : {
    title: 'Page not found — RGV AI Coalition',
    description: 'That page is not on the RGV AI Coalition site.',
    path: '/404',
    robots: 'noindex',
  })

  if (!org) {
    return (
      <div className="page">
        <SiteHeader />
        <main className="dl-main np-main np-profile">
          <Link to="/nonprofits" className="np-back">← Back to the directory</Link>
          <h1 className="np-profile-title">Organization not found</h1>
          <p className="dl-hero-subtitle">That listing is not in the Hidalgo County Nonprofit Directory.</p>
        </main>
        <SiteFooter />
      </div>
    )
  }

  const website = safeHttpUrl(org.website)
  const facebook = safeHttpUrl(org.facebook)
  const donate = safeHttpUrl(org.donationUrl)
  const phone = telHref(org.phone)
  const email = mailtoHref(org.email)
  const revenue = formatRevenue(org.revenue)
  const crisis = isCrisisCategory(org)
  const badge = statusBadge(org)
  const review = needsStatusReview(org)
  const showActions = hasPublicContact(org)

  function quickExit() {
    window.location.replace('https://weather.gov')
  }

  return (
    <div className="page">
      <SiteHeader />

      <main className="dl-main np-main np-profile">
        <Link to={directoryHref} className="np-back">← Back to the directory</Link>

        {crisis && (
          <aside className="np-crisis" aria-label="Crisis help">
            <h2>If you are in danger, get help now</h2>
            <p>This listing is a domestic violence organization. If you need immediate help:</p>
            <ul>
              <li>Call 911 if you are in immediate danger.</li>
              <li>
                Mujeres Unidas / Women Together 24-hour crisis line:{' '}
                <a href="tel:18775804879">1-877-580-4879</a>
              </li>
              <li>
                National Domestic Violence Hotline:{' '}
                <a href="tel:18007997233">1-800-799-7233</a>
              </li>
            </ul>
            <button type="button" className="np-exit" onClick={quickExit}>Quick exit</button>
          </aside>
        )}

        <div className="np-badges">
          <span className="np-badge">{formatCategory(org.category)}</span>
          <span className={`np-badge${badge.tone === 'active' ? ' np-badge-active' : ' np-badge-review'}`}>{badge.label}</span>
          {org.directService && <span className="np-badge">Direct service</span>}
        </div>
        {review && (
          <p className="np-review-note">
            This listing is not shown as fully verified. Texas SOS registration is active, but the IRS exemption is currently revoked.
          </p>
        )}
        <h1 className="np-profile-title">{org.name}</h1>
        <p className="dl-hero-subtitle">
          {org.type} in {org.city}{org.zip ? `, ${org.zip}` : ''}.
        </p>

        {showActions && (
          <div className="np-actions">
            <ActionLink href={website} external>Website</ActionLink>
            <ActionLink href={phone}>Phone</ActionLink>
            <ActionLink href={email}>Email</ActionLink>
            <ActionLink href={facebook} external>Facebook</ActionLink>
            <ActionLink href={donate} external>Donate</ActionLink>
          </div>
        )}

        <aside className="np-banner" aria-label="Texas 211">
          <strong>Not sure where to start?</strong>
          <span>Call 211 for free local help in English or Español.</span>
          <a href="tel:211">Dial 2-1-1</a>
          <a href="https://www.211texas.org/" target="_blank" rel="noopener noreferrer">211 Texas</a>
        </aside>

        <dl className="np-facts">
          <div className="np-fact">
            <dt>Category</dt>
            <dd>{formatCategory(org.category)}</dd>
          </div>
          <div className="np-fact">
            <dt>Organization type</dt>
            <dd>{org.type}</dd>
          </div>
          <div className="np-fact">
            <dt>Direct service</dt>
            <dd>{org.directService ? 'Yes' : 'No'}</dd>
          </div>
          <div className="np-fact">
            <dt>City and ZIP</dt>
            <dd>{org.city}{org.zip ? ` ${org.zip}` : ''}</dd>
          </div>
          {org.texasSosFileNumber && (
            <div className="np-fact">
              <dt>Texas SOS file number</dt>
              <dd>{org.texasSosFileNumber}</dd>
            </div>
          )}
          <div className="np-fact">
            <dt>Texas status</dt>
            <dd>{texasStatusLabel(org)}</dd>
          </div>
          <div className="np-fact">
            <dt>IRS subsection</dt>
            <dd>
              {org.irsSubsection || 'Not listed'}
              {org.irsRulingYear ? ` · ruling year ${org.irsRulingYear}` : ''}
              {review ? ' · exemption currently revoked' : ''}
            </dd>
          </div>
          {revenue && (
            <div className="np-fact">
              <dt>Latest reported revenue</dt>
              <dd>{revenue}</dd>
            </div>
          )}
          <div className="np-fact">
            <dt>EIN</dt>
            <dd>{org.ein}</dd>
          </div>
        </dl>

        <aside className="np-claim-note">
          <p>{CLAIM_UPDATE_NOTE}</p>
          <a href={`mailto:${CLAIM_UPDATE_EMAIL}?subject=${encodeURIComponent(`Nonprofit listing update: ${org.name}`)}`}>
            {CLAIM_UPDATE_EMAIL}
          </a>
        </aside>

        <p className="np-crosslink">
          Share this page: {SITE_ORIGIN}{profilePath(org)}
        </p>
        <p className="np-crosslink">
          Looking for AI training instead?
          {' '}
          <Link to="/ai-for-nonprofits">Open the AI for Nonprofits workshop</Link>
        </p>
      </main>

      <SiteFooter />
    </div>
  )
}
