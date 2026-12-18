// test summarize
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { summarize } = require('../src/accuracy');

test('summarize computes equal-weighted average, rounding, and strict below count', () => {
  assert.equal(summarize([{acc:80.01},{acc:80}]).average,80.01);
  const items = [
    { acc: 0 },
    { acc: 79.99 },
    { acc: 80 },
    { acc: 100 },
  ];
  assert.deepEqual(summarize(items, 80), {
    target: 80,
    count: 4,
    average: 65,
    below: 2,
  });

  assert.deepEqual(
    summarize([{ acc: 100 }, { acc: 100 }, { acc: 0 }], 90),
    { target: 90, count: 3, average: 66.67, below: 1 },
  );

  assert.deepEqual(
    summarize([{ acc: 100 }, { acc: 0 }, { acc: 0 }], 50),
    { target: 50, count: 3, average: 33.33, below: 2 },
  );
});

test('summarize ignores non-finite, out-of-range, null, and non-numeric scores', () => {
  const items = [
    { acc: null },
    { acc: undefined },
    { acc: NaN },
    { acc: Infinity },
    { acc: -Infinity },
    { acc: -0.1 },
    { acc: 100.1 },
    { acc: '50' },
    { acc: true },
    { acc: 40 },
    { acc: 60 },
  ];

  assert.deepEqual(summarize(items, 50), {
    target: 50,
    count: 2,
    average: 50,
    below: 1,
  });
});

test('summarize handles empty/all-invalid inputs, default target, and boundary targets', () => {
  assert.deepEqual(summarize([], 75), {
    target: 75,
    count: 0,
    average: null,
    below: 0,
  });

  assert.deepEqual(summarize([{ acc: null }, { acc: -5 }, { acc: 105 }]), {
    target: 100,
    count: 0,
    average: null,
    below: 0,
  });

  assert.deepEqual(summarize([{ acc: 0 }, { acc: 99.5 }, { acc: 100 }]), {
    target: 100,
    count: 3,
    average: 66.5,
    below: 2,
  });

  assert.deepEqual(summarize([{ acc: 0 }, { acc: 50 }], 0), {
    target: 0,
    count: 2,
    average: 25,
    below: 0,
  });
});

test('summarize validates target and does not mutate input items', () => {
  const items = Object.freeze([
    Object.freeze({ acc: 60, weight: 9 }),
    Object.freeze({ acc: 90, weight: 1 }),
    Object.freeze({ acc: null }),
  ]);
  const snapshot = [
    { acc: 60, weight: 9 },
    { acc: 90, weight: 1 },
    { acc: null },
  ];

  assert.deepEqual(summarize(items, 80), {
    target: 80,
    count: 2,
    average: 75,
    below: 1,
  });
  assert.deepEqual(items, snapshot);

  assert.throws(() => summarize(items, -1), RangeError);
  assert.throws(() => summarize(items, 101), RangeError);
  assert.throws(() => summarize(items, 80.5), RangeError);
  assert.throws(() => summarize(items, '80'), RangeError);
  assert.throws(() => summarize(items, null), RangeError);
});
