import SiteHeader from './SiteHeader'
import SiteFooter from './SiteFooter'
import '../nonprofits.css'

export default function DirectoryLoading() {
  return (
    <div className="page">
      <SiteHeader />
      <main className="dl-main np-main">
        <p className="np-loading" role="status">Loading the nonprofit directory…</p>
      </main>
      <SiteFooter />
    </div>
  )
}
