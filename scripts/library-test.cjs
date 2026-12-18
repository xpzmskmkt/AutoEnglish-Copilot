'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { query } = require('../src/library');

const ROW_KEYS = ['answer', 'conflict', 'idx', 'legacy', 'manual', 'prompt', 'section', 'unit'];

function makeEntry(overrides = {}) {
  return {
    id: 'syn-id-1',
    sourcePath: '/synthetic/private/source.json',
    courseId: 'SYN-C1',
    bookVersion: 'v1',
    unit: '1',
    section: 'Reading',
    idx: 1,
    prompt: 'Synthetic prompt',
    answer: 'Synthetic answer',
    origin: 'auto',
    ...overrides,
  };
}

test('returns projected rows only and redacts source paths and identifiers', () => {
  const entries = [
    makeEntry({
      id: 'SYN-SECRET-ID-1',
      sourcePath: '/synthetic/dir/secret-a.json',
      courseId: 'SYN-COURSE-99',
      bookVersion: 'SYN-VER-9',
      unit: '1',
      section: 'Part A',
      idx: 1,
      prompt: 'Alpha question',
      answer: 'Alpha response',
      origin: 'auto',
    }),
  ];
  const external = [
    {
      id: 'SYN-SECRET-ID-2',
      filePath: '/synthetic/dir/secret-b.json',
      courseId: 'SYN-COURSE-88',
      bookVersion: 'SYN-VER-8',
      unit: '2',
      section: 'Part B',
      idx: 2,
      prompt: 'Beta question',
      answer: 'Beta response',
    },
  ];
  const options = { page: 1 };
  const snapEntries = JSON.stringify(entries);
  const snapExternal = JSON.stringify(external);
  const snapOptions = JSON.stringify(options);

  const res = query(entries, external, options);

  assert.equal(res.total, 2);
  assert.equal(res.matched, 2);
  assert.equal(res.page, 1);
  assert.equal(res.pages, 1);
  assert.equal(res.conflicts, 0);
  assert.equal(res.rows.length, 2);

  for (const row of res.rows) {
    assert.deepEqual(Object.keys(row).sort(), ROW_KEYS);
  }

  const serialized = JSON.stringify(res.rows);
  for (const leaked of [
    'SYN-SECRET-ID-1',
    'SYN-SECRET-ID-2',
    '/synthetic/dir/secret-a.json',
    '/synthetic/dir/secret-b.json',
    'SYN-COURSE-99',
    'SYN-COURSE-88',
    'SYN-VER-9',
    'SYN-VER-8',
  ]) {
    assert.equal(serialized.includes(leaked), false);
  }

  assert.equal(JSON.stringify(entries), snapEntries);
  assert.equal(JSON.stringify(external), snapExternal);
  assert.equal(JSON.stringify(options), snapOptions);
});

test('supports case-insensitive q search on prompt and answer', () => {
  const entries = [
    makeEntry({ idx: 1, prompt: 'Solar System Facts', answer: 'Eight planets' }),
    makeEntry({ idx: 2, prompt: 'Ocean Depth', answer: 'Mariana Trench' }),
    makeEntry({ idx: 3, prompt: 'Mountain Peak', answer: 'Mount Everest' }),
  ];

  const byPrompt = query(entries, [], { q: 'sOlAr' });
  assert.equal(byPrompt.total, 3);
  assert.equal(byPrompt.matched, 1);
  assert.equal(byPrompt.rows[0].prompt, 'Solar System Facts');

  const byAnswer = query(entries, [], { q: 'TRENCH' });
  assert.equal(byAnswer.matched, 1);
  assert.equal(byAnswer.rows[0].answer, 'Mariana Trench');

  const none = query(entries, [], { q: 'nonexistent-token' });
  assert.equal(none.total, 3);
  assert.equal(none.matched, 0);
  assert.deepEqual(none.rows, []);
  assert.equal(none.page, 1);
  assert.equal(none.pages, 1);
});

test('supports manual, auto, legacy, and unit filters', () => {
  const entries = [
    makeEntry({ idx: 1, unit: '1', prompt: 'P-auto', answer: 'A-auto', origin: 'auto' }),
    makeEntry({ idx: 2, unit: '1', prompt: 'P-manual', answer: 'A-manual', origin: 'manual' }),
    makeEntry({ idx: 3, unit: '2', prompt: 'P-import', answer: 'A-import', origin: 'import' }),
    makeEntry({ idx: 4, unit: '2', courseId: undefined, prompt: 'P-legacy-undef', answer: 'A-legacy-1', origin: 'auto' }),
    makeEntry({ idx: 5, unit: '2', courseId: '', prompt: 'P-legacy-empty', answer: 'A-legacy-2', origin: 'manual' }),
  ];
  const external = [
    {
      courseId: 'SYN-C1',
      bookVersion: 'v1',
      unit: '1',
      section: 'Reading',
      idx: 6,
      prompt: 'P-ext',
      answer: 'A-ext',
    },
  ];

  const manualRes = query(entries, external, { filter: 'manual' });
  assert.equal(manualRes.total, 6);
  assert.equal(manualRes.matched, 4);
  assert.deepEqual(
    manualRes.rows.map((r) => r.prompt).sort(),
    ['P-ext', 'P-import', 'P-legacy-empty', 'P-manual']
  );
  assert.ok(manualRes.rows.every((r) => r.manual === true));

  const autoRes = query(entries, external, { filter: 'auto' });
  assert.equal(autoRes.matched, 2);
  assert.deepEqual(
    autoRes.rows.map((r) => r.prompt).sort(),
    ['P-auto', 'P-legacy-undef']
  );
  assert.ok(autoRes.rows.every((r) => r.manual === false));

  const legacyRes = query(entries, external, { filter: 'legacy' });
  assert.equal(legacyRes.matched, 2);
  assert.deepEqual(
    legacyRes.rows.map((r) => r.prompt).sort(),
    ['P-legacy-empty', 'P-legacy-undef']
  );
  assert.ok(legacyRes.rows.every((r) => r.legacy === true));

  const unitRes = query(entries, external, { unit: '2' });
  assert.equal(unitRes.matched, 3);
  assert.ok(unitRes.rows.every((r) => r.unit === '2'));

  const combined = query(entries, external, { unit: '2', filter: 'manual', q: 'legacy' });
  assert.equal(combined.matched, 1);
  assert.equal(combined.rows[0].prompt, 'P-legacy-empty');
  assert.equal(combined.rows[0].manual, true);
  assert.equal(combined.rows[0].legacy, true);
});

test('counts conflict groups accurately and supports conflict filter', () => {
  const base = {
    courseId: 'SYN-C1',
    bookVersion: 'v1',
    unit: '1',
    section: 'Sec 1',
    idx: 1,
    prompt: 'Shared prompt',
  };
  const group2Base = {
    courseId: 'SYN-C1',
    bookVersion: 'v1',
    unit: '2',
    section: 'Sec 2',
    idx: 2,
    prompt: 'Another shared prompt',
  };

  const entries = [
    makeEntry({ ...base, answer: 'Answer One', origin: 'auto' }),
    makeEntry({ ...base, answer: 'Answer Two', origin: 'manual' }),
    makeEntry({ ...group2Base, answer: 'Choice A', origin: 'auto' }),
    makeEntry({ ...group2Base, answer: 'Choice B', origin: 'import' }),
    makeEntry({ ...base, courseId: 'SYN-C2', answer: 'Other course' }),
    makeEntry({ ...base, bookVersion: 'v2', answer: 'Other version' }),
    makeEntry({ ...base, unit: '9', answer: 'Other unit' }),
    makeEntry({ ...base, section: 'Sec 9', answer: 'Other section' }),
    makeEntry({ ...base, idx: 99, answer: 'Other idx' }),
    makeEntry({ ...base, prompt: 'Different prompt', answer: 'Other prompt' }),
  ];
  const external = [
    { ...group2Base, answer: 'Choice C' },
  ];

  const allRes = query(entries, external, {});
  assert.equal(allRes.conflicts, 2);

  const conflictRes = query(entries, external, { filter: 'conflict' });
  assert.equal(conflictRes.conflicts, 2);
  assert.equal(conflictRes.matched, 5);
  assert.ok(conflictRes.rows.every((r) => r.conflict === true));

  const sameAnswerRes = query(
    [
      makeEntry({ ...base, answer: 'Identical', origin: 'auto' }),
      makeEntry({ ...base, answer: 'Identical', origin: 'manual' }),
    ],
    [],
    {}
  );
  assert.equal(sameAnswerRes.conflicts, 0);
  assert.ok(sameAnswerRes.rows.every((r) => r.conflict === false));
});

test('paginates 1-based at 20 items per page and clamps out-of-range pages', () => {
  const entries = Array.from({ length: 45 }, (_, i) =>
    makeEntry({
      idx: i + 1,
      prompt: `Prompt #${i + 1}`,
      answer: `Answer #${i + 1}`,
    })
  );

  const p1 = query(entries, []);
  assert.equal(p1.total, 45);
  assert.equal(p1.matched, 45);
  assert.equal(p1.page, 1);
  assert.equal(p1.pages, 3);
  assert.equal(p1.rows.length, 20);

  const p2 = query(entries, [], { page: 2 });
  assert.equal(p2.page, 2);
  assert.equal(p2.pages, 3);
  assert.equal(p2.rows.length, 20);

  const p3 = query(entries, [], { page: 3 });
  assert.equal(p3.page, 3);
  assert.equal(p3.pages, 3);
  assert.equal(p3.rows.length, 5);

  const allPrompts = new Set([...p1.rows, ...p2.rows, ...p3.rows].map((r) => r.prompt));
  assert.equal(allPrompts.size, 45);

  const lowZero = query(entries, [], { page: 0 });
  assert.equal(lowZero.page, 1);
  assert.deepEqual(lowZero.rows, p1.rows);

  const lowNeg = query(entries, [], { page: -10 });
  assert.equal(lowNeg.page, 1);
  assert.deepEqual(lowNeg.rows, p1.rows);

  const high = query(entries, [], { page: 99 });
  assert.equal(high.page, 3);
  assert.deepEqual(high.rows, p3.rows);
});
