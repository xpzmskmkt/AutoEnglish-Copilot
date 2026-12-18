'use strict'
// state transition tests
const test = require('node:test')
const assert = require('node:assert/strict')
const { createAlerts } = require('../src/alerts')

function state(running, manual = 0, extra = {}) {
  return { running, tally: { manual }, ...extra }
}

test('idle states return null and do not fire manual when not running', () => {
  const alert = createAlerts()
  assert.equal(alert(state(false, 0)), null)
  assert.equal(alert(state(false, 0)), null)
  assert.equal(alert(state(false, 2)), null)
})

test('fires end once on running true to false', () => {
  const alert = createAlerts()
  assert.equal(alert(state(false, 0)), null)
  assert.equal(alert(state(true, 0)), null)
  assert.equal(alert(state(true, 0)), null)
  assert.equal(alert(state(false, 0)), 'end')
  assert.equal(alert(state(false, 0)), null)
})

test('fires end once on aborted run', () => {
  const alert = createAlerts()
  assert.equal(alert(state(true, 0)), null)
  assert.equal(alert(state(false, 0, { aborted: true })), 'end')
  assert.equal(alert(state(false, 0, { aborted: true })), null)
})

test('fires manual once per run when running and tally.manual > 0', () => {
  const alert = createAlerts()
  assert.equal(alert(state(true, 0)), null)
  assert.equal(alert(state(true, 1)), 'manual')
  assert.equal(alert(state(true, 1)), null)
  assert.equal(alert(state(true, 3)), null)
  assert.equal(alert(state(false, 3)), 'end')
  assert.equal(alert(state(false, 3)), null)
})

test('resets per-run alerts across consecutive runs', () => {
  const alert = createAlerts()
  assert.equal(alert(state(true, 1)), 'manual')
  assert.equal(alert(state(true, 2)), null)
  assert.equal(alert(state(false, 2)), 'end')
  assert.equal(alert(state(false, 2)), null)

  assert.equal(alert(state(true, 0)), null)
  assert.equal(alert(state(true, 1)), 'manual')
  assert.equal(alert(state(true, 1)), null)
  assert.equal(alert(state(false, 1, { aborted: true })), 'end')
  assert.equal(alert(state(false, 1, { aborted: true })), null)
})

test('separate createAlerts instances maintain independent state', () => {
  const a = createAlerts()
  const b = createAlerts()
  assert.equal(a(state(true, 0)), null)
  assert.equal(b(state(false, 0)), null)
  assert.equal(a(state(true, 1)), 'manual')
  assert.equal(b(state(true, 1)), 'manual')
  assert.equal(a(state(false, 1)), 'end')
  assert.equal(b(state(true, 2)), null)
  assert.equal(b(state(false, 2)), 'end')
})
