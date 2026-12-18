// state tests
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createRatio } = require("../src/accuracy");

function countTrue(arr) {
  return arr.filter(Boolean).length;
}

test("planning does not affect counts and abandoned plans are ignored", () => {
  const ratio = createRatio(50);

  const preview1 = ratio.plan(1);
  const preview2 = ratio.plan(1);
  assert.equal(countTrue(preview1.correct), 1);
  assert.equal(countTrue(preview2.correct), 1);

  ratio.plan(5);
  ratio.plan(3);

  const p1 = ratio.plan(1);
  assert.equal(countTrue(p1.correct), 1);
  p1.commit();

  ratio.plan(4);

  const p2 = ratio.plan(1);
  assert.equal(countTrue(p2.correct), 0);
  p2.commit();

  const p3 = ratio.plan(2);
  assert.equal(countTrue(p3.correct), 1);
  p3.commit();
});

test("repeated commit of the same plan is idempotent", () => {
  const ratio = createRatio(50);

  const p1 = ratio.plan(1);
  assert.equal(countTrue(p1.correct), 1);
  p1.commit();
  p1.commit();
  p1.commit();

  const p2 = ratio.plan(1);
  assert.equal(countTrue(p2.correct), 0);
  p2.commit();
  p2.commit();

  const p3 = ratio.plan(1);
  assert.equal(countTrue(p3.correct), 1);
  p3.commit();

  const empty = ratio.plan(0);
  assert.deepEqual(empty.correct, []);
  empty.commit();
  empty.commit();

  const p4 = ratio.plan(1);
  assert.equal(countTrue(p4.correct), 0);
  p4.commit();
});

test("accumulators keep isolated local state", () => {
  const a = createRatio(50);
  const b = createRatio(50);

  const pa = a.plan(1);
  assert.equal(countTrue(pa.correct), 1);
  pa.commit();

  assert.equal(countTrue(a.plan(1).correct), 0);
  assert.equal(countTrue(b.plan(1).correct), 1);
});

test("invalid targets throw", () => {
  for (const bad of [-1, 37.5, -0.1, 100.1, 101, Number.NaN, Infinity, -Infinity]) {
    assert.throws(() => createRatio(bad));
  }
});
