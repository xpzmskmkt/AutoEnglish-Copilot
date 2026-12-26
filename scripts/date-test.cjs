'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { normalize, beijing } = require('../src/ledger-date');

test('normalize converts M/D/YYYY to canonical YYYY-MM-DD', () => {
  assert.equal(normalize('1/5/2026'), '2026-01-05');
  assert.equal(normalize('3/15/2026'), '2026-03-15');
  assert.equal(normalize('10/2/2026'), '2026-10-02');
  assert.equal(normalize('12/25/2026'), '2026-12-25');
  assert.equal(normalize('2/29/2024'), '2024-02-29');
});

test('normalize keeps canonical YYYY-MM-DD unchanged', () => {
  assert.equal(normalize('2026-01-05'), '2026-01-05');
  assert.equal(normalize('2026-12-31'), '2026-12-31');
  assert.equal(normalize('2024-02-29'), '2024-02-29');
});

test('normalize rejects invalid dates by throwing', () => {
  const invalidInputs = [
    '',
    'not-a-date',
    '2025-02-29',
    '2/29/2025',
    '2026-04-31',
    '4/31/2026',
    '2026-13-01',
    '13/1/2026',
    '2026-00-10',
    '0/10/2026',
    '2026-01-00',
    '2026-01-32',
  ];

  for (const input of invalidInputs) {
    assert.throws(() => normalize(input));
  }
});

test('beijing formats Date across UTC+8 midnight boundary', () => {
  assert.equal(beijing(new Date('2026-01-01T15:59:59.999Z')), '2026-01-01');
  assert.equal(beijing(new Date('2026-01-01T16:00:00.000Z')), '2026-01-02');
  assert.equal(beijing(new Date('2025-12-31T15:59:59.999Z')), '2025-12-31');
  assert.equal(beijing(new Date('2025-12-31T16:00:00.000Z')), '2026-01-01');
  assert.equal(beijing(new Date('2026-06-15T00:00:00.000Z')), '2026-06-15');
});

test('encrypted US ledger survives null, bad response and next valid answer',async t=>{
  const fs=require('node:fs')
  const dir=fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'ledger-test-'))
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
  const store=require('../src/ai-store').store(dir,'deepseek')
  const [y,m,d]=store.day().split('-')
  store.save({date:m+'/'+d+'/'+y,spent:2,today:{manual:0,automatic:1,known:0,input:0,output:0,units:0}})
  assert.equal(store.manage('ai-status',{}).stats.spent,2)
  let calls=0
  const ask=require('../src/flash').createFlash({...store,track:true,send:async()=>{
    calls++
    if(calls===1)return '{"answer":null}'
    if(calls===2)throw new SyntaxError()
    return '{"answer":"yes"}'
  }})
  const resolve=require('../src/fallback').createFallback('synthetic_example',ask)
  assert.equal(await resolve('Question one'),null)
  assert.equal(await resolve('Question two'),null)
  assert.equal(await resolve('Question three',['yes','no']),'yes')
  assert.equal(calls,3)
  assert.equal(store.load().date,store.day())
  assert.equal(store.load().spent,8)
  assert.equal(store.load().today.automatic,4)
})
test('media permission waits for manual playback and leaves timeout incomplete',async()=>{
  const {resumeBlocked}=require('../src/playback')
  const items=[{err:'NotAllowedError'}]
  assert.equal(await resumeBlocked(items,async()=>[],async()=>{},()=>{}),false)
  assert.equal(await resumeBlocked(items,async()=>[{playing:true,dur:42}],async()=>{},()=>{}),true)
  assert.equal(items[0].dur,42)
})
