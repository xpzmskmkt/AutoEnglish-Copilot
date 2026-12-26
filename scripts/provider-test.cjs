'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { provider, buildRequest, normalizeUsage } = require('../src/providers');

const ALLOWLIST = {
  deepseek: 'https://api.deepseek.com/chat/completions',
  qwen: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
  openai: 'https://api.openai.com/v1/chat/completions',
};

test('provider metadata, default, and deep freeze', () => {
  const specs = {
    deepseek: { id: 'deepseek', label: 'DeepSeek Flash', model: 'deepseek-flash', url: ALLOWLIST.deepseek, prefix: 'flash', symbol: '¥', rates: [200, 4, 800] },
    qwen: { id: 'qwen', label: '千问 Flash（北京）', model: 'qwen-flash', url: ALLOWLIST.qwen, prefix: 'qwen', symbol: '¥', rates: [15, 15, 150] },
    openai: { id: 'openai', label: 'OpenAI GPT-6 Luna', model: 'gpt-6-luna', url: ALLOWLIST.openai, prefix: 'openai', symbol: '$', rates: [10, 1, 50] },
  };
  assert.strictEqual(provider(), provider('deepseek'));
  assert.strictEqual(provider(undefined), provider('deepseek'));
  for (const [id, spec] of Object.entries(specs)) {
    const p = provider(id);
    assert.deepEqual(p, spec);
    assert.ok(Object.isFrozen(p) && Object.isFrozen(p.rates));
    assert.throws(() => { p.url = 'https://evil.example'; }, TypeError);
    assert.throws(() => { p.rates[0] = 0; }, TypeError);
  }
});

test('URL allowlist enforces hardcoded HTTPS endpoints', () => {
  for (const [id, url] of Object.entries(ALLOWLIST)) {
    const reqUrl = buildRequest(id, 's', 'u', false).url;
    assert.strictEqual(provider(id).url, url);
    assert.strictEqual(reqUrl, url);
    assert.strictEqual(new URL(reqUrl).protocol, 'https:');
  }
});

test('malformed provider ids throw across exports', () => {
  const badIds = [
    null, '', 'DEEPSEEK', ' deepseek ', 'other', 'toString', '__proto__', 'constructor',
    'valueOf', 'hasOwnProperty', 0, false, {}, ['deepseek'], new String('deepseek'),
    { toString: () => 'deepseek' }, Object.create(null), Symbol('deepseek'),
  ];
  for (const bad of badIds) {
    assert.throws(() => provider(bad));
    assert.throws(() => buildRequest(bad, 's', 'u', false));
    assert.throws(() => normalizeUsage(bad, { prompt_tokens: 1, completion_tokens: 1 }));
  }
});

test('buildRequest payload isolation and automatic flag', () => {
  const messages = [{ role: 'system', content: 'inst' }, { role: 'user', content: 'hi' }];
  assert.deepEqual(buildRequest(undefined, 'inst', 'hi', false), { url: ALLOWLIST.deepseek, body: { model: 'deepseek-flash', messages, thinking: { type: 'enabled' }, reasoning_effort: 'high', max_tokens: 8192 } });
  assert.deepEqual(buildRequest('qwen', 'inst', 'hi', false), { url: ALLOWLIST.qwen, body: { model: 'qwen-flash', messages, enable_thinking: true, thinking_budget: 6144, max_tokens: 8192 } });
  assert.deepEqual(buildRequest('openai', 'inst', 'hi', false), { url: ALLOWLIST.openai, body: { model: 'gpt-6-luna', messages, reasoning_effort: 'high', max_completion_tokens: 8192, store: false } });
  for (const id of Object.keys(ALLOWLIST)) {
    assert.ok(!('response_format' in buildRequest(id, 'inst', 'hi', false).body));
    assert.deepEqual(buildRequest(id, 'inst', 'hi', true).body.response_format, id==='qwen'?undefined:{ type: 'json_object' });
  }
  const r1 = buildRequest('deepseek', 'a', 'b', true);
  r1.body.messages.push({ role: 'assistant', content: 'x' });
  r1.body.thinking.type = 'disabled';
  r1.body.response_format.type = 'text';
  const r2 = buildRequest('deepseek', 'a', 'b', true);
  assert.strictEqual(r2.body.messages.length, 2);
  assert.strictEqual(r2.body.thinking.type, 'enabled');
  assert.strictEqual(r2.body.response_format.type, 'json_object');
});

test('normalizeUsage projection, defaults, isolation, and invalid preservation', () => {
  for (const id of [undefined, 'deepseek', 'qwen', 'openai']) {
    assert.strictEqual(normalizeUsage(id, undefined), undefined);
    assert.strictEqual(normalizeUsage(id, null), undefined);
  }
  assert.deepEqual(normalizeUsage('deepseek', { prompt_tokens: 100, completion_tokens: 20, prompt_cache_hit_tokens: 30, total_tokens: 120, prompt_tokens_details: { cached_tokens: 99 } }), { prompt_tokens: 100, completion_tokens: 20, prompt_cache_hit_tokens: 30 });
  assert.deepEqual(normalizeUsage(undefined, { prompt_tokens: 50, completion_tokens: 10, prompt_tokens_details: { cached_tokens: 40 } }), { prompt_tokens: 50, completion_tokens: 10, prompt_cache_hit_tokens: 0 });
  for (const id of ['qwen', 'openai']) {
    assert.deepEqual(normalizeUsage(id, { prompt_tokens: 80, completion_tokens: 15, prompt_cache_hit_tokens: 77, extra: 1, prompt_tokens_details: { cached_tokens: 25, audio_tokens: 5 } }), { prompt_tokens: 80, completion_tokens: 15, prompt_cache_hit_tokens: 25 });
    assert.deepEqual(normalizeUsage(id, { prompt_tokens: 80, completion_tokens: 15 }), { prompt_tokens: 80, completion_tokens: 15, prompt_cache_hit_tokens: 0 });
    assert.deepEqual(normalizeUsage(id, { prompt_tokens: 80, completion_tokens: 15, prompt_tokens_details: null }), { prompt_tokens: 80, completion_tokens: 15, prompt_cache_hit_tokens: 0 });
  }
  assert.deepEqual(normalizeUsage('deepseek', { prompt_tokens: -1, completion_tokens: '5', prompt_cache_hit_tokens: null }), { prompt_tokens: -1, completion_tokens: '5', prompt_cache_hit_tokens: 0 });
  const bad = normalizeUsage('openai', { prompt_tokens: NaN, completion_tokens: undefined, prompt_tokens_details: { cached_tokens: -3 } });
  assert.ok(Number.isNaN(bad.prompt_tokens));
  assert.strictEqual(bad.completion_tokens, undefined);
  assert.strictEqual(bad.prompt_cache_hit_tokens, -3);
});
