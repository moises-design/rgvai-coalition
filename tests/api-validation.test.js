import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { mockReq, mockRes } from './helpers.js'

const stub = http.createServer((req, res) => {
  res.writeHead(500, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify({ message: 'stubbed database' }))
})
await new Promise(resolve => stub.listen(0, '127.0.0.1', resolve))
process.env.VITE_SUPABASE_URL = `http://127.0.0.1:${stub.address().port}`
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key'

let join
let frontDesk
let magicLink
let showcase
let meeting
let announcements
let sendMagicLinkSource

after(() => stub.close())

before(async () => {
  join = (await import('../api/join.js')).default
  frontDesk = (await import('../api/front-desk-review.js')).default
  magicLink = (await import('../api/send-magic-link.js')).default
  showcase = (await import('../api/showcase.js')).default
  meeting = (await import('../api/meeting.js')).default
  announcements = (await import('../api/announcements.js')).default
  sendMagicLinkSource = await import('node:fs').then(fs => fs.readFileSync(new URL('../api/send-magic-link.js', import.meta.url), 'utf8'))
})

describe('public API validation', () => {
  it('rejects a join with no name', async () => {
    const res = mockRes()
    await join(mockReq({ body: {} }), res)
    assert.equal(res.statusCode, 400)
    assert.equal(res.body.error, 'Full name is required.')
  })

  it('rejects a front desk review with no name or clinic', async () => {
    const res = mockRes()
    await frontDesk(mockReq({ body: {} }), res)
    assert.equal(res.statusCode, 400)
    assert.equal(res.body.error, 'Name and clinic are required')
  })

  it('rejects a magic-link request with a missing email', async () => {
    const res = mockRes()
    await magicLink(mockReq({ body: {} }), res)
    assert.equal(res.statusCode, 400)
    assert.equal(res.body.error, 'Email required')
  })

  it('rejects a magic-link request with an invalid email before looking up members', async () => {
    const res = mockRes()
    await magicLink(mockReq({ body: { email: 'not-an-email' } }), res)
    assert.equal(res.statusCode, 400)
    assert.equal(res.body.error, 'Enter a valid email address.')
  })

  it('rejects a showcase entry whose link is not https', async () => {
    const res = mockRes()
    await showcase(mockReq({
      body: { title: 'Demo', url: 'javascript:alert(1)', blurb: 'A project' },
    }), res)
    assert.equal(res.statusCode, 400)
    assert.match(res.body.error, /https/)
  })

  it('does not crash when a meeting save arrives with no body', async () => {
    process.env.ADMIN_PASSWORD = 'admin-test-password'
    const res = mockRes()
    await meeting(mockReq({
      body: undefined,
      headers: { 'x-admin-token': 'admin-test-password' },
    }), res)
    assert.equal(res.statusCode, 400)
    assert.equal(res.body.error, 'Date, time, and location are required')
  })

  it('does not crash when an announcement arrives with no body', async () => {
    process.env.ADMIN_PASSWORD = 'admin-test-password'
    const res = mockRes()
    await announcements(mockReq({
      body: undefined,
      headers: { 'x-admin-token': 'admin-test-password' },
    }), res)
    assert.equal(res.statusCode, 400)
    assert.equal(res.body.error, 'Title and body are required')
  })
})

describe('missing database settings', () => {
  it('lets API modules load when Supabase env vars are absent', async () => {
    const { spawnSync } = await import('node:child_process')
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', "await import('./api/join.js'); await import('./api/send-magic-link.js'); await import('./api/front-desk-review.js'); console.log('loaded')"], {
      cwd: new URL('..', import.meta.url),
      env: { ...process.env, VITE_SUPABASE_URL: '', SUPABASE_SERVICE_ROLE_KEY: '' },
      encoding: 'utf8',
    })
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /loaded/)
  })
})

describe('magic link redirect', () => {
  it('asks Supabase to send the member to /member, not the home page', () => {
    assert.match(sendMagicLinkSource, /redirectTo:\s*MEMBER_REDIRECT/)
    assert.match(sendMagicLinkSource, /MEMBER_REDIRECT = 'https:\/\/rgvaicoalition.com\/member'/)
    assert.doesNotMatch(sendMagicLinkSource, /options:\s*\{\s*redirect_to:/)
  })
})
