// rounding tests
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createRatio } = require("../src/accuracy");

function countTrue(plan, n) {
  assert.equal(typeof plan.commit, "function");
  assert.ok(Array.isArray(plan.correct));
  assert.equal(plan.correct.length, n);
  let trues = 0;
  for (const v of plan.correct) {
    assert.equal(typeof v, "boolean");
    if (v) trues += 1;
  }
  return trues;
}

test("default target 100 and 0/100 boundaries", () => {
  for (const [target, expectAllTrue] of [
    [undefined, true],
    [100, true],
    [0, false],
  ]) {
    const ratio = target === undefined ? createRatio() : createRatio(target);
    for (const n of [0, 1, 4]) {
      const plan = ratio.plan(n);
      assert.equal(countTrue(plan, n), expectAllTrue ? n : 0);
      plan.commit();
    }
  }
});

test("fractional quotas match Math.round(total * target / 100)", () => {
  for (const target of [25, 33, 37, 60]) {
    const ratio = createRatio(target);
    let total = 0;
    let trues = 0;
    for (const n of [1, 2, 0, 3, 4, 5]) {
      const plan = ratio.plan(n);
      const added = countTrue(plan, n);
      plan.commit();
      total += n;
      trues += added;
      assert.equal(trues, Math.round((total * target) / 100));
    }
  }
});

test("many singletons stay aligned with cumulative rounding", () => {
  for (const target of [33, 37, 50, 60]) {
    const ratio = createRatio(target);
    let trues = 0;
    for (let total = 1; total <= 40; total += 1) {
      const plan = ratio.plan(1);
      trues += countTrue(plan, 1);
      plan.commit();
      assert.equal(trues, Math.round((total * target) / 100));
    }
  }
});
