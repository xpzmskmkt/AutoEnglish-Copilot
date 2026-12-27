'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { nextAttempt, skip, day } = require('../src/progress-state');

const DAY1 = Date.UTC(2026, 5, 15, 6, 10, 0);
const DAY1_LATER = DAY1 + 5 * 60 * 1000;
const DAY2 = DAY1 + 24 * 60 * 60 * 1000;

function applyAttempt(previous, note, nowMs) {
  const result = nextAttempt(previous, note, nowMs);
  assert.equal(typeof result, 'object');
  assert.notEqual(result, null);
  const today = day(nowMs);
  const hasToday = Object.values(result).includes(today);
  return {
    ...(hasToday ? {} : { day: today }),
    ...note,
    ...result,
  };
}

function makeLegacyMediaLoad(nowMs) {
  const base = applyAttempt(null, { status: 'incomplete', reason: 'other' }, nowMs);
  const legacy = {
    ...base,
    status: 'incomplete',
    reason: 'media_load',
    tries: 3,
  };
  delete legacy.techTries;
  return legacy;
}

test('day(nowMs) is stable within a day and changes on rollover', () => {
  const d1 = day(DAY1);
  assert.equal(typeof d1, 'string');
  assert.ok(d1.length > 0);
  assert.equal(day(DAY1_LATER), d1);
  assert.notEqual(day(DAY2), d1);
});

test('same-day media_load and launch_fail/loading count only as techTries and cap at 3', () => {
  const r1 = applyAttempt(null, { status: 'incomplete', reason: 'media_load' }, DAY1);
  assert.equal(r1.techTries, 1);
  assert.equal(r1.tries ?? 0, 0);
  assert.equal(skip(r1, 'both', DAY1), false);

  const r2 = applyAttempt(r1, { status: 'launch_fail', reason: 'loading' }, DAY1_LATER);
  assert.equal(r2.techTries, 2);
  assert.equal(r2.tries ?? 0, 0);
  assert.equal(skip(r2, 'both', DAY1_LATER), false);

  const r3 = applyAttempt(r2, { status: 'incomplete', reason: 'media_load' }, DAY1_LATER);
  assert.equal(r3.techTries, 3);
  assert.equal(r3.tries ?? 0, 0);
  assert.equal(skip(r3, 'both', DAY1_LATER), true);

  const lf1 = applyAttempt(null, { status: 'launch_fail', reason: 'loading' }, DAY1);
  assert.equal(lf1.techTries, 1);
  assert.equal(lf1.tries ?? 0, 0);
  assert.equal(skip(lf1, 'both', DAY1), false);

  const lf2 = applyAttempt(lf1, { status: 'launch_fail', reason: 'loading' }, DAY1_LATER);
  assert.equal(lf2.techTries, 2);
  assert.equal(lf2.tries ?? 0, 0);
  assert.equal(skip(lf2, 'both', DAY1_LATER), false);

  const lf3 = applyAttempt(lf2, { status: 'launch_fail', reason: 'loading' }, DAY1_LATER);
  assert.equal(lf3.techTries, 3);
  assert.equal(lf3.tries ?? 0, 0);
  assert.equal(skip(lf3, 'both', DAY1_LATER), true);
});

test('ordinary incomplete counts toward tries only and caps at 3', () => {
  const o1 = applyAttempt(null, { status: 'incomplete', reason: 'content_missing' }, DAY1);
  assert.equal(o1.tries, 1);
  assert.equal(o1.techTries ?? 0, 0);
  assert.equal(skip(o1, 'both', DAY1), false);

  const o2 = applyAttempt(o1, { status: 'incomplete', reason: 'content_missing' }, DAY1_LATER);
  assert.equal(o2.tries, 2);
  assert.equal(o2.techTries ?? 0, 0);
  assert.equal(skip(o2, 'both', DAY1_LATER), false);

  const o3 = applyAttempt(o2, { status: 'incomplete', reason: 'content_missing' }, DAY1_LATER);
  assert.equal(o3.tries, 3);
  assert.equal(o3.techTries ?? 0, 0);
  assert.equal(skip(o3, 'both', DAY1_LATER), true);
});

test('techTries and ordinary tries cap independently on the same day', () => {
  const s1 = applyAttempt(null, { status: 'incomplete', reason: 'content_missing' }, DAY1);
  const s2 = applyAttempt(s1, { status: 'incomplete', reason: 'content_missing' }, DAY1_LATER);
  assert.equal(s2.tries, 2);
  assert.equal(s2.techTries ?? 0, 0);
  assert.equal(skip(s2, 'both', DAY1_LATER), false);

  const s3 = applyAttempt(s2, { status: 'incomplete', reason: 'media_load' }, DAY1_LATER);
  assert.equal(s3.tries, 2);
  assert.equal(s3.techTries, 1);
  assert.equal(skip(s3, 'both', DAY1_LATER), false);

  const s4 = applyAttempt(s3, { status: 'launch_fail', reason: 'loading' }, DAY1_LATER);
  assert.equal(s4.tries, 2);
  assert.equal(s4.techTries, 2);
  assert.equal(skip(s4, 'both', DAY1_LATER), false);

  const techCapped = applyAttempt({ ...s4 }, { status: 'incomplete', reason: 'media_load' }, DAY1_LATER);
  assert.equal(techCapped.tries, 2);
  assert.equal(techCapped.techTries, 3);
  assert.equal(skip(techCapped, 'both', DAY1_LATER), true);

  const ordCapped = applyAttempt({ ...s4 }, { status: 'incomplete', reason: 'content_missing' }, DAY1_LATER);
  assert.equal(ordCapped.tries, 3);
  assert.equal(ordCapped.techTries, 2);
  assert.equal(skip(ordCapped, 'both', DAY1_LATER), true);
});

test('legacy media_load record with tries=3 and no techTries allows another attempt', () => {
  const legacy = makeLegacyMediaLoad(DAY1);
  assert.equal('techTries' in legacy, false);
  assert.equal(legacy.tries, 3);
  assert.equal(skip(legacy, 'both', DAY1), false);

  const retry = applyAttempt(legacy, { status: 'incomplete', reason: 'media_load' }, DAY1_LATER);
  // Reclassify the last known technical failure, retaining the other two attempts.
  assert.equal(retry.techTries, 2);
  assert.equal(retry.tries, 2);
  assert.equal(skip(nextAttempt(retry,{status:'launch_fail',reason:'loading'},DAY1_LATER),'both',DAY1_LATER),true);
});

test('next-day rollover resets techTries and tries and unblocks skip', () => {
  const t1 = applyAttempt(null, { status: 'incomplete', reason: 'media_load' }, DAY1);
  const t2 = applyAttempt(t1, { status: 'launch_fail', reason: 'loading' }, DAY1_LATER);
  const t3 = applyAttempt(t2, { status: 'incomplete', reason: 'media_load' }, DAY1_LATER);
  assert.equal(skip(t3, 'both', DAY1_LATER), true);
  assert.equal(skip(t3, 'both', DAY2), false);

  const tNextDay = applyAttempt(t3, { status: 'incomplete', reason: 'media_load' }, DAY2);
  assert.equal(tNextDay.techTries, 1);
  assert.equal(tNextDay.tries ?? 0, 0);
  assert.equal(skip(tNextDay, 'both', DAY2), false);

  const o1 = applyAttempt(null, { status: 'incomplete', reason: 'content_missing' }, DAY1);
  const o2 = applyAttempt(o1, { status: 'incomplete', reason: 'media_load' }, DAY1_LATER);
  const o3 = applyAttempt(o2, { status: 'incomplete', reason: 'content_missing' }, DAY1_LATER);
  const o4 = applyAttempt(o3, { status: 'incomplete', reason: 'content_missing' }, DAY1_LATER);
  assert.equal(o4.tries, 3);
  assert.equal(o4.techTries, 1);
  assert.equal(skip(o4, 'both', DAY1_LATER), true);
  assert.equal(skip(o4, 'both', DAY2), false);

  const oNextDay = applyAttempt(o4, { status: 'incomplete', reason: 'content_missing' }, DAY2);
  assert.equal(oNextDay.tries, 1);
  assert.equal(oNextDay.techTries ?? 0, 0);
  assert.equal(skip(oNextDay, 'both', DAY2), false);
});
