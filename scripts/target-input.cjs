// test normalizeTarget
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeTarget } = require('../src/accuracy');

test('normalizeTarget defaults undefined to 100 and accepts integers 0..100', () => {
  assert.equal(normalizeTarget(), 100);
  assert.equal(normalizeTarget(undefined), 100);
  assert.equal(normalizeTarget(0), 0);
  assert.equal(normalizeTarget(42), 42);
  assert.equal(normalizeTarget(100), 100);
});

test('normalizeTarget rejects invalid values with RangeError', () => {
  const invalid = [
    -1,
    101,
    0.5,
    99.9,
    NaN,
    Infinity,
    -Infinity,
    null,
    '',
    '50',
    '100',
    true,
    false,
    {},
    [50],
  ];

  for (const value of invalid) {
    assert.throws(() => normalizeTarget(value), RangeError);
  }
});
