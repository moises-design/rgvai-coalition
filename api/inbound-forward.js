// Forwards mail received at @rgvaicoalition.com to the coalition inbox.
// Resend posts a signed webhook here; the body of the original message is
// fetched separately because the webhook itself carries metadata only.
// Route: POST /api/inbound-forward

import { Resend } from 'resend'
import { escapeHtml } from './_email.js'

export const config = {
  api: { bodyParser: false },
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const DOMAIN = 'rgvaicoalition.com'
const DEFAULT_FROM = 'RGV AI Coalition <hello@rgvaicoalition.com>'
const DEFAULT_TO = 'moises@vistatechsolutions.io'
const SUBJECT_PREFIX = '[RGV AI Coalition] '
const LOOP_HEADER = 'x-rgvai-forwarded'
const MAX_BODY_BYTES = 1_000_000

const LOOP_HEADER_NAMES = [
  LOOP_HEADER,
  'x-rgvai-inbound-forward',
  'x-loop',
  'x-forwarded-loop',
]

function headerValue(headers, name) {
  if (!headers || typeof headers !== 'object') return ''
  const wanted = name.toLowerCase()
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() !== wanted) continue
    if (Array.isArray(value)) return String(value[0] || '')
    return value == null ? '' : String(value)
  }
  return ''
}

export function extractEmail(value) {
  const text = String(value || '').trim()
  if (!text) return ''
  const angle = text.match(/<([^>]+)>/)
  const email = (angle ? angle[1] : text).trim().toLowerCase()
  return EMAIL.test(email) ? email : ''
}

function addressList(value) {
  if (Array.isArray(value)) return value.map(item => String(item || '').trim()).filter(Boolean)
  const text = String(value || '').trim()
  return text ? [text] : []
}

function isCoalitionAddress(value) {
  const email = extractEmail(value)
  return Boolean(email) && email.endsWith(`@${DOMAIN}`)
}

function headerMap(headers) {
  if (!headers || typeof headers !== 'object' || Array.isArray(headers)) return {}
  const mapped = {}
  for (const [key, value] of Object.entries(headers)) {
    mapped[String(key).toLowerCase()] = Array.isArray(value) ? value.join(', ') : String(value ?? '')
  }
  return mapped
}

export function hasLoopHeader(headers) {
  const mapped = headerMap(headers)
  return LOOP_HEADER_NAMES.some(name => {
    const value = mapped[name]
    return Boolean(value && String(value).trim())
  })
}

export function shouldSkipForward({ from, headers, forwardTo }) {
  const sender = extractEmail(from)
  if (sender === `hello@${DOMAIN}`) return true
  if (sender && forwardTo && sender === extractEmail(forwardTo)) return true
  if (hasLoopHeader(headers)) return true
  return false
}

export function prefixedSubject(subject) {
  const original = String(subject || '').trim() || '(no subject)'
  if (original.toLowerCase().startsWith(SUBJECT_PREFIX.toLowerCase().trim())) return original
  return `${SUBJECT_PREFIX}${original}`
}

function formatAddress(value) {
  const list = addressList(value)
  return list.length ? list.join(', ') : '(unknown)'
}

function attachmentNote(attachments) {
  const names = (Array.isArray(attachments) ? attachments : [])
    .map(item => String(item?.filename || '').trim())
    .filter(Boolean)
  if (!names.length) return { html: '', text: '' }
  const listed = names.join(', ')
  return {
    html: `<p style="margin:12px 0 0;font-size:13px;color:#6e6e73;">Attachments on the original message (not included in this forward): ${escapeHtml(listed)}</p>`,
    text: `\nAttachments on the original message (not included in this forward): ${listed}\n`,
  }
}

export function buildForwardContent(email) {
  const from = formatAddress(email.headers?.from || email.from)
  const to = formatAddress(email.to)
  const date = String(email.created_at || email.headers?.date || '').trim() || '(unknown)'
  const attachments = attachmentNote(email.attachments)
  const originalHtml = typeof email.html === 'string' ? email.html : ''
  const originalText = typeof email.text === 'string' ? email.text : ''

  const htmlHeader = `
<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:14px;line-height:1.5;color:#1d1d1f;margin:0 0 20px;padding:0 0 16px;border-bottom:1px solid #e2e2e7;">
  <p style="margin:0 0 8px;font-weight:600;">Forwarded message for RGV AI Coalition</p>
  <p style="margin:0;"><strong>From:</strong> ${escapeHtml(from)}</p>
  <p style="margin:0;"><strong>To:</strong> ${escapeHtml(to)}</p>
  <p style="margin:0;"><strong>Date:</strong> ${escapeHtml(date)}</p>
  ${attachments.html}
</div>`.trim()

  const textHeader = [
    'Forwarded message for RGV AI Coalition',
    `From: ${from}`,
    `To: ${to}`,
    `Date: ${date}`,
    attachments.text.trimEnd(),
    '',
    '---------- Original message ----------',
    '',
  ].filter((line, index, lines) => line !== '' || lines[index - 1] !== '').join('\n')

  const html = originalHtml
    ? `${htmlHeader}\n${originalHtml}`
    : `${htmlHeader}\n<pre style="white-space:pre-wrap;font-family:inherit;">${escapeHtml(originalText)}</pre>`

  const text = `${textHeader}${originalText || originalHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()}`

  return { html, text }
}

export function buildForwardPayload(email, env = process.env) {
  const from = env.INBOUND_FORWARD_FROM || DEFAULT_FROM
  const to = env.INBOUND_FORWARD_TO || DEFAULT_TO
  const replyTo = extractEmail(
    addressList(email.reply_to)[0] || email.headers?.['reply-to'] || email.from,
  )
  const content = buildForwardContent(email)
  const payload = {
    from,
    to,
    subject: prefixedSubject(email.subject),
    html: content.html,
    text: content.text,
    headers: {
      'X-RGVAI-Forwarded': 'inbound-forward',
    },
  }
  if (replyTo) payload.replyTo = replyTo
  return payload
}

async function readRawBody(req) {
  if (typeof req.rawBody === 'string') return req.rawBody
  if (Buffer.isBuffer(req.rawBody)) return req.rawBody.toString('utf8')
  if (typeof req.body === 'string') return req.body
  if (Buffer.isBuffer(req.body)) return req.body.toString('utf8')
  // A parsed object cannot be verified: signing is over the exact bytes.
  if (req.body && typeof req.body === 'object') return null

  if (typeof req[Symbol.asyncIterator] !== 'function' && typeof req.on !== 'function') {
    return ''
  }

  const chunks = []
  let size = 0
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += buffer.length
    if (size > MAX_BODY_BYTES) return null
    chunks.push(buffer)
  }
  return Buffer.concat(chunks).toString('utf8')
}

function verifyWebhook(payload, req, secret) {
  const id = headerValue(req.headers, 'svix-id')
  const timestamp = headerValue(req.headers, 'svix-timestamp')
  const signature = headerValue(req.headers, 'svix-signature')
  if (!id || !timestamp || !signature) return null

  const resend = new Resend(process.env.RESEND_API_KEY)
  if (typeof resend.webhooks?.verify !== 'function') return null
  try {
    return resend.webhooks.verify({
      payload,
      headers: { id, timestamp, signature },
      webhookSecret: secret,
    })
  } catch {
    return null
  }
}

function defaultClient() {
  return {
    getReceivedEmail: emailId => new Resend(process.env.RESEND_API_KEY).emails.receiving.get(emailId),
    sendEmail: payload => new Resend(process.env.RESEND_API_KEY).emails.send(payload),
  }
}

export function createInboundForwardHandler(client) {
  return async function handler(req, res) {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

    const apiKey = process.env.RESEND_API_KEY
    const webhookSecret = process.env.RESEND_WEBHOOK_SECRET
    if (!apiKey || !webhookSecret) {
      console.error('inbound-forward: required Resend settings are missing')
      return res.status(500).json({ error: 'Inbound forwarding is not configured' })
    }

    const mail = client || defaultClient()

    const rawBody = await readRawBody(req)
    if (rawBody == null) return res.status(401).json({ error: 'Invalid webhook' })

    const event = verifyWebhook(rawBody, req, webhookSecret)
    if (!event || typeof event !== 'object') {
      return res.status(401).json({ error: 'Invalid webhook' })
    }

    if (event.type !== 'email.received') {
      return res.status(200).json({ ok: true, ignored: true })
    }

    const emailId = event.data?.email_id
    if (!emailId || typeof emailId !== 'string') {
      return res.status(400).json({ error: 'Missing email id' })
    }

    const recipients = [
      ...addressList(event.data?.to),
      ...addressList(event.data?.received_for),
    ]
    if (recipients.length && !recipients.some(isCoalitionAddress)) {
      return res.status(200).json({ ok: true, ignored: true })
    }

    const forwardTo = process.env.INBOUND_FORWARD_TO || DEFAULT_TO
    if (shouldSkipForward({ from: event.data?.from, headers: {}, forwardTo })) {
      return res.status(200).json({ ok: true, skipped: true })
    }

    const { data: email, error: fetchError } = await mail.getReceivedEmail(emailId)
    if (fetchError || !email) {
      console.error('inbound-forward: could not fetch received email', fetchError?.message || 'missing email')
      return res.status(500).json({ error: 'Could not read the received email' })
    }

    if (shouldSkipForward({
      from: email.headers?.from || email.from || event.data?.from,
      headers: email.headers,
      forwardTo,
    })) {
      return res.status(200).json({ ok: true, skipped: true })
    }

    const payload = buildForwardPayload(email)
    const { error: sendError } = await mail.sendEmail(payload)
    if (sendError) {
      console.error('inbound-forward: forward failed', sendError?.message || sendError)
      return res.status(500).json({ error: 'Could not forward the email' })
    }

    return res.status(200).json({ ok: true })
  }
}

export default createInboundForwardHandler()
