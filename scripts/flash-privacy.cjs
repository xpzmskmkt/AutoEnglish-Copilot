// node:test consent and redaction cases
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createFlash } = require('../src/flash');

const KEY = 'demo-key-example123';

function makeStore(initial = null) {
  let state = initial ? { ...initial } : null;
  const saves = [];
  return {
    load() {
      return state ? { ...state } : null;
    },
    save(next) {
      state = next ? { ...next } : null;
      if (state) saves.push({ ...state });
    },
    getState() {
      return state ? { ...state } : null;
    },
    saves,
  };
}

function makeAsk(opts) {
  const created = createFlash(opts);
  return typeof created === 'function' ? created : created.ask;
}

test('no consent never sends or spends', async () => {
  const store = makeStore(null);
  let sendCalls = 0;

  const ask = makeAsk({
    load: store.load,
    save: store.save,
    day: () => '2026-01-01',
    send: async () => {
      sendCalls += 1;
      return 'should-not-send';
    },
  });

  const deniedFalse = await ask({ key: KEY, text: 'hello', consent: false });
  assert.equal(deniedFalse.ok, false);
  assert.ok(typeof deniedFalse.error === 'string' && deniedFalse.error.length > 0);
  assert.equal(JSON.stringify(deniedFalse).includes(KEY), false);

  const deniedMissing = await ask({ key: KEY, text: 'hello' });
  assert.equal(deniedMissing.ok, false);
  assert.ok(typeof deniedMissing.error === 'string' && deniedMissing.error.length > 0);
  assert.equal(JSON.stringify(deniedMissing).includes(KEY), false);

  assert.equal(sendCalls, 0);
  assert.equal(store.saves.length, 0);
  assert.equal(store.getState(), null);
});

test('blank input never sends or spends', async () => {
  const store = makeStore(null);
  let sendCalls = 0;

  const ask = makeAsk({
    load: store.load,
    save: store.save,
    day: () => '2026-01-01',
    send: async () => {
      sendCalls += 1;
      return 'should-not-send';
    },
  });

  for (const text of ['', '   \t\n  ']) {
    const res = await ask({ key: KEY, text, consent: true });
    assert.equal(res.ok, false);
    assert.ok(typeof res.error === 'string' && res.error.length > 0);
    assert.equal(JSON.stringify(res).includes(KEY), false);
  }

  assert.equal(sendCalls, 0);
  assert.equal(store.saves.length, 0);
  assert.equal(store.getState(), null);
});

test('send failure does not leak key', async () => {
  const store = makeStore(null);
  let sendCalls = 0;

  const ask = makeAsk({
    load: store.load,
    save: store.save,
    day: () => '2026-01-01',
    send: async () => {
      sendCalls += 1;
      throw new Error('upstream auth failed for ' + KEY + ' (retry key=' + KEY + ')');
    },
  });

  const res = await ask({ key: KEY, text: 'hello', consent: true });
  assert.equal(sendCalls, 1);
  assert.equal(res.ok, false);
  assert.ok(typeof res.error === 'string' && res.error.length > 0);
  assert.equal(res.error.includes(KEY), false);
  assert.equal(JSON.stringify(res).includes(KEY), false);
});
