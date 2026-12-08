import { useState } from 'react'
import { FOUNDER } from '../data/founder'

function initials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0])
    .join('')
    .toUpperCase()
}

function FounderPhoto() {
  const [failed, setFailed] = useState(false)
  const showPhoto = Boolean(FOUNDER.photo) && !failed

  if (!showPhoto) {
    return (
      <div className="founder-photo founder-photo-fallback" aria-hidden="true">
        {initials(FOUNDER.name)}
      </div>
    )
  }

  return (
    <img
      className="founder-photo"
      src={FOUNDER.photo}
      alt={FOUNDER.name}
      width="160"
      height="160"
      onError={() => setFailed(true)}
    />
  )
}

export default function FounderSection() {
  return (
    <section className="home-section founder-section" id="about" aria-labelledby="about-title">
      <div className="section-head" data-reveal>
        <p className="eyebrow">Our reach</p>
        <h2 className="section-title" id="about-title">About the founder</h2>
      </div>
      <div className="founder-card" data-reveal>
        <FounderPhoto />
        <div>
          <h3 className="founder-name">{FOUNDER.name}</h3>
          <p className="founder-role">{FOUNDER.role}</p>
          <ul className="founder-facts">
            {FOUNDER.facts.map(fact => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
