const test=require('node:test')
const assert=require('node:assert/strict')
const {createFlash}=require('../src/flash')
test('encrypted legacy reservation, parallel requests, rollover and unknown usage',async()=>{
  let date='2026-01-01',state={date,spent:2},finish
  const ask=createFlash({day:()=>date,track:true,load:()=>structuredClone(state),save:x=>state=x,
    send:async(key,text,automatic,signal,report)=>{
      if(automatic)await new Promise(resolve=>finish=resolve)
      if(text==='fail')throw Error()
      report({prompt_tokens:100,completion_tokens:10})
      return 'ok'
    }})
  const body={key:'demo-key-example123',consent:true,text:'sample'}
  const first=ask({...body,automatic:true})
  await ask(body)
  assert.equal(state.spent,6)
  date='2026-01-02'
  await ask({...body,text:'fail'})
  finish()
  await first
  assert.equal(state.spent,2)
  assert.equal(state.today.known,0)
  assert.equal(state.total.known,2)
  assert.equal(state.total.units,56000)
  assert.equal(state.total.manual,2)
  assert.equal(state.total.automatic,1)
  assert.ok(!JSON.stringify(state).includes('sample'))
})
test('vault round trip, replacement, tampering and metered synthetic transport',async t=>{
  if(process.platform!=='win32')return t.skip('Windows account protection')
  const fs=require('node:fs'),path=require('node:path')
  const root=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'ai-test-'))
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
  const db=require('../src/ai-store').store(root)
  const status=()=>db.manage('ai-status')
  const key='demo-key-example123'
  assert.ok(!db.manage('ai-save',{key:'bad'}).ok)
  assert.ok(db.manage('ai-save',{key:key+'a'}).saved)
  assert.ok(db.manage('ai-save',{key}).saved)
  assert.equal(db.resolve('',true),key)
  assert.equal(db.resolve('manual',true),'manual')
  assert.equal(db.resolve('',false),undefined)
  assert.ok(!JSON.stringify(status()).includes(key))
  t.mock.method(global,'fetch',async()=>({ok:true,json:async()=>({
    usage:{prompt_tokens:10,prompt_cache_hit_tokens:3,completion_tokens:3},
    choices:[{finish_reason:'stop',message:{content:'ok'}}]
  })}))
  const ask=createFlash({...db,track:true,send:require('../src/flash').request})
  assert.ok((await ask({consent:true,key:db.resolve('',true),text:'fixture'})).ok)
  assert.equal(status().stats.today.units,3812)
  assert.equal(status().stats.total.input,10)
  assert.equal(status().stats.spent,2)
  for(const file of ['flash-key.bin','flash-budget.bin']){
    const name=path.join(root,file)
    const data=fs.readFileSync(name)
    assert.ok(!data.includes(key))
    data[data.length-1]^=1
    fs.writeFileSync(name,data)
  }
  assert.ok(status().locked)
  assert.equal(status().stats,null)
  assert.throws(()=>db.resolve('',true))
  assert.ok(!(await ask({consent:true,key,text:'fixture'})).ok)
  assert.equal(global.fetch.mock.callCount(),1)
  assert.ok(!db.manage('ai-delete').locked)
})
