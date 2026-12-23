import { describe, it, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import { mockRes } from './helpers.js'
import handler, {
  buildForwardPayload,
  createInboundForwardHandler,
  prefixedSubject,
  shouldSkipForward,
} from '../api/inbound-forward.js'

const SECRET_BYTES = crypto.randomBytes(24)
const WEBHOOK_SECRET = `whsec_${SECRET_BYTES.toString('base64')}`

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
      email_id: 'recv_123',
      from: 'visitor@example.com',
      to: ['hello@rgvaicoalition.com'],
      subject: 'Workshop question',
      ...overrides,
    },
  }
}

function signedReq(event, signOptions) {
  const body = typeof event === 'string' ? event : JSON.stringify(event)
  return {
    method: 'POST',
    body,
    headers: sign(body, signOptions),
  }
}

const sampleEmail = {
  id: 'recv_123',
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

describe('inbound forward helpers', () => {
  it('prefixes the subject once', () => {
    assert.equal(prefixedSubject('Hello'), '[RGV AI Coalition] Hello')
    assert.equal(prefixedSubject('[RGV AI Coalition] Hello'), '[RGV AI Coalition] Hello')
    assert.equal(prefixedSubject(''), '[RGV AI Coalition] (no subject)')
  })

  it('skips mail from hello@ and messages that already carry a loop header', () => {
    assert.equal(shouldSkipForward({ from: 'RGV AI Coalition <hello@rgvaicoalition.com>' }), true)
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
  })

  it('rejects non-POST requests', async () => {
    const res = mockRes()
    await handler({ method: 'GET', headers: {}, body: '' }, res)
    assert.equal(res.statusCode, 405)
    assert.equal(res.body.error, 'Method not allowed')
  })

  it('fails closed when the webhook secret is missing', async () => {
    delete process.env.RESEND_WEBHOOK_SECRET
    const res = mockRes()
    await handler(signedReq(receivedEvent()), res)
    assert.equal(res.statusCode, 500)
    assert.equal(res.body.error, 'Inbound forwarding is not configured')
    assert.doesNotMatch(JSON.stringify(res.body), /whsec_|re_test/)
  })

  it('fails closed when the API key is missing', async () => {
    delete process.env.RESEND_API_KEY
    const res = mockRes()
    await handler(signedReq(receivedEvent()), res)
    assert.equal(res.statusCode, 500)
    assert.equal(res.body.error, 'Inbound forwarding is not configured')
  })

  it('rejects a request with missing signature headers', async () => {
    const res = mockRes()
    await handler({ method: 'POST', body: JSON.stringify(receivedEvent()), headers: {} }, res)
    assert.equal(res.statusCode, 401)
  })

  it('rejects an invalid signature', async () => {
    const req = signedReq(receivedEvent())
    req.headers['svix-signature'] = 'v1,AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='
    const res = mockRes()
    await handler(req, res)
    assert.equal(res.statusCode, 401)
  })

  it('rejects an expired timestamp', async () => {
    const res = mockRes()
    await handler(signedReq(receivedEvent(), { timestamp: Math.floor(Date.now() / 1000) - 6 * 60 }), res)
    assert.equal(res.statusCode, 401)
  })

  it('accepts a valid signature', async () => {
    const sent = []
    const local = createInboundForwardHandler({
      getReceivedEmail: async () => ({ data: sampleEmail, error: null }),
      sendEmail: async payload => {
        sent.push(payload)
        return { data: { id: 'sent_1' }, error: null }
      },
    })
    const res = mockRes()
    await local(signedReq(receivedEvent()), res)
    assert.equal(res.statusCode, 200)
    assert.deepEqual(res.body, { ok: true })
    assert.equal(sent.length, 1)
  })

  it('ignores events that are not email.received', async () => {
    const res = mockRes()
    await handler(signedReq({ type: 'email.delivered', data: { email_id: 'x' } }), res)
    assert.equal(res.statusCode, 200)
    assert.deepEqual(res.body, { ok: true, ignored: true })
  })

  it('does not forward mail sent by hello@', async () => {
    let fetched = 0
    const local = createInboundForwardHandler({
      getReceivedEmail: async () => {
        fetched += 1
        return { data: sampleEmail, error: null }
      },
      sendEmail: async () => ({ data: { id: 'sent_1' }, error: null }),
    })
    const res = mockRes()
    await local(signedReq(receivedEvent({ from: 'hello@rgvaicoalition.com' })), res)
    assert.equal(res.statusCode, 200)
    assert.deepEqual(res.body, { ok: true, skipped: true })
    assert.equal(fetched, 0)
  })

  it('does not forward a message that already has the loop header', async () => {
    let sent = 0
    const local = createInboundForwardHandler({
      getReceivedEmail: async () => ({
        data: {
          ...sampleEmail,
          headers: { ...sampleEmail.headers, 'x-rgvai-forwarded': 'inbound-forward' },
        },
        error: null,
      }),
      sendEmail: async () => {
        sent += 1
        return { data: { id: 'sent_1' }, error: null }
      },
    })
    const res = mockRes()
    await local(signedReq(receivedEvent()), res)
    assert.equal(res.statusCode, 200)
    assert.deepEqual(res.body, { ok: true, skipped: true })
    assert.equal(sent, 0)
  })

  it('forwards a received message with the original sender as reply-to', async () => {
    const sent = []
    const local = createInboundForwardHandler({
      getReceivedEmail: async emailId => {
        assert.equal(emailId, 'recv_123')
        return { data: sampleEmail, error: null }
      },
      sendEmail: async payload => {
        sent.push(payload)
        return { data: { id: 'sent_1' }, error: null }
      },
    })
    const res = mockRes()
    await local(signedReq(receivedEvent()), res)
    assert.equal(res.statusCode, 200)
    assert.equal(sent[0].to, 'moises@vistatechsolutions.io')
    assert.equal(sent[0].replyTo, 'visitor@example.com')
    assert.equal(sent[0].subject, '[RGV AI Coalition] Workshop question')
    assert.match(sent[0].text, /From: Visitor <visitor@example.com>/)
    assert.match(sent[0].html, /Can we book a session\?/)
  })
})
