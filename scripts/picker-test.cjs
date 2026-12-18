'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { markup, script } = require('../src/provider-picker');

function createStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { map.set(String(k), String(v)); },
    removeItem(k) { map.delete(k); },
    clear() { map.clear(); }
  };
}

function mount(opts = {}) {
  const listeners = new Map();
  const select = {
    value: 'deepseek',
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatch(type) {
      for (const fn of listeners.get(type) || []) fn();
    }
  };
  const hint = { textContent: '' };
  const els = { aiProvider: select, providerHint: hint };
  const $ = (id) => els[id] || null;
  const sandbox = {};
  if ('storageGetter' in opts) {
    Object.defineProperty(sandbox, 'localStorage', { get: opts.storageGetter });
  } else if ('storage' in opts) {
    sandbox.localStorage = opts.storage;
  }
  const ctx = vm.createContext(sandbox);
  vm.runInContext(script, ctx);
  const events = [];
  const getProvider = ctx.installProviderPicker($, (id) => events.push(id));
  return { select, hint, events, getProvider };
}

test('markup exports accessible picker, scoped 13px CSS, and no links', () => {
  assert.equal(typeof markup, 'string');
  assert.equal(typeof script, 'string');
  assert.match(markup, /<label[^>]*for="aiProvider"[^>]*>服务商<\/label>/);
  assert.match(markup, /<select[^>]*id="aiProvider"[^>]*aria-describedby="providerHint"/);
  assert.match(markup, /<option value="deepseek" selected>DeepSeek Flash<\/option>/);
  assert.match(markup, /<option value="qwen">千问 Flash（北京）<\/option>/);
  assert.match(markup, /<option value="openai">OpenAI GPT-6 Luna<\/option>/);
  assert.match(markup, /<p[^>]*class="hint"[^>]*id="providerHint"/);
  assert.match(markup, /\.provider-picker\{[^}]*font-size:13px/);
  assert.match(markup, /@media/);
  assert.doesNotMatch(markup + script, /https?:\/\/|<a\b|href=|fetch\b|XMLHttpRequest|WebSocket|toString\(\)/i);
});

test('selection updates dynamic hints and calls onChange synchronously', () => {
  const storage = createStorage();
  const { select, hint, events, getProvider } = mount({ storage });
  assert.equal(getProvider(), 'deepseek');
  assert.equal(select.value, 'deepseek');
  assert.deepEqual(events, ['deepseek']);
  assert.match(hint.textContent, /deepseek-flash/);

  select.value = 'qwen';
  select.dispatch('change');
  assert.equal(getProvider(), 'qwen');
  assert.deepEqual(events, ['deepseek', 'qwen']);
  assert.match(hint.textContent, /qwen-flash/);
  assert.match(hint.textContent, /北京/);
  assert.match(hint.textContent, /Key/);

  select.value = 'openai';
  select.dispatch('change');
  assert.equal(getProvider(), 'openai');
  assert.deepEqual(events, ['deepseek', 'qwen', 'openai']);
  assert.match(hint.textContent, /gpt-6-luna/);
  assert.match(hint.textContent, /仅限支持地区/);
  assert.match(hint.textContent, /中国大陆不可用/);
  assert.match(hint.textContent, /订阅不含 API 费用/);

  select.dispatch('change');
  assert.deepEqual(events, ['deepseek', 'qwen', 'openai']);
});

test('persists valid provider and handles unavailable storage', () => {
  const storage = createStorage();
  const first = mount({ storage });
  first.select.value = 'qwen';
  first.select.dispatch('change');
  assert.equal(storage.getItem('autolearn.aiProvider.v1'), 'qwen');

  const second = mount({ storage });
  assert.equal(second.getProvider(), 'qwen');
  assert.equal(second.select.value, 'qwen');
  assert.deepEqual(second.events, ['qwen']);
  assert.match(second.hint.textContent, /qwen-flash/);

  const noStorage = mount({});
  assert.equal(noStorage.getProvider(), 'deepseek');
  noStorage.select.value = 'openai';
  noStorage.select.dispatch('change');
  assert.equal(noStorage.getProvider(), 'openai');

  const throwingGetter = mount({ storageGetter() { throw new Error('SecurityError'); } });
  assert.equal(throwingGetter.getProvider(), 'deepseek');
  throwingGetter.select.value = 'qwen';
  throwingGetter.select.dispatch('change');
  assert.equal(throwingGetter.getProvider(), 'qwen');

  const throwingMethods = mount({
    storage: {
      getItem() { throw new Error('read'); },
      setItem() { throw new Error('write'); }
    }
  });
  assert.equal(throwingMethods.getProvider(), 'deepseek');
  throwingMethods.select.value = 'openai';
  throwingMethods.select.dispatch('change');
  assert.equal(throwingMethods.getProvider(), 'openai');
});

test('privacy: stores only provider id and avoids global DOM or network', () => {
  assert.doesNotMatch(script, /\b(document|window|globalThis|fetch|XMLHttpRequest|WebSocket)\b/);
  const storage = createStorage();
  const mounted = mount({ storage });
  mounted.select.value = 'openai';
  mounted.select.dispatch('change');
  assert.deepEqual([...storage.map.keys()], ['autolearn.aiProvider.v1']);
  assert.equal(storage.map.get('autolearn.aiProvider.v1'), 'openai');
});

test('defaults unknown stored id to deepseek and rejects invalid switch', () => {
  const s1 = createStorage({ 'autolearn.aiProvider.v1': 'claude' });
  const m1 = mount({ storage: s1 });
  assert.equal(m1.getProvider(), 'deepseek');
  assert.equal(m1.select.value, 'deepseek');
  assert.deepEqual(m1.events, ['deepseek']);

  const s2 = createStorage({ 'autolearn.aiProvider.v1': '__proto__' });
  const m2 = mount({ storage: s2 });
  assert.equal(m2.getProvider(), 'deepseek');

  m1.select.value = 'qwen';
  m1.select.dispatch('change');
  for (const bad of ['bogus', '', 'constructor', 'toString']) {
    m1.select.value = bad;
    m1.select.dispatch('change');
    assert.equal(m1.getProvider(), 'qwen');
    assert.equal(m1.select.value, 'qwen');
    assert.equal(s1.getItem('autolearn.aiProvider.v1'), 'qwen');
    assert.match(m1.hint.textContent, /qwen-flash/);
  }
  assert.deepEqual(m1.events, ['deepseek', 'qwen']);
});
