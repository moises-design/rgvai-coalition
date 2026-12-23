import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/workshops', label: 'Workshops' },
  { to: '/nonprofits', label: 'Nonprofits' },
  { to: '/digital-literacy', label: 'Digital Literacy' },
  { to: '/ai-for-healthcare', label: 'AI for Healthcare' },
]

function isActivePath(pathname, to) {
  if (to === '/') return pathname === '/'
  return pathname === to || pathname.startsWith(`${to}/`)
}

export default function SiteHeader() {
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)

  return (
    <header className={`site-header${open ? ' is-open' : ''}`}>
      <Link to="/" className="logo" aria-label="RGV AI Coalition Community, home">
        <img src="/rgvai-community-logo.webp" alt="" width="84" height="68" />
      </Link>

      <button
        type="button"
        className="site-nav-toggle"
        aria-expanded={open}
        aria-controls="site-nav"
        onClick={() => setOpen(o => !o)}
      >
        <span className="site-nav-toggle-bars" aria-hidden="true" />
        <span className="afh-sr-only">{open ? 'Close menu' : 'Open menu'}</span>
      </button>

      <nav id="site-nav" className="site-nav" aria-label="Main navigation">
        {NAV_LINKS.map(({ to, label }) => (
          <Link
            key={to}
            to={to}
            className={`site-nav-link${isActivePath(pathname, to) ? ' active' : ''}`}
            aria-current={isActivePath(pathname, to) ? 'page' : undefined}
            onClick={() => setOpen(false)}
          >
            {label}
          </Link>
        ))}
        <Link to="/member" className="site-nav-link" onClick={() => setOpen(false)}>
          Member login
        </Link>
        <Link to="/#join" className="site-nav-cta" onClick={() => setOpen(false)}>
          Join
        </Link>
      </nav>
    </header>
  )
}
