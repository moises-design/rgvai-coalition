import { useState } from 'react'
import Logo, { LogoMark } from './Logo'

export default function SuccessScreen({ name, email, linkSent = true }) {
  const [resendState, setResendState] = useState('idle') // 'idle' | 'sending' | 'sent' | 'error'

  async function handleResend() {
    setResendState('sending')
    try {
      const res = await fetch('/api/send-magic-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      setResendState(res.ok ? 'sent' : 'error')
    } catch {
      setResendState('error')
    }
  }

  return (
    <div className="page">
      <header className="site-header">
        <Logo />
      </header>
      <main className="success-container">
        <div className="success-card">
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1.25rem' }}>
            <LogoMark size={72} />
          </div>
          <h1 className="success-title">You're in.</h1>
          <p className="success-body">
            Welcome to the RGV AI Coalition. Details for the next meeting are posted in the{' '}
            <strong>member portal</strong> as soon as they are set.
          </p>
          <div className="success-detail">
            <span className="detail-label">Joined as</span>
            <span className="detail-value">{name}</span>
          </div>
          <div className="success-detail">
            <span className="detail-label">{linkSent || resendState === 'sent' ? 'Portal link sent to' : 'Email'}</span>
            <span className="detail-value">{email}</span>
          </div>
          <div className="success-magic-link-note">
            <span className="event-detail-icon" aria-hidden="true">◈</span>
            <div style={{ flex: 1 }}>
              <p>{linkSent || resendState === 'sent'
                ? <>We sent a <strong>member portal link</strong> to your email. Click it to see meeting details, announcements and resources.</>
                : <>You are on the member list, but we could not send the <strong>member portal link</strong> just now. Use Resend, or request a new link from the member page.</>}</p>
              <div style={{ marginTop: '10px', fontSize: '0.82rem' }}>
                {resendState === 'idle' && (
                  <span>{linkSent ? "Didn't get it? " : ''}
                    <button className="resend-link-btn" onClick={handleResend}>{linkSent ? 'Resend it' : 'Send the portal link'}</button>
                  </span>
                )}
                {resendState === 'sending' && (
                  <span style={{ color: 'var(--text-muted)' }}>Resending…</span>
                )}
                {resendState === 'sent' && (
                  <span style={{ color: 'var(--cyan)' }}>✓ New link sent — check your inbox.</span>
                )}
                {resendState === 'error' && (
                  <span style={{ color: 'var(--error)' }}>Couldn't resend. Visit the <a href="/member" style={{ color: 'var(--cyan)' }}>member page</a> to request a new link.</span>
                )}
              </div>
            </div>
          </div>
          <p className="success-footer">
            Know someone who should be part of this? Send them our way.
          </p>
          <a href="/" className="cta-btn-secondary" style={{ marginTop: '20px' }}>Back to home</a>
        </div>
      </main>
    </div>
  )
}
