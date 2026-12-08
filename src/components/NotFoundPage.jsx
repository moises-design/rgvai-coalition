import { Link } from 'react-router-dom'
import usePageMeta from '../hooks/usePageMeta'
import SiteHeader from './SiteHeader'
import SiteFooter from './SiteFooter'

export default function NotFoundPage() {
  usePageMeta({
    title: 'Page not found — RGV AI Coalition',
    description: 'That page is not on the RGV AI Coalition site.',
    ogTitle: 'Page not found — RGV AI Coalition',
    path: '/404',
    robots: 'noindex',
  })

  return (
    <div className="page">
      <SiteHeader />
      <main className="dl-main not-found">
        <p className="eyebrow">404</p>
        <h1 className="dl-hero-title">Page not found</h1>
        <p className="dl-hero-subtitle">That address is not a page on this site.</p>
        <Link to="/" className="btn btn-primary">Back to home</Link>
      </main>
      <SiteFooter />
    </div>
  )
}
