// Real workshop sessions only. The home page and /workshops read this list.
// An empty list shows no sessions and no numbers, only a link to book one.
//
// To add a session, append an object:
// {
//   id: 'a-unique-id',
//   title: 'The workshop name',
//   date: 'YYYY-MM-DD',
//   attendees: 18, // a counted number; delete this line if you do not have one
//   photo: '/workshop-events/your-file.jpg', // file in public/workshop-events/
//   photoAlt: 'Who is in the photo, and where it was taken',
// }
//
// `title` and `date` are required or the entry is skipped.
// `attendees` is shown only when it is a whole number greater than zero.
// `photo` is shown only with a `photoAlt`, and only if the image loads.
// Do not add sample dates, guessed counts, or stock photos.

export const WORKSHOP_EVENTS = []

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/

function realDate(value) {
  if (typeof value !== 'string' || !DATE.test(value)) return ''
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return ''
  return value
}

export function workshopEvents() {
  return WORKSHOP_EVENTS
    .map(entry => {
      if (!entry || typeof entry.title !== 'string' || !entry.title.trim()) return null
      const date = realDate(entry.date)
      if (!date) return null
      const attendees = Number.isInteger(entry.attendees) && entry.attendees > 0 ? entry.attendees : null
      const photo = typeof entry.photo === 'string' && entry.photo.startsWith('/') && !entry.photo.includes('..')
        ? entry.photo
        : ''
      const photoAlt = typeof entry.photoAlt === 'string' ? entry.photoAlt.trim() : ''
      return {
        id: typeof entry.id === 'string' && entry.id ? entry.id : `${date}-${entry.title}`,
        title: entry.title.trim(),
        date,
        attendees,
        photo: photo && photoAlt ? photo : '',
        photoAlt: photo && photoAlt ? photoAlt : '',
      }
    })
    .filter(Boolean)
    .sort((a, b) => a.date.localeCompare(b.date))
}

export function formatWorkshopDate(iso) {
  const [year, month, day] = iso.split('-').map(Number)
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(Date.UTC(year, month - 1, day)))
}
