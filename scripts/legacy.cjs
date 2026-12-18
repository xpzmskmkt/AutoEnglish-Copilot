const {validate}=require('../src/legacy-validate')
const test=require('node:test'),assert=require('node:assert/strict')
test('answers.json', () => {
  const valid = { entries: [{ answer: 'A', prompt: 'Q1' }, { answer: 'B', unit: 1, section: '2', idx: 0 }] };
  assert.strictEqual(validate('answers.json', valid), valid);
  assert.throws(() => validate('answers.json', [{ answer: 'A', prompt: 'Q1' }]));
  assert.throws(() => validate('answers.json', { entries: [{ answer: '', prompt: 'Q1' }] }));
  assert.throws(() => validate('answers.json', { entries: [{ answer: 'A' }] }));
  assert.throws(() => validate('answers.json', { entries: [{ answer: 'A', unit: 1, section: 1 }] }));
});

test('answers-manual.json', () => {
  const arr = [{ answer: 'yes', prompt: 'ok' }];
  const obj = { entries: [{ answer: 'no', unit: 1, section: 1, idx: 1 }] };
  assert.strictEqual(validate('answers-manual.json', arr), arr);
  assert.strictEqual(validate('answers-manual.json', obj), obj);
  assert.throws(() => validate('answers-manual.json', {}));
  assert.throws(() => validate('answers-manual.json', [{ answer: ' ', prompt: 'p' }]));
});

test('done.json and pending.json', () => {
  const done = { s1: { ok: true } };
  assert.strictEqual(validate('done.json', done), done);
  assert.throws(() => validate('done.json', []));
  assert.throws(() => validate('done.json', { s1: true }));

  const pending = [{ sco: 's1' }];
  assert.strictEqual(validate('pending.json', pending), pending);
  assert.throws(() => validate('pending.json', {}));
  assert.throws(() => validate('pending.json', [null]));
});

test('harvest.json and status-rows.json', () => {
  const harvest = [{ sco: 's1', entries: [{ q: 1 }] }, { sco: 's2', entries: [] }];
  assert.strictEqual(validate('harvest.json', harvest), harvest);
  assert.throws(() => validate('harvest.json', [{ sco: 's1', entries: [] }, { sco: 's1', entries: [] }]));
  assert.throws(() => validate('harvest.json', [{ sco: 's1', entries: [1] }]));

  const rows = [{ unit: 1, sco: 's1' }, { unit: 2, sco: 's2' }];
  assert.strictEqual(validate('status-rows.json', rows), rows);
  assert.throws(() => validate('status-rows.json', [{ unit: 0, sco: 's1' }]));
  assert.throws(() => validate('status-rows.json', [{ unit: 1.5, sco: 's1' }]));
  assert.throws(() => validate('status-rows.json', [{ unit: 1, sco: '' }]));
  assert.throws(() => validate('status-rows.json', [{ unit: 1, sco: 's1' }, { unit: 2, sco: 's1' }]));
});

test('day-tally.json and legacy-bank-course.json', () => {
  const tally = { date: '2026-01-01', count: 0 };
  assert.strictEqual(validate('day-tally.json', tally), tally);
  assert.throws(() => validate('day-tally.json', { date: '2026-01-01', count: -1 }));
  assert.throws(() => validate('day-tally.json', { date: '2026-01-01', count: 1.5 }));
  assert.throws(() => validate('day-tally.json', { date: '', count: 1 }));

  const course = { courseId: 'c101' };
  assert.strictEqual(validate('legacy-bank-course.json', course), course);
  assert.throws(() => validate('legacy-bank-course.json', {}));
  assert.throws(() => validate('legacy-bank-course.json', { courseId: '' }));
});

test('rejects prototype pollution and unknown files', () => {
  assert.throws(() => validate('done.json', JSON.parse('{"__proto__":{"polluted":true}}')));
  assert.throws(() => validate('pending.json', [JSON.parse('{"a":{"constructor":{}}}')]));
  assert.throws(() => validate('legacy-bank-course.json', { courseId: 'c1', prototype: {} }));
  assert.throws(() => validate('config.json', {}));
  assert.throws(() => validate('dir/answers.json', { entries: [] }));
});
