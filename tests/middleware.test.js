import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { isStaticAsset } from '../middleware.js'

describe('middleware static assets', () => {
  it('serves workshop event photos from the documented public folder', () => {
    assert.equal(isStaticAsset('/workshop-events/session.jpg'), true)
    assert.equal(isStaticAsset('/workshop-events/nested/photo.webp'), true)
  })

  it('still serves the existing public prefixes and root files', () => {
    assert.equal(isStaticAsset('/ai-for-healthcare/slide-01.jpg'), true)
    assert.equal(isStaticAsset('/founder/moises.webp'), true)
    assert.equal(isStaticAsset('/learn/qr-learn.png'), true)
    assert.equal(isStaticAsset('/host-a-workshop.pdf'), true)
  })

  it('does not treat unknown dotted paths as files', () => {
    assert.equal(isStaticAsset('/wp-login.php'), false)
    assert.equal(isStaticAsset('/foo.pdf'), false)
  })
})
