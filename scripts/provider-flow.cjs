'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { request } = require('../src/flash');
const { estimate } = require('../src/ai-cost');

const QWEN_URL = 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions';
const OPENAI_URL = 'https://api.openai.com/v1/chat/completions';

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

for (const cfg of [
  { id: 'qwen', url: QWEN_URL, key: 'qwentestkeyvalue' },
  { id: 'openai', url: OPENAI_URL, key: 'openaitestkeyval' },
]) {
  test(`request ${cfg.id} allowlist, redirect, auth, body, and usage`, async (t) => {
    const mockFetch = t.mock.method(global, 'fetch', async () =>
      jsonResponse({
        choices: [{ message: { content: `reply-${cfg.id}` }, finish_reason: 'stop' }],
        usage: {
          prompt_tokens: 100,
          completion_tokens: 10,
          prompt_tokens_details: { cached_tokens: 20 },
        },
      }),
    );

    let seenUsage = null;
    const ac = new AbortController();
    const content = await request(
      cfg.key,
      'synthetic input',
      false,
      ac.signal,
      (u) => {
        seenUsage = u;
      },
      cfg.id,
    );

    assert.equal(content, `reply-${cfg.id}`);
    assert.equal(mockFetch.mock.callCount(), 1);
    const [url, opts] = mockFetch.mock.calls[0].arguments;
    assert.equal(String(url), cfg.url);
    assert.equal(opts.redirect, 'error');
    assert.equal(new Headers(opts.headers).get('authorization'), `Bearer ${cfg.key}`);
    assert.equal(typeof opts.body, 'string');
    assert.equal(opts.body.includes(cfg.key), false);
    assert.ok(seenUsage);
    assert.equal(seenUsage.prompt_tokens, 100);
    assert.equal(seenUsage.completion_tokens, 10);
    assert.equal(seenUsage.prompt_cache_hit_tokens, 20);
  });

  test(`request ${cfg.id} requires finish_reason stop`, async (t) => {
    const mockFetch = t.mock.method(global, 'fetch', async () =>
      jsonResponse({
        choices: [{ message: { content: 'truncated' }, finish_reason: 'length' }],
        usage: { prompt_tokens: 10, completion_tokens: 5 },
      }),
    );
    await assert.rejects(() => request(cfg.key, 'synthetic input', false, undefined, undefined, cfg.id));
    assert.equal(mockFetch.mock.callCount(), 1);
  });
}

test('request HTTP failure does not retry', async (t) => {
  const mockFetch = t.mock.method(global, 'fetch', async () =>
    jsonResponse({ error: { message: 'fail' } }, 500),
  );
  await assert.rejects(() =>
    request('qwentestkeyvalue', 'synthetic input', false, undefined, undefined, 'qwen'),
  );
  assert.equal(mockFetch.mock.callCount(), 1);
});

test('request network failure does not retry', async (t) => {
  const mockFetch = t.mock.method(global, 'fetch', async () => {
    throw new Error('offline');
  });
  await assert.rejects(() =>
    request('openaitestkeyval', 'synthetic input', false, undefined, undefined, 'openai'),
  );
  assert.equal(mockFetch.mock.callCount(), 1);
});

test('estimate qwen and openai cost and reject unknown provider', async (t) => {
  const mockFetch = t.mock.method(global, 'fetch', async () => {
    throw new Error('unexpected fetch');
  });

  const usage = { prompt_tokens: 100, completion_tokens: 10, prompt_cache_hit_tokens: 20 };
  assert.ok(Math.abs(estimate(usage, 'qwen') - 0.00003) < 1e-12);
  assert.ok(Math.abs(estimate(usage, 'openai') - 0.0000132) < 1e-12);
  assert.throws(() => estimate(usage, 'unknown'));

  await assert.rejects(() =>
    request('unknowntestkeyaa', 'synthetic input', false, undefined, undefined, 'unknown'),
  );
  assert.equal(mockFetch.mock.callCount(), 0);
});

test('a running batch keeps its original service, key and ledger after selection changes',async t=>{
  const {createFallback}=require('../src/fallback')
  const {createFlash}=require('../src/flash')
  const clients=new Map(),ledgers=new Map()
  const calls=[]
  t.mock.method(global,'fetch',async(url,options)=>{
    calls.push([url,options.headers.Authorization])
    assert.equal(JSON.parse(options.body).response_format?.type,url.includes('dashscope')?undefined:'json_object')
    return jsonResponse({choices:[{finish_reason:'stop',message:{content:JSON.stringify({answer:'blue'})}}],
      usage:{prompt_tokens:100,completion_tokens:10,prompt_tokens_details:{cached_tokens:20}}})
  })
  function route(body){
    const id=body.provider
    if(!clients.has(id))clients.set(id,createFlash({id,send:request,track:true,day:()=> '2026-12-17',
      load:()=>ledgers.get(id)||null,save:record=>ledgers.set(id,record)}))
    return clients.get(id)(body)
  }
  let selected='qwen'
  const start=()=>createFallback('fixture-'+selected+'-example',route,()=>{},selected)
  const qwen=start()
  selected='openai'
  const openai=start()
  const results=await Promise.all([qwen,openai].map(resolve=>resolve('Choose a colour',['red','blue'])))
  assert.deepEqual(results,['blue','blue'])
  assert.deepEqual(calls,[[QWEN_URL,'Bearer fixture-qwen-example'],[OPENAI_URL,'Bearer fixture-openai-example']])
  assert.equal(ledgers.get('qwen').today.units,3000)
  assert.equal(ledgers.get('openai').today.units,1320)
})
