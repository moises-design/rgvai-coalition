import { createClient } from '@supabase/supabase-js'
import { Resend } from 'resend'
import { buildPortalLinkEmail } from './_email.js'
import { clientIp, overLimit, readBody, recordHit } from './_guard.js'

const supabase = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MEMBER_REDIRECT = 'https://rgvaicoalition.com/member'

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const { email } = readBody(req)
  if (!email || typeof email !== 'string') return res.status(400).json({ error: 'Email required' })

  const normalizedEmail = email.trim().toLowerCase()
  if (!EMAIL.test(normalizedEmail) || normalizedEmail.length > 200) {
    return res.status(400).json({ error: 'Enter a valid email address.' })
  }

  if (!process.env.VITE_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.error('send-magic-link: database settings are missing')
    return res.status(500).json({ error: 'Failed to send email' })
  }

  const ip = clientIp(req)

  // Limits, so this route cannot be used to flood an inbox: 3 links per
  // address and 10 requests per network address, each per 15 minutes.
  if (await overLimit(supabase, 'link_ip', ip, 10, 15 * 60) ||
      await overLimit(supabase, 'link_email', normalizedEmail, 3, 15 * 60)) {
    return res.status(429).json({ error: 'Too many requests. Please wait a few minutes and try again.' })
  }
  await recordHit(supabase, 'link_ip', ip)

  // Links only ever go to people who have joined.
  const { data: rsvp } = await supabase
    .from('rsvps').select('email').eq('email', normalizedEmail).single()
  if (!rsvp) return res.status(404).json({ error: 'no-rsvp' })
  await recordHit(supabase, 'link_email', normalizedEmail)

  // generateLink puts redirectTo on the request as top-level redirect_to.
  // Nesting it under `options` is ignored, and the link then opens the home page.
  const { data: linkData, error: linkError } = await supabase.auth.admin.generateLink({
    type: 'magiclink',
    email: normalizedEmail,
    options: { redirectTo: MEMBER_REDIRECT },
  })
  const actionLink = linkData?.properties?.action_link
  if (linkError || !actionLink) {
    console.error('send-magic-link: could not generate link', linkError?.message || 'missing action_link')
    return res.status(500).json({ error: 'Failed to generate link' })
  }

  if (!process.env.RESEND_API_KEY) {
    console.error('send-magic-link: RESEND_API_KEY is not set')
    return res.status(500).json({ error: 'Failed to send email' })
  }

  const resend = new Resend(process.env.RESEND_API_KEY)
  const { error: sendError } = await resend.emails.send({
    from: 'RGV AI Coalition <hello@rgvaicoalition.com>',
    to: normalizedEmail,
    subject: 'Your RGV AI Coalition member portal link',
    html: buildPortalLinkEmail(actionLink),
  })

  if (sendError) {
    console.error('send-magic-link: email failed', sendError)
    return res.status(500).json({ error: 'Failed to send email' })
  }

  return res.status(200).json({ ok: true })
}
