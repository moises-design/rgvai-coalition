import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { httpsUrl, readBody } from '../api/_guard.js'
import { ticketLink, meetingHasPassed, escapeHtml } from '../api/_email.js'

describe('readBody', () => {
  it('returns an empty object when the body is missing or not a plain object', () => {
    assert.deepEqual(readBody({}), {})
    assert.deepEqual(readBody({ body: null }), {})
    assert.deepEqual(readBody({ body: 'name=x' }), {})
    assert.deepEqual(readBody({ body: ['x'] }), {})
  })

  it('returns the JSON object when present', () => {
    assert.deepEqual(readBody({ body: { email: 'a@b.co' } }), { email: 'a@b.co' })
  })
})

describe('httpsUrl', () => {
  it('accepts a normal https address', () => {
    assert.equal(httpsUrl('https://example.com/path'), 'https://example.com/path')
  })

  it('rejects javascript, http, and malformed values', () => {
    assert.equal(httpsUrl('javascript:alert(1)'), '')
    assert.equal(httpsUrl('http://example.com'), '')
    assert.equal(httpsUrl('https://localhost'), '')
    assert.equal(httpsUrl('not a url'), '')
  })
})

describe('email helpers', () => {
  it('escapes HTML in email content', () => {
    assert.equal(escapeHtml('<script>"x"&'), '&lt;script&gt;&quot;x&quot;&amp;')
  })

  it('keeps ticket links only when they are https', () => {
    assert.equal(ticketLink({ ticket_url: 'https://tickets.example.com/e/1' }), 'https://tickets.example.com/e/1')
    assert.equal(ticketLink({ ticket_url: 'javascript:alert(1)' }), '')
  })

  it('treats an unreadable meeting date as not passed', () => {
    assert.equal(meetingHasPassed({ event_date: 'soon', event_time: 'tonight' }), false)
  })
})
