import { describe, it, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import handler, {
  buildForwardPayload,
  createInboundForwardHandler,
  prefixedSubject,
  readRawBody,
  resetInboundForwardCache,
  shouldSkipForward,
} from '../api/inbound-forward.js'

const SECRET_BYTES = crypto.randomBytes(24)
const WEBHOOK_SECRET = `whsec_${SECRET_BYTES.toString('base64')}`
const EMAIL_ID = '56761188-7520-42d8-8898-ff6fc54ce618'

function sign(payload, { id = 'msg_test', timestamp = Math.floor(Date.now() / 1000), secret = SECRET_BYTES } = {}) {
  const signed = `${id}.${timestamp}.${payload}`
  const signature = crypto.createHmac('sha256', secret).update(signed).digest('base64')
  return {
    'svix-id': id,
    'svix-timestamp': String(timestamp),
    'svix-signature': `v1,${signature}`,
  }
}

function receivedEvent(overrides = {}) {
  return {
    type: 'email.received',
    created_at: '2026-12-23T18:00:00.000Z',
    data: {
      email_id: EMAIL_ID,
      from: 'visitor@example.com',
      to: ['hello@rgvaicoalition.com'],
      subject: 'Workshop question',
      ...overrides,
    },
  }
}

function signedRequest(event, signOptions = {}) {
  const body = typeof event === 'string' ? event : JSON.stringify(event)
  return new Request('https://rgvaicoalition.com/api/inbound-forward', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...sign(body, signOptions),
    },
    body,
  })
}

async function call(target, request) {
  const response = await target.fetch(request)
  const text = await response.text()
  let body
  try {
    body = JSON.parse(text)
  } catch {
    body = text
  }
  return { status: response.status, headers: response.headers, body }
}

const sampleEmail = {
  id: EMAIL_ID,
  from: 'visitor@example.com',
  to: ['hello@rgvaicoalition.com'],
  created_at: '2026-12-23T18:00:00.000Z',
  subject: 'Workshop question',
  html: '<p>Can we book a session?</p>',
  text: 'Can we book a session?',
  reply_to: ['visitor@example.com'],
  headers: {
    from: 'Visitor <visitor@example.com>',
    'reply-to': 'visitor@example.com',
  },
  attachments: [],
}

function fakeMail(overrides = {}) {
  const sent = []
  const mail = {
    sent,
    getReceivedEmail: async () => ({ data: sampleEmail, error: null }),
    sendEmail: async (payload, options) => {
      sent.push({ payload, options })
      return { data: { id: 'sent_1' }, error: null }
    },
    ...overrides,
  }
  return mail
}

describe('inbound forward helpers', () => {
  it('prefixes the subject once and strips CR/LF', () => {
    assert.equal(prefixedSubject('Hello'), '[RGV AI Coalition] Hello')
    assert.equal(prefixedSubject('[RGV AI Coalition] Hello'), '[RGV AI Coalition] Hello')
    assert.equal(prefixedSubject(''), '[RGV AI Coalition] (no subject)')
    assert.equal(prefixedSubject('Hello\r\nBcc: evil@example.com'), '[RGV AI Coalition] Hello Bcc: evil@example.com')
  })

  it('skips coalition senders, bounce senders, auto-replies, and loop headers', () => {
    assert.equal(shouldSkipForward({ from: 'RGV AI Coalition <hello@rgvaicoalition.com>' }), true)
    assert.equal(shouldSkipForward({ from: 'staff@rgvaicoalition.com' }), true)
    assert.equal(shouldSkipForward({ from: 'MAILER-DAEMON' }), true)
    assert.equal(shouldSkipForward({ from: '<>' }), true)
    assert.equal(shouldSkipForward({ from: '' }), true)
    assert.equal(shouldSkipForward({ from: 'postmaster@example.com' }), true)
    assert.equal(shouldSkipForward({ from: 'noreply@example.com' }), true)
    assert.equal(shouldSkipForward({ from: 'no-reply@example.com' }), true)
    assert.equal(shouldSkipForward({
      from: 'visitor@example.com',
      headers: { 'return-path': '<>' },
    }), true)
    assert.equal(shouldSkipForward({
      from: 'visitor@example.com',
      headers: { 'Auto-Submitted': 'auto-replied' },
    }), true)
    assert.equal(shouldSkipForward({
      from: 'visitor@example.com',
      headers: { 'Auto-Submitted': 'no' },
    }), false)
    assert.equal(shouldSkipForward({
      from: 'visitor@example.com',
      headers: { 'X-Autoreply': 'yes' },
    }), true)
    assert.equal(shouldSkipForward({
      from: 'visitor@example.com',
      headers: { Precedence: 'bulk' },
    }), true)
    assert.equal(shouldSkipForward({
      from: 'visitor@example.com',
      headers: { 'X-RGVAI-Forwarded': 'inbound-forward' },
    }), true)
    assert.equal(shouldSkipForward({ from: 'visitor@example.com', headers: {} }), false)
  })

  it('escapes header metadata and keeps the original body', () => {
    const payload = buildForwardPayload({
      ...sampleEmail,
      from: 'evil@example.com',
      headers: { from: 'Evil <evil@example.com><script>alert(1)</script>' },
      to: ['hello@rgvaicoalition.com'],
      html: '<p>Safe body</p>',
    })
    assert.equal(payload.from, 'RGV AI Coalition <hello@rgvaicoalition.com>')
    assert.equal(payload.to, 'moises@vistatechsolutions.io')
    assert.equal(payload.replyTo, 'visitor@example.com')
    assert.equal(payload.subject, '[RGV AI Coalition] Workshop question')
    assert.match(payload.html, /Forwarded message for RGV AI Coalition/)
    assert.match(payload.html, /Evil &lt;evil@example.com&gt;&lt;script&gt;alert\(1\)&lt;\/script&gt;/)
    assert.match(payload.html, /<p>Safe body<\/p>/)
    assert.equal(payload.headers['X-RGVAI-Forwarded'], 'inbound-forward')
    assert.doesNotMatch(payload.html, /<script>alert\(1\)<\/script>/)
  })

  it('does not set Reply-To to a coalition, from, or destination address', () => {
    assert.equal(buildForwardPayload({
      ...sampleEmail,
      reply_to: ['hello@rgvaicoalition.com'],
      from: 'hello@rgvaicoalition.com',
    }).replyTo, undefined)
    assert.equal(buildForwardPayload({
      ...sampleEmail,
      reply_to: ['moises@vistatechsolutions.io'],
    }).replyTo, undefined)
  })
})

describe('raw body reading', () => {
  it('reads a web Request body without using a parsed object', async () => {
    const raw = '{"ok":true}'
    const request = new Request('https://rgvaicoalition.com/api/inbound-forward', {
      method: 'POST',
      body: raw,
    })
    const result = await readRawBody(request)
    assert.equal(result.text, raw)
  })

  it('reads a Vercel-style Node request from the stream and never touches the parsed body getter', async () => {
    const raw = JSON.stringify(receivedEvent())
    let bodyReads = 0
    const req = {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      async *[Symbol.asyncIterator]() {
        yield Buffer.from(raw)
      },
    }
    Object.defineProperty(req, 'body', {
      configurable: true,
      enumerable: true,
      get() {
        bodyReads += 1
        return JSON.parse(raw)
      },
    })

    const result = await readRawBody(req)
    assert.equal(result.text, raw)
    assert.equal(bodyReads, 0)
  })

  it('flags a body over the size cap', async () => {
    const request = new Request('https://rgvaicoalition.com/api/inbound-forward', {
      method: 'POST',
      headers: { 'content-length': String(1_000_001) },
      body: 'x',
    })
    const result = await readRawBody(request)
    assert.equal(result.tooLarge, true)
  })
})

describe('POST /api/inbound-forward', () => {
  const originalEnv = { ...process.env }

  before(() => {
    process.env.RESEND_API_KEY = 're_test_key'
    process.env.RESEND_WEBHOOK_SECRET = WEBHOOK_SECRET
    delete process.env.INBOUND_FORWARD_FROM
    delete process.env.INBOUND_FORWARD_TO
  })

  after(() => {
    for (const key of ['RESEND_API_KEY', 'RESEND_WEBHOOK_SECRET', 'INBOUND_FORWARD_FROM', 'INBOUND_FORWARD_TO']) {
      if (originalEnv[key] == null) delete process.env[key]
      else process.env[key] = originalEnv[key]
    }
  })

  beforeEach(() => {
    process.env.RESEND_API_KEY = 're_test_key'
    process.env.RESEND_WEBHOOK_SECRET = WEBHOOK_SECRET
    resetInboundForwardCache()
  })

  it('rejects non-POST requests with Allow: POST', async () => {
    const result = await call(handler, new Request('https://rgvaicoalition.com/api/inbound-forward', { method: 'GET' }))
    assert.equal(result.status, 405)
    assert.equal(result.body.error, 'Method not allowed')
    assert.equal(result.headers.get('Allow'), 'POST')
  })

  it('fails closed when the webhook secret is missing', async () => {
    delete process.env.RESEND_WEBHOOK_SECRET
    const result = await call(handler, signedRequest(receivedEvent()))
    assert.equal(result.status, 500)
    assert.equal(result.body.error, 'Inbound forwarding is not configured')
    assert.doesNotMatch(JSON.stringify(result.body), /whsec_|re_test/)
  })

  it('fails closed when the API key is missing', async () => {
    delete process.env.RESEND_API_KEY
    const result = await call(handler, signedRequest(receivedEvent()))
    assert.equal(result.status, 500)
    assert.equal(result.body.error, 'Inbound forwarding is not configured')
  })

  it('rejects a request with missing signature headers', async () => {
    const result = await call(handler, new Request('https://rgvaicoalition.com/api/inbound-forward', {
      method: 'POST',
      body: JSON.stringify(receivedEvent()),
    }))
    assert.equal(result.status, 401)
  })

  it('rejects an invalid signature', async () => {
    const request = signedRequest(receivedEvent())
    const headers = new Headers(request.headers)
    headers.set('svix-signature', 'v1,AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=')
    const result = await call(handler, new Request(request, { headers }))
    assert.equal(result.status, 401)
  })

  it('rejects an expired timestamp', async () => {
    const result = await call(handler, signedRequest(receivedEvent(), {
      timestamp: Math.floor(Date.now() / 1000) - 6 * 60,
    }))
    assert.equal(result.status, 401)
  })

  it('returns 413 when the webhook body exceeds the size limit', async () => {
    const result = await call(handler, new Request('https://rgvaicoalition.com/api/inbound-forward', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'content-length': '1000001',
        ...sign('{}'),
      },
      body: '{}',
    }))
    assert.equal(result.status, 413)
    assert.equal(result.body.error, 'Payload too large')
  })

  it('accepts a valid signature from the raw Request body', async () => {
    const mail = fakeMail()
    const local = createInboundForwardHandler(mail)
    const result = await call(local, signedRequest(receivedEvent()))
    assert.equal(result.status, 200)
    assert.deepEqual(result.body, { ok: true })
    assert.equal(mail.sent.length, 1)
    assert.equal(mail.sent[0].options.idempotencyKey, 'inbound-forward-msg_test')
  })

  it('verifies a signed webhook even when a Vercel req.body getter returns parsed JSON', async () => {
    const event = receivedEvent()
    const raw = JSON.stringify(event)
    let bodyReads = 0
    const req = {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...sign(raw),
      },
      async *[Symbol.asyncIterator]() {
        yield Buffer.from(raw)
      },
    }
    Object.defineProperty(req, 'body', {
      configurable: true,
      enumerable: true,
      get() {
        bodyReads += 1
        return event
      },
    })

    const mail = fakeMail()
    const local = createInboundForwardHandler(mail)
    const result = await call(local, req)
    assert.equal(result.status, 200)
    assert.deepEqual(result.body, { ok: true })
    assert.equal(bodyReads, 0)
    assert.equal(mail.sent.length, 1)
  })

  it('ignores events that are not email.received', async () => {
    const result = await call(handler, signedRequest({ type: 'email.delivered', data: { email_id: EMAIL_ID } }))
    assert.equal(result.status, 200)
    assert.deepEqual(result.body, { ok: true, ignored: true })
  })

  it('rejects a non-UUID email id', async () => {
    const result = await call(handler, signedRequest(receivedEvent({ email_id: 'recv_123' })))
    assert.equal(result.status, 400)
    assert.equal(result.body.error, 'Invalid email id')
  })

  it('does not forward mail sent by hello@ or another coalition address', async () => {
    let fetched = 0
    const local = createInboundForwardHandler({
      getReceivedEmail: async () => {
        fetched += 1
        return { data: sampleEmail, error: null }
      },
      sendEmail: async () => ({ data: { id: 'sent_1' }, error: null }),
    })
    const hello = await call(local, signedRequest(receivedEvent({
      email_id: '11111111-7520-42d8-8898-ff6fc54ce618',
      from: 'hello@rgvaicoalition.com',
    }), { id: 'msg_hello' }))
    const staff = await call(local, signedRequest(receivedEvent({
      email_id: '22222222-7520-42d8-8898-ff6fc54ce618',
      from: 'staff@rgvaicoalition.com',
    }), { id: 'msg_staff' }))
    assert.equal(hello.status, 200)
    assert.deepEqual(hello.body, { ok: true, skipped: true })
    assert.equal(staff.status, 200)
    assert.deepEqual(staff.body, { ok: true, skipped: true })
    assert.equal(fetched, 0)
  })

  it('does not forward bounce or auto-reply messages', async () => {
    const mail = fakeMail({
      getReceivedEmail: async () => ({
        data: {
          ...sampleEmail,
          headers: { ...sampleEmail.headers, 'auto-submitted': 'auto-generated' },
        },
        error: null,
      }),
    })
    const local = createInboundForwardHandler(mail)
    const bounce = await call(local, signedRequest(receivedEvent({
      email_id: '33333333-7520-42d8-8898-ff6fc54ce618',
      from: 'MAILER-DAEMON',
    }), { id: 'msg_bounce' }))
    const auto = await call(local, signedRequest(receivedEvent({
      email_id: '44444444-7520-42d8-8898-ff6fc54ce618',
    }), { id: 'msg_auto' }))
    assert.deepEqual(bounce.body, { ok: true, skipped: true })
    assert.deepEqual(auto.body, { ok: true, skipped: true })
    assert.equal(mail.sent.length, 0)
  })

  it('does not forward a message that already has the loop header', async () => {
    const mail = fakeMail({
      getReceivedEmail: async () => ({
        data: {
          ...sampleEmail,
          headers: { ...sampleEmail.headers, 'x-rgvai-forwarded': 'inbound-forward' },
        },
        error: null,
      }),
    })
    const local = createInboundForwardHandler(mail)
    const result = await call(local, signedRequest(receivedEvent()))
    assert.equal(result.status, 200)
    assert.deepEqual(result.body, { ok: true, skipped: true })
    assert.equal(mail.sent.length, 0)
  })

  it('deduplicates Resend retries by svix-id', async () => {
    const mail = fakeMail()
    const local = createInboundForwardHandler(mail)
    const first = await call(local, signedRequest(receivedEvent(), { id: 'msg_retry' }))
    const second = await call(local, signedRequest(receivedEvent(), { id: 'msg_retry' }))
    assert.deepEqual(first.body, { ok: true })
    assert.deepEqual(second.body, { ok: true, duplicate: true })
    assert.equal(mail.sent.length, 1)
  })

  it('returns a generic 502 when Resend throws, without leaking the error', async () => {
    const local = createInboundForwardHandler({
      getReceivedEmail: async () => {
        throw new Error('secret-token-should-not-leak')
      },
      sendEmail: async () => ({ data: { id: 'sent_1' }, error: null }),
    })
    const result = await call(local, signedRequest(receivedEvent(), { id: 'msg_throw' }))
    assert.equal(result.status, 502)
    assert.equal(result.body.error, 'Could not read the received email')
    assert.doesNotMatch(JSON.stringify(result.body), /secret-token-should-not-leak/)
  })

  it('returns a generic 502 when sending the forward throws', async () => {
    const local = createInboundForwardHandler({
      getReceivedEmail: async () => ({ data: sampleEmail, error: null }),
      sendEmail: async () => {
        throw new Error('resend-network-secret')
      },
    })
    const result = await call(local, signedRequest(receivedEvent({
      email_id: '55555555-7520-42d8-8898-ff6fc54ce618',
    }), { id: 'msg_send_throw' }))
    assert.equal(result.status, 502)
    assert.equal(result.body.error, 'Could not forward the email')
    assert.doesNotMatch(JSON.stringify(result.body), /resend-network-secret/)
  })

  it('forwards a received message with the original sender as reply-to', async () => {
    const mail = fakeMail({
      getReceivedEmail: async emailId => {
        assert.equal(emailId, EMAIL_ID)
        return { data: sampleEmail, error: null }
      },
    })
    const local = createInboundForwardHandler(mail)
    const result = await call(local, signedRequest(receivedEvent()))
    assert.equal(result.status, 200)
    assert.equal(mail.sent[0].payload.to, 'moises@vistatechsolutions.io')
    assert.equal(mail.sent[0].payload.replyTo, 'visitor@example.com')
    assert.equal(mail.sent[0].payload.subject, '[RGV AI Coalition] Workshop question')
    assert.match(mail.sent[0].payload.text, /From: Visitor <visitor@example.com>/)
    assert.match(mail.sent[0].payload.html, /Can we book a session\?/)
  })
})
