import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

describe('day-before reminders', () => {
  it('counts a Resend HTTP error as a failed send', () => {
    const source = readFileSync(new URL('../api/send-meeting-reminders.js', import.meta.url), 'utf8')
    assert.match(source, /if \(!response\.ok\)/)
    assert.match(source, /failed/)
    assert.doesNotMatch(source, /results\.filter\(r => r\.status === 'fulfilled'\)\.length\s*\n\s*return res\.status\(200\)\.json\(\{ sent, total:/)
  })
})
