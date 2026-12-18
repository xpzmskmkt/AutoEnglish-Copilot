'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { store } = require('../src/ai-store');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-store-'));
test.after(() => fs.rmSync(root, { recursive: true, force: true }));

function makeDir(name) {
  return fs.mkdtempSync(path.join(root, `${name}-`));
}

function listFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(full));
    else out.push(full);
  }
  return out;
}

test('independent CRUD, ciphertext only, and default flash-key.bin preserved', () => {
  const dir = makeDir('crud');
  const ds = store(dir);
  const dsExplicit = store(dir, 'deepseek');
  const qw = store(dir, 'qwen');
  const oa = store(dir, 'openai');

  const dsKey = 'deepseektestkeya';
  const qwKey = 'qwentestkeyvalue';
  const qwKey2 = 'qwentestkeyother';
  const oaKey = 'openaitestkeyval';
  const manualKey = 'manualtestkeyval';

  for (const s of [ds, qw, oa]) {
    const st = s.manage('ai-status');
    assert.equal(st.ok, true);
    assert.equal(st.saved, false);
    assert.equal(typeof st.stats.spent, 'number');
  }

  const savedDs = ds.manage('ai-save', { key: dsKey });
  assert.equal(savedDs.ok, true);
  assert.equal(savedDs.saved, true);
  assert.equal(JSON.stringify(savedDs).includes(dsKey), false);
  assert.equal(fs.existsSync(path.join(dir, 'flash-key.bin')), true);
  assert.equal(ds.resolve('', true), dsKey);
  assert.equal(dsExplicit.resolve('', true), dsKey);
  assert.equal(JSON.stringify(ds.manage('ai-status')).includes(dsKey), false);
  assert.equal(qw.manage('ai-status').saved, false);
  assert.equal(oa.manage('ai-status').saved, false);

  const savedQw = qw.manage('ai-save', { key: qwKey });
  const savedOa = oa.manage('ai-save', { key: oaKey });
  assert.equal(savedQw.ok, true);
  assert.equal(savedQw.saved, true);
  assert.equal(savedOa.ok, true);
  assert.equal(savedOa.saved, true);
  assert.equal(qw.resolve('', true), qwKey);
  assert.equal(oa.resolve('', true), oaKey);
  assert.equal(qw.resolve(manualKey, false), manualKey);

  const files = listFiles(dir);
  assert.ok(files.length >= 3);
  for (const file of files) {
    const raw = fs.readFileSync(file);
    assert.ok(raw.length > 0);
    for (const k of [dsKey, qwKey, oaKey]) {
      assert.equal(raw.includes(Buffer.from(k, 'utf8')), false);
      assert.equal(raw.includes(Buffer.from(k, 'utf16le')), false);
    }
  }

  qw.manage('ai-save', { key: qwKey2 });
  assert.equal(qw.resolve('', true), qwKey2);
  assert.equal(ds.resolve('', true), dsKey);
  assert.equal(oa.resolve('', true), oaKey);

  const delQw = qw.manage('ai-delete');
  assert.equal(delQw.ok, true);
  assert.equal('key' in delQw, false);
  assert.equal(JSON.stringify(delQw).includes(qwKey2), false);
  assert.equal(qw.manage('ai-status').saved, false);
  let afterDelete = '';
  try {
    afterDelete = qw.resolve('', true);
  } catch {}
  assert.ok(!afterDelete);
  assert.equal(ds.resolve('', true), dsKey);
  assert.equal(oa.resolve('', true), oaKey);
  assert.equal(fs.existsSync(path.join(dir, 'flash-key.bin')), true);
});

test('separate budget files per provider', () => {
  const dir = makeDir('budget');
  const ds = store(dir);
  ds.save({ date:ds.day(), spent: 2 });
  const files1 = listFiles(dir);

  const qw = store(dir, 'qwen');
  qw.save({ date:qw.day(), spent: 4 });
  const files2 = listFiles(dir);

  const oa = store(dir, 'openai');
  oa.save({ date:oa.day(), spent: 6 });
  const files3 = listFiles(dir);

  assert.ok(files1.length >= 1);
  assert.ok(files2.length > files1.length);
  assert.ok(files3.length > files2.length);
  assert.equal(ds.load().spent, 2);
  assert.equal(store(dir, 'deepseek').load().spent, 2);
  assert.equal(qw.load().spent, 4);
  assert.equal(oa.load().spent, 6);
  assert.equal(ds.manage('ai-status').stats.spent, 2);
  assert.equal(qw.manage('ai-status').stats.spent, 4);
  assert.equal(oa.manage('ai-status').stats.spent, 6);
});

test('invalid provider throws', () => {
  assert.throws(() => store(root, 'unknown'));
  assert.throws(() => store(root, 'anthropic'));
});
