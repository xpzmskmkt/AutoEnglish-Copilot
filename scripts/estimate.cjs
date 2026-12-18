const {estimate}=require('../src/estimate')
const test=require('node:test'), assert=require('node:assert/strict')

test('durationSec validation and text fallback', () => {
  const items = [
    {durationSec: 0, text: '99:59'},
    {durationSec: 120, text: '01:00'},
    {durationSec: null, text: '教程（03:45）'},
    {text: 'Lecture 1:02:03'},
    {durationSec: -1, text: '01:00'},
    {durationSec: 1.5, text: '01:00'},
    {durationSec: NaN, text: '01:00'},
    {durationSec: '60', text: '01:00'},
    null
  ]
  assert.deepStrictEqual(estimate(items, 10, 20), {
    count: 9,
    unknown: 5,
    mediaSec: 0 + 120 + 225 + 3723,
    minSec: 4068 + 90,
    maxSec: 4068 + 180
  })
})

test('standalone mm:ss and hh:mm:ss parsing', () => {
  const cases = [
    ['05:30', 330],
    ['5:30', 330],
    ['00:00', 0],
    ['90:00', 5400],
    ['01:02:03', 3723],
    ['时长：10:20', 620],
    ['Duration is 02:10.', 130],
    ['v1.2 05:20', 320],
    ['2024-05-06 直播回放 05:20', 320],
    ['12:30 整理', 750],
    ['12:30 点评', 750]
  ]
  for (const [text, sec] of cases) {
    assert.deepStrictEqual(estimate([{text}], 0, 0), {
      count: 1, unknown: 0, mediaSec: sec, minSec: sec, maxSec: sec
    }, text)
  }
})

test('rejects multiple times, illegal seconds, non-standalone, dates and clock times', () => {
  const invalid = [
    '01:00 02:00',
    '01:00 - 02:00',
    '01:00 02:60',
    '01:60',
    '01:99',
    '01:5',
    '1:02:60',
    '1:60:00',
    '1:2:03',
    '01:02:03:04',
    'v12:34',
    '12:34px',
    '12:34.5',
    'foo:12:34',
    '-05:30',
    '+08:00',
    '2024:05:06',
    '2024-05-06 12:30',
    '2024/05/06 12:30:00',
    '2024.05.06 12:30',
    '2024-05-06T12:30:00',
    '2024-05-06T12:30:00Z',
    '2024年5月6日 12:30',
    '5月6日 12:30',
    '05-06 12:30',
    '5/6 12:30',
    'May 6, 2024 12:30',
    '12:30 2024-05-06',
    '09:30 AM',
    '09:30 pm',
    '09:30 UTC',
    '09:30 +0800',
    'at 14:30',
    '@ 14:30',
    '下午 14:30',
    '明天 08:00',
    '周一 09:00',
    '14:30 开会',
    '14:30 整',
    '14:30 点'
  ]
  for (const text of invalid) {
    assert.deepStrictEqual(estimate([{text}], 5, 10), {
      count: 1, unknown: 1, mediaSec: 0, minSec: 5, maxSec: 10
    }, text)
  }
})

test('minSec and maxSec normalization, swapping, empty input and purity', () => {
  const items = Object.freeze([Object.freeze({durationSec: 10}), Object.freeze({text: 'unknown'})])
  assert.deepStrictEqual(estimate(items, 30, 10), {count: 2, unknown: 1, mediaSec: 10, minSec: 30, maxSec: 70})
  assert.deepStrictEqual(estimate(items, 30, NaN), {count: 2, unknown: 1, mediaSec: 10, minSec: 10, maxSec: 70})
  assert.deepStrictEqual(estimate(items, 30, 86401), {count: 2, unknown: 1, mediaSec: 10, minSec: 10, maxSec: 70})
  assert.deepStrictEqual(estimate(items, -1, Infinity), {count: 2, unknown: 1, mediaSec: 10, minSec: 10, maxSec: 10})
  assert.deepStrictEqual(estimate(items, 0, 86400), {count: 2, unknown: 1, mediaSec: 10, minSec: 10, maxSec: 172810})
  assert.deepStrictEqual(estimate([], 10, 20), {count: 0, unknown: 0, mediaSec: 0, minSec: 0, maxSec: 0})
  assert.deepStrictEqual(estimate(null, -0, -0), {count: 0, unknown: 0, mediaSec: 0, minSec: 0, maxSec: 0})
})
