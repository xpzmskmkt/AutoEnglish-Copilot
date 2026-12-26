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

test('stops at 500 cents even with concurrent requests', async () => {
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

  const requests = Array.from({ length: 260 }, (_, i) =>
    ask({ key: KEY, text: 'q' + i, consent: true })
  );
  const results = await Promise.all(requests);

  const okResults = results.filter((r) => r && r.ok === true);
  const failResults = results.filter((r) => r && r.ok === false);
  assert.equal(okResults.length, 250);
  assert.equal(failResults.length, 10);
  assert.equal(sendCalls, 250);
  assert.equal(store.getState().date, '2026-01-01');
  assert.equal(store.getState().spent, 500);
  assert.ok(store.saves.every((s) => Number.isInteger(s.spent) && s.spent >= 0 && s.spent <= 500));
  for (const r of failResults) {
    assert.ok(typeof r.error === 'string' && r.error.length > 0);
  }
});

test('does not exceed 500 cents when remaining budget is below 2 cents', async () => {
  const store = makeStore({ date: '2026-01-01', spent: 499 });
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
  assert.equal(store.getState().spent, 499);
});

test('resets daily budget on a new day', async () => {
  const store = makeStore({ date: '2026-01-01', spent: 500 });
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
  assert.equal(store.getState().spent, 500);

  currentDay = '2026-01-02';
  const allowed = await ask({ key: KEY, text: 'next-day', consent: true });
  assert.equal(allowed.ok, true);
  assert.equal(allowed.answer, 'fresh');
  assert.equal(sendCalls, 1);
  assert.equal(store.getState().date, '2026-01-02');
  assert.equal(store.getState().spent, 2);
});

test('budget persists separately, preserves prior usage and blocks requests above estimate',async t=>{
  const fs=require('node:fs'),path=require('node:path')
  const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'aec-limit-'))
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
  const {store}=require('../src/ai-store')
  const ds=store(dir,'deepseek'),qw=store(dir,'qwen')
  const get=()=>ds.manage('ai-status').stats
  assert.equal(get().limit,500)
  ds.save({date:ds.day(),spent:6,today:{manual:3,automatic:0,known:3,input:120,output:80,units:8000000}})
  for(const limit of [null,-1,1,2.5,'300'])assert.equal(ds.manage('ai-limit',{limit}).ok,false)
  assert.equal(ds.manage('ai-limit',{limit:9}).ok,true)
  assert.equal(get().spent,6)
  assert.equal(get().today.known,3)
  assert.equal(qw.manage('ai-status').stats.limit,500)
  let calls=0
  const ask=require('../src/flash').createFlash({...ds,track:true,send:async()=>{calls++;return 'ok'}})
  const input={key:'synthetic_example',text:'test',consent:true}
  assert.equal((await ask(input)).ok,false)
  assert.equal(calls,0)
  ds.manage('ai-limit',{limit:20})
  assert.equal((await ask(input)).ok,true)
  assert.equal(store(dir,'deepseek').load().limit,20)
  assert.equal(get().spent,8)
})
test('media requires ended event, rejects missing and timed out playback',async()=>{
  const {monitor}=require('../src/playback')
  const run=async(last)=>{
    let time=0,i=0
    return monitor({expected:1,rate:1,frame:'',js:async()=>++i<=2?[{dur:3}]:last,
      clock:()=>time,sleep:async ms=>{time+=ms},out:()=>{}})
  }
  assert.equal(await run([{ended:true}]),null)
  assert.equal(await run(null),'media_changed')
  assert.equal(await run([{ended:false}]),'media_timeout')
})
