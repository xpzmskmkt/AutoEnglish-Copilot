// invalid usage
const test = require('node:test');
const assert = require('node:assert/strict');
const { estimate } = require('../src/ai-cost');

test('returns null for missing or non-object usage', () => {
  assert.equal(estimate(), null);
  assert.equal(estimate(null), null);
  assert.equal(estimate({}), null);
  assert.equal(estimate({ prompt_tokens: 10 }), null);
  assert.equal(estimate({ completion_tokens: 10 }), null);
});

test('returns null for negative, non-finite, or non-numeric counts', () => {
  assert.equal(estimate({ prompt_tokens: -1, completion_tokens: 10 }), null);
  assert.equal(estimate({ prompt_tokens: 10, completion_tokens: -1 }), null);
  assert.equal(estimate({ prompt_tokens: 10, prompt_cache_hit_tokens: -1, completion_tokens: 10 }), null);
  assert.equal(estimate({ prompt_tokens: NaN, completion_tokens: 10 }), null);
  assert.equal(estimate({ prompt_tokens: 10, completion_tokens: Infinity }), null);
  assert.equal(estimate({ prompt_tokens: 10, prompt_cache_hit_tokens: Infinity, completion_tokens: 10 }), null);
  assert.equal(estimate({ prompt_tokens: 'bad', completion_tokens: 10 }), null);
});

test('returns null when cache hits exceed prompt tokens', () => {
  assert.equal(estimate({ prompt_tokens: 10, prompt_cache_hit_tokens: 11, completion_tokens: 5 }), null);
});
