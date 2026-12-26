'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {createFallback}=require('../src/fallback')
const abort=require('../src/abort')
const key='demo-key-example123'
test('deduplicate only within batch, reject risky prompts and ambiguous options',async()=>{
  let calls=0
  const ask=async body=>{
    assert.equal(body.automatic,true)
    assert.deepEqual(JSON.parse(body.text),{question:'Choose one',options:['red','blue']})
    calls++
    return {ok:true,answer:'{"answer":"blue"}'}
  }
  assert.equal(createFallback(''),null)
  const resolve=createFallback(key,ask)
  for(const q of ['',key,'Email a@b.com','https://example.invalid','9'.repeat(12),'x'.repeat(4100)])
    assert.equal(await resolve(q),null)
  assert.equal(await resolve('Choose one',['Red','red']),null)
  const run=()=>resolve('Choose one',['red','blue'])
  assert.deepEqual(await Promise.all([run(),run()]),['blue','blue'])
  assert.equal(calls,1)
  await createFallback(key,ask)('Choose one',['red','blue'])
  assert.equal(calls,2)
})
test('failed API disables further paid requests for this run',async()=>{
  let calls=0
  const resolve=createFallback(key,async()=>{calls++;return {ok:false}})
  assert.equal(await resolve('Question one'),null)
  assert.equal(await resolve('Question two'),null)
  assert.equal(calls,1)
})
test('transient retryable failure allows next question without repeating same, unknown failure stays fatal',async()=>{
  const seen=[]
  const replies=[{ok:false,retryable:true},{ok:true,answer:'{"answer":"blue"}'},{ok:false}]
  const resolve=createFallback(key,async body=>{
    seen.push(JSON.parse(body.text).question)
    return replies[seen.length-1]
  })
  const opts=['red','blue']
  assert.equal(await resolve('Question one',opts),null)
  assert.equal(await resolve('Question one',opts),null)
  assert.equal(seen.length,1)
  assert.equal(await resolve('Question two',opts),'blue')
  assert.equal(await resolve('Question three',opts),null)
  assert.equal(await resolve('Question four',opts),null)
  assert.deepEqual(seen,['Question one','Question two','Question three'])
})
test('HTTP transient failures allow the next distinct question, auth and quota pause requests',async t=>{
  const {createFlash,request}=require('../src/flash')
  for(const code of [503,408,401,429]){
    let calls=0,ledger=null
    const fetchStub=t.mock.method(global,'fetch',async()=>{
      calls++
      return calls===1?{ok:false,status:code}:{ok:true,json:async()=>({choices:[{finish_reason:'stop',message:{content:'{"answer":"OK"}'}}]})}
    })
    const ask=createFlash({load:()=>ledger,save:x=>ledger=x,send:request,day:()=>'2026-12-01'})
    const resolve=createFallback(key,ask)
    assert.equal(await resolve('Why?',[],true),null)
    assert.equal(await resolve('Why?',[],true),null)
    const transient=code===503||code===408
    assert.equal(await resolve('How?',[],true),transient?'OK':null)
    assert.equal(calls,transient?2:1)
    fetchStub.mock.restore()
  }
})
test('stop cancels pending request before returning an answer',async()=>{
  const resolve=createFallback(key,({signal})=>new Promise(done=>{
    signal.addEventListener('abort',()=>done({ok:false}))
    abort.stop('test')
  }))
  try{await assert.rejects(resolve('Question one'),{name:'AbortError'})}finally{abort.reset()}
})
test('mock transport requests structured answers, manual mode unchanged',async t=>{
  t.mock.method(global,'fetch',async(url,opts)=>{
    const body=JSON.parse(opts.body)
    assert.equal(body.response_format.type,'json_object')
    assert.ok(!opts.body.includes(key))
    return {ok:true,json:async()=>({choices:[{finish_reason:'stop',message:{content:'{"answer":"yes"}'}}]})}
  })
  assert.equal(await require('../src/flash').request(key,'Question one',true),'{"answer":"yes"}')
})
