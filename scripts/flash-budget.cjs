// node:test budget cases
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

test('reserves 2 cents before send', async () => {
  const store = makeStore(null);
  let stateDuringSend = null;
  let sendCalls = 0;

  const ask = makeAsk({
    load: store.load,
    save: store.save,
    day: () => '2026-01-01',
    send: async (key, text) => {
      sendCalls += 1;
      stateDuringSend = store.getState();
      assert.equal(key, KEY);
      assert.equal(text, 'hello');
      return 'world';
    },
  });

  const res = await ask({ key: KEY, text: 'hello', consent: true });
  assert.equal(sendCalls, 1);
  assert.ok(stateDuringSend !== null);
  assert.equal(stateDuringSend.date, '2026-01-01');
  assert.equal(stateDuringSend.spent, 2);
  assert.equal(res.ok, true);
  assert.equal(res.answer, 'world');
  assert.equal(store.getState().date, '2026-01-01');
  assert.equal(store.getState().spent, 2);
});

test('stops at 100 cents even with concurrent requests', async () => {
  const store = makeStore(null);
  let sendCalls = 0;

  const ask = makeAsk({
    load: store.load,
    save: store.save,
    day: () => '2026-01-01',
    send: async (_key, text) => {
      sendCalls += 1;
      return new Promise((resolve) => {
        setImmediate(() => resolve('ans:' + text));
      });
    },
  });

  const requests = Array.from({ length: 60 }, (_, i) =>
    ask({ key: KEY, text: 'q' + i, consent: true })
  );
  const results = await Promise.all(requests);

  const okResults = results.filter((r) => r && r.ok === true);
  const failResults = results.filter((r) => r && r.ok === false);
  assert.equal(okResults.length, 50);
  assert.equal(failResults.length, 10);
  assert.equal(sendCalls, 50);
  assert.equal(store.getState().date, '2026-01-01');
  assert.equal(store.getState().spent, 100);
  assert.ok(store.saves.every((s) => Number.isInteger(s.spent) && s.spent >= 0 && s.spent <= 100));
  for (const r of failResults) {
    assert.ok(typeof r.error === 'string' && r.error.length > 0);
  }
});

test('does not exceed 100 cents when remaining budget is below 2 cents', async () => {
  const store = makeStore({ date: '2026-01-01', spent: 99 });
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

  const res = await ask({ key: KEY, text: 'over-cap', consent: true });
  assert.equal(res.ok, false);
  assert.ok(typeof res.error === 'string' && res.error.length > 0);
  assert.equal(sendCalls, 0);
  assert.equal(store.getState().spent, 99);
});

test('resets daily budget on a new day', async () => {
  const store = makeStore({ date: '2026-01-01', spent: 100 });
  let currentDay = '2026-01-01';
  let sendCalls = 0;

  const ask = makeAsk({
    load: store.load,
    save: store.save,
    day: () => currentDay,
    send: async () => {
      sendCalls += 1;
      return 'fresh';
    },
  });

  const blocked = await ask({ key: KEY, text: 'same-day', consent: true });
  assert.equal(blocked.ok, false);
  assert.ok(typeof blocked.error === 'string' && blocked.error.length > 0);
  assert.equal(sendCalls, 0);
  assert.equal(store.getState().spent, 100);

  currentDay = '2026-01-02';
  const allowed = await ask({ key: KEY, text: 'next-day', consent: true });
  assert.equal(allowed.ok, true);
  assert.equal(allowed.answer, 'fresh');
  assert.equal(sendCalls, 1);
  assert.equal(store.getState().date, '2026-01-02');
  assert.equal(store.getState().spent, 2);
});
