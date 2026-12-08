import { useState } from 'react'
import { Link } from 'react-router-dom'
import { formatWorkshopDate, workshopEvents } from '../data/workshopEvents'

const CTA = 'Book a workshop for your group'

function EventPhoto({ src, alt }) {
  const [failed, setFailed] = useState(false)
  if (failed) return null
  return <img src={src} alt={alt} onError={() => setFailed(true)} />
}

export default function WorkshopProof({
  to = '/workshops#host',
  buttonClass = 'btn btn-primary',
  title = '',
}) {
  const events = workshopEvents()
  const labelledByTitle = events.length > 0 && Boolean(title)

  return (
    <section
      className="workshop-proof"
      aria-labelledby={labelledByTitle ? 'workshop-proof-title' : undefined}
      aria-label={labelledByTitle ? undefined : (events.length ? 'Workshops' : CTA)}
    >
      {events.length > 0 && title && (
        <h2 className="workshop-proof-title" id="workshop-proof-title">{title}</h2>
      )}
      {events.length > 0 && (
        <ul className="workshop-proof-list">
          {events.map(event => (
            <li className="workshop-proof-card" key={event.id}>
              {event.photo && <EventPhoto src={event.photo} alt={event.photoAlt} />}
              <div className="workshop-proof-copy">
                <h3>{event.title}</h3>
                <p className="workshop-proof-date">
                  <time dateTime={event.date}>{formatWorkshopDate(event.date)}</time>
                </p>
                {event.attendees != null && (
                  <p className="workshop-proof-count">
                    {event.attendees} {event.attendees === 1 ? 'attendee' : 'attendees'}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <Link to={to} className={buttonClass}>{CTA}</Link>
    </section>
  )
}
