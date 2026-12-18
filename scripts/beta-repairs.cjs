'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const {locked,retry}=require('../src/local-lock')
function tmp(t){
  const d=fs.mkdtempSync(path.join(os.tmpdir(),'al-beta-'))
  t.after(()=>fs.rmSync(d,{recursive:true,force:true}))
  return d
}

test('parallel updates serialize and abrupt owner exit releases the guard',async t=>{
  const file=path.join(tmp(t),'counter')
  fs.writeFileSync(file,'0')
  const worker="const fs=require('node:fs'),p=process.argv[1];for(let n=0;n<12;n++)require('./src/local-lock').locked(p,()=>fs.writeFileSync(p,String(Number(fs.readFileSync(p))+1)))"
  const children=Array.from({length:3},()=>spawn(process.execPath,['-e',worker,file],{cwd:path.join(__dirname,'..'),windowsHide:true,stdio:'inherit'}))
  const codes=await Promise.all(children.map(c=>once(c,'exit')))
  assert.ok(codes.every(([code])=>code===0))
  assert.equal(fs.readFileSync(file,'utf8'),'36')
  const crash=spawn(process.execPath,['-e',"require('./src/local-lock').locked(process.argv[1],()=>process.exit(17))",file],{windowsHide:true})
  assert.equal((await once(crash,'exit'))[0],17)
  assert.equal(locked(file,()=>42),42)
  assert.throws(()=>locked(file,()=>{throw Error('fixture')}),/fixture/)
  assert.equal(fs.statSync(file+'.guard').size,0)
  let i=0
  retry(()=>{if(++i<3)throw Object.assign(Error(),{code:'EBUSY'})})
  assert.equal(i,3)
})

test('library course zero and numeric unit remain distinct from unscoped records',()=>{
  const {query}=require('../src/library')
  const e={prompt:'Example',answer:'a',unit:2}
  const entries=[e,{...e,courseId:0,answer:'b'}]
  const view=query(entries,[],{unit:2,current:true},0)
  assert.equal(view.matched,1)
  assert.equal(view.rows[0].legacy,false)
  assert.equal(query(entries,[]).conflicts,0)
})

test('stale ratio plans and negative indices cannot be committed as valid controls',()=>{
  const {createRatio,planPage}=require('../src/accuracy')
  const ratio=createRatio(50)
  const old=ratio.plan(1)
  const next=ratio.plan(2)
  assert.equal(old.commit(),false)
  assert.equal(next.commit(),true)
  const row={ci:0,n:3,chosen:[],keyIdx:[-1],max:'1',options:['a','a','b']}
  const valid={...row,keyIdx:[0]}
  planPage(createRatio(0),[row,valid],[])
  assert.equal(row.planned,undefined)
  assert.equal(valid.planned,2)
})

test('rejected option formats do not trigger paid requests',async()=>{
  let sends=0
  const resolve=require('../src/fallback').createFallback('synthetic-example',()=>{sends++})
  for(const option of ['x'.repeat(301),'demo.com','<b>demo</b>']){
    assert.equal(await resolve('Example question',[option,'other']),null)
  }
  assert.equal(sends,0)
})

test('null usage hits, trimmed keys and truncated manual replies',async t=>{
  const {normalizeUsage}=require('../src/providers')
  assert.equal(normalizeUsage('qwen',{prompt_tokens_details:{cached_tokens:null}}).prompt_cache_hit_tokens,0)
  const db=require('../src/ai-store').store(tmp(t))
  const key='synthetic-key-example'
  assert.equal(db.resolve(' '+key+' ',false),key)
  const {createFlash,request}=require('../src/flash')
  let content='part'
  t.mock.method(global,'fetch',async()=>({ok:true,json:async()=>({choices:[{finish_reason:'length',message:{content}}]})}))
  const ask=createFlash({...db,send:request,track:true})
  const body={key,text:'fixture',consent:true}
  const reply=await ask(body)
  assert.equal(reply.ok,false)
  assert.equal(reply.partial,'part')
  assert.equal((await ask({...body,automatic:true})).partial,'')
  content=key
  assert.equal((await ask(body)).partial,'')
  assert.equal(db.load().spent,6)
})

test('session overrides stale local preference until quota recovers',()=>{
 const html=fs.readFileSync('src/ui-html.js','utf8')
 const prefs=html.slice(html.indexOf('const memoryPrefs='),html.indexOf('function showStep(index)'))
 const local=new Map(),session=new Map()
 const storage=m=>({getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)})
 const load=()=>require('node:vm').runInNewContext(prefs+';({uiRead,uiSave})',{
   localStorage:disk,sessionStorage:storage(session),window:{appInstance:'test'},toast:()=>{}
 })
 let disk=storage(local)
 load().uiSave('advanced','0')
 disk.setItem=()=>{throw Error('quota')}
 load().uiSave('advanced','1')
 assert.equal(load().uiRead('advanced'),'1')
 disk=storage(local)
 load().uiSave('advanced','0')
 assert.equal(session.size,0)
 assert.equal(load().uiRead('advanced'),'0')
})
test('library includes numeric unit zero',()=>{
 const {query}=require('../src/library')
 const result=query([{unit:0,prompt:'sample',answer:'yes'}],[],{unit:'0'})
 assert.deepEqual(result.units,[0])
 assert.equal(result.rows[0].unit,0)
 const normalized=query([{unit:' 01 ',prompt:'a',answer:'yes'},{unit:' ',prompt:'b',answer:'no'}],[],{unit:1})
 assert.deepEqual(normalized.units,[1])
 assert.equal(normalized.matched,1)
})
function isolatedCheckpoint(t){
 const dir=tmp(t)
 fs.cpSync('src',path.join(dir,'src'),{recursive:true})
 const load=name=>require(path.join(dir,'src',name))
 return {cp:load('checkpoint'),file:load('config').dataFile('checkpoint.json'),io:load('vault').io}
}
test('invalid checkpoint input leaves no record or lease',t=>{
 const {cp,file}=isolatedCheckpoint(t)
 for(const units of [[1,1.5],[0],[-1],['1'],Array(2),null,{},[Infinity]])
   assert.throws(()=>cp.begin({sco:'demo'},units),/中断记录/)
 for(const sco of [null,'','  ',42])assert.throws(()=>cp.begin({sco},[1]),/中断记录/)
 assert.equal(fs.existsSync(file),false)
 assert.equal(fs.existsSync(file+'.guard'),false)
})
test('malformed records and uncertain legacy owners remain byte-identical',t=>{
 const {cp,file}=isolatedCheckpoint(t)
 const id=cp.begin({sco:'demo'},[1])
 cp.release(id)
 const v=cp.read()
 delete v.guarded
 for(const raw of ['', '{',... [undefined,null,0,-1,1.5,'23',2147483648].map(pid=>JSON.stringify({...v,pid}))]){
   fs.writeFileSync(file,raw)
   assert.throws(()=>cp.finish('demo',id),/中断记录/)
   assert.equal(fs.readFileSync(file,'utf8'),raw)
 }
 fs.writeFileSync(file,JSON.stringify(v))
 assert.equal(cp.finish('demo',id),false)
 assert.ok(fs.existsSync(file))
})
test('EISDIR falls back to exclusive copy without replacing pending data',t=>{
 const {cp,file,io}=isolatedCheckpoint(t)
 io.linkSync=()=>{throw Object.assign(Error(),{code:'EISDIR'})}
 const id=cp.begin({sco:'demo'},[1])
 cp.release(id)
 const before=fs.readFileSync(file)
 assert.throws(()=>cp.begin({sco:'other'},[2]),{code:'EEXIST'})
 assert.deepEqual(fs.readFileSync(file),before)
 assert.equal(cp.finish('demo',id),true)
})
test('invalid filters never match unassigned units',()=>{
 const {query}=require('../src/library')
 const rows=[{prompt:'a',answer:'b'}]
 for(const unit of ['abc','  ',-1,'-1',false,{}])assert.equal(query(rows,[],{unit}).matched,0)
 for(const unit of [undefined,null,''])assert.equal(query(rows,[],{unit}).matched,1)
})
test('concurrent acknowledgement and encrypted budget cold starts',async t=>{
 const dir=tmp(t)
 const p=path
const run=(code)=>spawn(process.execPath,['-e',code],{cwd:dir,windowsHide:true,stdio:['ignore','pipe','inherit']})
const capture=async c=>{let s='';c.stdout.on('data',b=>s+=b);assert.equal((await once(c,'exit'))[0],0);return s.trim()}

 fs.cpSync('src',p.join(dir,'src'),{recursive:true})
 const cp="const cp=require('./src/checkpoint');"
 const owner=run(cp+"console.log(cp.begin({sco:'a',name:'stub'},[1]));setInterval(()=>{},5000)")
 t.after(()=>{if(owner.exitCode===null&&!owner.killed)owner.kill()})
 const id=(await once(owner.stdout,'data'))[0].toString().trim()
 assert.equal(await capture(run(cp+"console.log(cp.finish('a','"+id+"'))")),'false')
 assert.equal(await capture(run(cp+"try{cp.begin({sco:'b'},[1])}catch(e){console.log(e.code, e.message.includes('其他实例'))}")),'EEXIST true')
 const exited=once(owner,'exit')
 owner.kill()
 await exited
 const answers=await Promise.all(Array.from({length:5},()=>capture(run(cp+"console.log(cp.finish('a','"+id+"'))"))))
 assert.equal(answers.filter(v=>v==='true').length,1)

 const {store}=require(p.join(dir,'src','ai-store')),db=store(dir)
 const request="const db=require('./src/ai-store').store(process.cwd());const ask=require('./src/flash').createFlash({...db,track:true,send:async(k,t,a,s,u)=>{u({prompt_tokens:10,completion_tokens:20});return 'demo'}});ask({key:'fixture-example',text:'Q',consent:true}).then(r=>console.log(r.ok))"
 const results=await Promise.all(Array.from({length:4},()=>capture(run(request))))
 const total=db.load()
 assert.deepEqual(results,['true','true','true','true'])
 assert.equal(total.today.known,4)
 assert.equal(total.spent,results.filter(v=>v==='true').length*2)
})
