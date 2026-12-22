import { useState } from 'react'
import { Link } from 'react-router-dom'

const AI_TOOLS = [
  'ChatGPT', 'Claude', 'Gemini', 'Copilot', 'Grok',
  'Perplexity', 'Midjourney', 'n8n', 'Make', 'Flowise',
  'ElevenLabs', 'Runway ML', 'Cursor', 'GitHub Copilot', 'Other',
]

function validate(form) {
  const e = {}
  if (!form.name.trim()) e.name = 'Full name is required'
  if (!form.email.trim()) {
    e.email = 'Email is required'
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
    e.email = 'Enter a valid email address'
  }
  if (form.phone.trim() && !/^\+?[\d\s\-().]{7,}$/.test(form.phone)) {
    e.phone = 'Enter a valid phone number'
  }
  if (!form.ai_primary) e.ai_primary = 'Please select your favorite AI tool'
  return e
}

export default function SignupForm({ onSuccess }) {
  const [form, setForm] = useState({
    name: '', email: '', phone: '', ai_primary: '', ai_secondary: '',
  })
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [serverError, setServerError] = useState('')

  function handleChange(e) {
    const { name, value } = e.target
    setForm(prev => ({ ...prev, [name]: value }))
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: '' }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const validation = validate(form)
    if (Object.keys(validation).length > 0) {
      setErrors(validation)
      return
    }
    setSubmitting(true)
    setServerError('')
    let res
    try {
      res = await fetch('/api/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
          phone: form.phone.trim(),
          ai_primary: form.ai_primary,
          ai_secondary: form.ai_secondary,
        }),
      })
    } catch {
      res = null
    }
    if (!res?.ok) {
      const data = res ? await res.json().catch(() => ({})) : {}
      setSubmitting(false)
      setServerError(data.error || 'Something went wrong. Please try again.')
      return
    }
    let linkSent = false
    try {
      const linkRes = await fetch('/api/send-magic-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: form.email.trim().toLowerCase() }),
      })
      linkSent = Boolean(linkRes?.ok)
    } catch {
      // Join already succeeded; the success screen offers another send.
    }
    setSubmitting(false)
    onSuccess({ name: form.name, email: form.email, linkSent })
  }

  return (
    <div className="form-card">
      <div className="form-header">
        <h2 className="form-title">Join the coalition</h2>
        <p className="form-subtitle">Free to join. We'll email you a link to the member portal.</p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="signup-form">
        <div className="field-group">
          <label className="field-label" htmlFor="name">Full Name</label>
          <input
            id="name" name="name" type="text"
            className={`field-input${errors.name ? ' field-error' : ''}`}
            placeholder="Jane Doe"
            value={form.name} onChange={handleChange} autoComplete="name"
          />
          {errors.name && <span className="error-msg">{errors.name}</span>}
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="email">Email Address</label>
          <input
            id="email" name="email" type="email"
            className={`field-input${errors.email ? ' field-error' : ''}`}
            placeholder="jane@example.com"
            value={form.email} onChange={handleChange} autoComplete="email"
          />
          {errors.email && <span className="error-msg">{errors.email}</span>}
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="phone">
            Cell Number <span className="optional-tag">optional</span>
          </label>
          <input
            id="phone" name="phone" type="tel"
            className={`field-input${errors.phone ? ' field-error' : ''}`}
            placeholder="(956) 555-0100"
            value={form.phone} onChange={handleChange} autoComplete="tel"
          />
          {errors.phone && <span className="error-msg">{errors.phone}</span>}
        </div>

        <div className="field-row">
          <div className="field-group">
            <label className="field-label" htmlFor="ai_primary">Favorite AI Tool</label>
            <div className="select-wrapper">
              <select
                id="ai_primary" name="ai_primary"
                className={`field-input field-select${errors.ai_primary ? ' field-error' : ''}`}
                value={form.ai_primary} onChange={handleChange}
              >
                <option value="">Select a tool…</option>
                {AI_TOOLS.map(tool => (
                  <option key={tool} value={tool}>{tool}</option>
                ))}
              </select>
              <span className="select-arrow" aria-hidden="true">▾</span>
            </div>
            {errors.ai_primary && <span className="error-msg">{errors.ai_primary}</span>}
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="ai_secondary">
              Another AI Tool <span className="optional-tag">optional</span>
            </label>
            <div className="select-wrapper">
              <select
                id="ai_secondary" name="ai_secondary"
                className="field-input field-select"
                value={form.ai_secondary} onChange={handleChange}
              >
                <option value="">Select a tool…</option>
                {AI_TOOLS.filter(t => t !== form.ai_primary).map(tool => (
                  <option key={tool} value={tool}>{tool}</option>
                ))}
              </select>
              <span className="select-arrow" aria-hidden="true">▾</span>
            </div>
          </div>
        </div>

        {serverError && (
          <div className="server-error" role="alert">{serverError}</div>
        )}

        <button type="submit" className="submit-btn" disabled={submitting}>
          {submitting ? (
            <span className="btn-loading">
              <span className="spinner" aria-hidden="true" />
              Saving…
            </span>
          ) : 'Join the coalition'}
        </button>

        <p className="form-privacy">
          No spam, ever. Just meeting and coalition updates.{' '}
          <Link to="/privacy" className="form-privacy-link">Privacy policy</Link>
        </p>
      </form>
    </div>
  )
}
