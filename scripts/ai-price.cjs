// pricing
const test = require('node:test');
const assert = require('node:assert/strict');
const { estimate } = require('../src/ai-cost');

test('estimates cost with omitted cache hits defaulting to 0', () => {
  assert.equal(estimate({ prompt_tokens: 1000000, completion_tokens: 1000000 }), 10);
  assert.equal(estimate({ prompt_tokens: 0, completion_tokens: 0 }), 0);
});

test('estimates cost with cache hits and full hit prompts', () => {
  assert.equal(
    estimate({ prompt_tokens: 1000000, prompt_cache_hit_tokens: 500000, completion_tokens: 500000 }),
    5.02
  );
  assert.equal(
    estimate({ prompt_tokens: 1000000, prompt_cache_hit_tokens: 1000000, completion_tokens: 0 }),
    0.04
  );
});

test('rounds small CNY amounts to 8 decimals', () => {
  assert.equal(
    estimate({ prompt_tokens: 2, prompt_cache_hit_tokens: 1, completion_tokens: 1 }),
    0.00001004
  );
  assert.equal(
    estimate({ prompt_tokens: 10, prompt_cache_hit_tokens: 3, completion_tokens: 3 }),
    0.00003812
  );
});
