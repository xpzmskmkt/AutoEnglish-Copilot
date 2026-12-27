'use strict'

const test = require('node:test')
const assert = require('assert/strict')
const { checkReply } = require('../src/validator')

function assertInvalidReply(result, raw, secretToken) {
  assert.equal(typeof result, 'object')
  assert.notEqual(result, null)
  assert.deepEqual(Object.keys(result).sort(), ['answer', 'reason'])
  assert.equal(result.answer, null)
  assert.equal(typeof result.reason, 'string')
  assert.ok(result.reason.trim().length > 0)
  assert.equal(result.reason.includes(raw), false)
  if (secretToken) {
    assert.equal(result.reason.includes(secretToken), false)
  }
}

test('returns OK for valid JSON with only answer string', () => {
  const result = checkReply('{"answer":"OK"}', ['OK', 'NO'])
  assert.deepEqual(result, { answer: 'OK', reason: '' })
})

test('rejects invalid JSON without echoing raw reply', () => {
  const raw = 'SECRET_INVALID_JSON_9f8e7d'
  const result = checkReply(raw, ['OK', 'NO'])
  assertInvalidReply(result, raw, raw)
})

test('rejects null answer without echoing raw reply', () => {
  const raw = '{"answer":null}'
  const result = checkReply(raw, ['OK', 'NO'])
  assertInvalidReply(result, raw)
})

test('rejects duplicate options without echoing raw reply', () => {
  const raw = '{"answer":"OK"}'
  const result = checkReply(raw, ['OK', 'NO', 'OK'])
  assertInvalidReply(result, raw)
})

test('rejects reply with length > 300 without echoing raw reply', () => {
  const secret = 'SECRET_LONG_REPLY_9f8e7d'
  const longAnswer = secret + 'A'.repeat(301 - secret.length)
  const raw = JSON.stringify({ answer: longAnswer })
  const result = checkReply(raw, [longAnswer, 'OK'])
  assertInvalidReply(result, raw, secret)
})
