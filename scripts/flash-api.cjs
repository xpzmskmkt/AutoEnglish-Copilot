const test=require('node:test')
const assert=require('node:assert/strict')
const {request}=require('../src/flash')
test('Flash uses fixed endpoint and sends only the manual prompt',async t=>{
  t.mock.method(globalThis,'fetch',async (url,opts)=>{
    assert.equal(url,'https://api.deepseek.com/chat/completions')
    assert.equal(opts.redirect,'error')
    const body=JSON.parse(opts.body)
    assert.equal(body.model,'deepseek-flash')
    assert.equal(body.messages.length,2)
    assert.deepEqual(body.messages[1],{role:'user',content:'demo'})
    assert.ok(!opts.body.includes('demo-key-example123'))
    return {ok:true,json:async()=>({choices:[{finish_reason:'stop',message:{content:'example'}}]})}
  })
  assert.equal(await request('demo-key-example123','demo'),'example')
})
