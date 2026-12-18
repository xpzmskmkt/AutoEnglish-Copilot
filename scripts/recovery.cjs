const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const vm = require('node:vm')
const test = require('node:test')
const assert = require('node:assert/strict')
const {parseCSV} = require('../src/import-csv')
function sandbox(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(),'al-recovery-'))
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
  fs.cpSync(path.join(__dirname,'../src'),path.join(root,'src'),{recursive:true})
  const load = file => require(path.join(root,'src',file))
  load('config').cfg.courseId='1'
  return load
}

test('CSV quoted names, escaped quotes, multiline values and invalid rows',()=>{
  const data = parseCSV('\ufeff"prompt","answer"\r\n"A ""B"", C","one\r\ntwo"\r\n')
  assert.deepEqual(data,[{prompt:'A "B", C',answer:'one\r\ntwo'}])
  for (const bad of ['','prompt,answer','answer,ANSWER\n1,2','prompt,answer\none','prompt,answer\nA,"B','prompt,answer\nA,"B"C','prompt,answer\nA,B,C']) assert.throws(()=>parseCSV(bad),/CSV/)
})
test('bank canonicalizes identifiers and never persists conflicting aliases',t=>{
  const bank=sandbox(t)('bank')
  const entry={prompt:'question text',answer:'fixture',courseid:'2',bookversion:'X'}
  bank.upsert(entry)
  const [saved]=bank.load().entries
  assert.equal(saved.courseId,'2')
  assert.equal(saved.bookVersion,'X')
  assert.equal(saved.courseid,undefined)
  assert.throws(()=>bank.importList([{...entry,courseId:'3'}]),/冲突/)
  assert.equal(bank.load().entries.length,1)
})
test('expired session and study URLs do not match the course catalog',async t=>{
  const load=sandbox(t), cdp=load('cdp'), catalog=load('catalog')
  const url=load('config').catalogUrl()
  const location={href:url},document={body:{innerText:'登录已过期，请重新登录后查看课程'},querySelector:()=>null}
  cdp.list=async()=>[{url}]
  cdp.connect=async()=>({close(){},js:async expr=>vm.runInNewContext(expr,{URL,document,location})})
  assert.equal(await catalog.loggedIn(),false)
  document.body.innerText='学习进度 退出登录'
  assert.equal(await catalog.loggedIn(),true)
  location.href+='&sco=ITEM-ab'
  assert.equal(await catalog.loggedIn(),false)
  assert.equal(cdp.catalogMatch(url).test(location.href),false)
  assert.equal(load('catalog-load').sameCourse(location.href,url),false)
})
test('dry execution never contacts a browser',async t=>{
  const load=sandbox(t)
  load('cdp').list=()=>assert.fail('unexpected access')
  assert.deepEqual(await load('item').runItem({dry:true}),{status:'dry'})
})
test('batch resets state even when browser start throws',async t=>{
  const load=sandbox(t), driver=load('driver')
  load('edge').ensure=async()=>{throw Error('fixture')}
  await assert.rejects(driver.runBatch({}),/fixture/)
  assert.equal(driver.getState().running,false)
  assert.equal(driver.getState().phase,'idle')
})
test('delayed first edit is rechecked after remount',async()=>{
  const {fill}=require('../src/blank-input')
  for(const [sequence,expected] of [
    [['attempted',null,'occupied','wrong'],'mismatch'],
    [['attempted',null,'occupied','new','new'],'verified'],
    [['attempted',null,'attempted',null],'missing']
  ]) assert.equal(await fill({js:async()=>sequence.shift(),sleep:async()=>{},index:0,text:'new',frame:''}),expected)
})
test('page metadata retries a missing document and malformed results',async()=>{
  const src=fs.readFileSync(require.resolve('../src/item'),'utf8')
  const start=src.indexOf('  let info = {};'), end=src.indexOf('  if (info.nested',start)
  assert.ok(start>0 && end>start)
  const replies=[null,'not JSON','null','{"err":"no-body"}','{"acc":null,"ch":2}']
  const result=await vm.runInNewContext('(async()=>{'+src.slice(start,end)+'return info})()',{
    js:async()=>replies.shift(),sleep:async()=>{},INFO_EXPR:'',out(){}
  })
  assert.equal(result.ch,2)
  assert.equal(replies.length,0)
})

const {saveHarvestHistory,readHarvestHistory} = require('../src/harvest-history')
const row = sco => ({sco,entries:[{prompt:'sample',answer:'value'}]})
test('malformed, truncated, invalid UTF8 and unreadable history never get replaced',t=>{
  const file=sandbox(t)('config').dataFile('harvest.json')
  for(const raw of ['[','null','{}','[{}]','[{"sco":"a","entries":[null]}]',JSON.stringify([row('a'),row('a')]),Buffer.from([255])]){
    fs.writeFileSync(file,raw)
    for(const rows of [[],[row('b')]]) assert.throws(()=>saveHarvestHistory(file,rows),/拒绝覆盖/)
    assert.deepEqual(fs.readFileSync(file),Buffer.from(raw))
    assert.deepEqual(fs.readdirSync(path.dirname(file)),['harvest.json'])
  }
  fs.unlinkSync(file)
  fs.mkdirSync(file)
  assert.throws(()=>saveHarvestHistory(file,[row('b')]),/拒绝覆盖/)
  assert.ok(fs.statSync(file).isDirectory())
})
test('history merges by id and saves exact previous bytes, skips empty writes',t=>{
  const file=sandbox(t)('config').dataFile('harvest.json')
  saveHarvestHistory(file,[])
  assert.ok(!fs.existsSync(file))
  const bytes='\ufeff'+JSON.stringify([row('a'),row('b')])
  fs.writeFileSync(file,bytes)
  saveHarvestHistory(file,[])
  assert.equal(fs.readFileSync(file,'utf8'),bytes)
  const update={...row('a'),name:'changed'}
  saveHarvestHistory(file,[update,row('c')])
  assert.deepEqual(readHarvestHistory(file),[update,row('b'),row('c')])
  assert.equal(fs.readFileSync(file+'.bak','utf8'),bytes)
  fs.writeFileSync(file+'.lock','held')
  assert.throws(()=>saveHarvestHistory(file,[row('d')]),{code:'EEXIST'})
  assert.equal(fs.readFileSync(file+'.lock','utf8'),'held')
  assert.equal(readHarvestHistory(file).length,3)
})
test('failed exclusive publish restores old data and releases lock',t=>{
  const file=sandbox(t)('config').dataFile('harvest.json')
  saveHarvestHistory(file,[row('a')])
  const link=fs.linkSync
  try {
    fs.linkSync=(from,to)=>{if(to===file)throw Error('busy');link(from,to)}
    assert.throws(()=>saveHarvestHistory(file,[row('b')]),/busy/)
  } finally {fs.linkSync=link}
  assert.deepEqual(readHarvestHistory(file),[row('a')])
  assert.deepEqual(fs.readdirSync(path.dirname(file)).sort(),['harvest.json','harvest.json.bak'])
})
test('invalid history stops collection before launching browser',async t=>{
  const load=sandbox(t)
  fs.writeFileSync(load('config').dataFile('harvest.json'),'[')
  load('edge').ensure=()=>assert.fail('unexpected browser start')
  await assert.rejects(load('harvest').harvest(),/拒绝覆盖/)
})
test('navigation failures and slow frames wait instead of skipping',async t=>{
  const load=sandbox(t),cdp=load('cdp'),loader=load('catalog-load')
  const waits=[]
  cdp.sleep=async ms=>waits.push(ms)
  loader.load=async()=>({launched:true})
  let n=0
  cdp.list=async()=>{
    if (!n++) throw Error('transient')
    return [{id:1,url:load('config').catalogUrl()+'&sco=ITEM-ab'}]
  }
  const replies=[null,'{','{"err":"no-body"}',JSON.stringify({n:1,rows:[{}],questions:[]})]
  const data=await load('harvest').readOne({tab:{id:1},c:{js:async()=>replies.shift()}},'ITEM-ab')
  assert.equal(data.n,1)
  assert.deepEqual(waits,[500,500,3000,1200,1200,1200])
})

for (const failure of ['heartbeat','retry','stop']) {
  test('no second item or final refresh after failed recovery: '+failure,async t=>{
    const load=sandbox(t),catalog=load('catalog'),cdp=load('cdp'),abort=load('abort')
    let opened=0,refreshes=0,attempts=0
    abort.hook=()=>()=>{}
    abort.sleep=async()=>{}
    load('edge').ensure=async()=>{opened++;return true}
    catalog.ensureCatalogTab=async()=>({})
    catalog.dumpRows=async()=>{refreshes++;return [{unit:1,sco:'ITEM-aa',icon:'fa-circle'}]}
    catalog.buildQueue=()=>({items:[{sco:'ITEM-aa',unit:1,name:'fixture'}]})
    cdp.list=async()=>[]
    cdp.newTab=async()=>{throw Error('fixture')}
    cdp.probe=async()=>failure!=='heartbeat' && !attempts
    load('item').runItem=async()=>{
      attempts++
      if (failure==='stop') abort.stop('fixture')
      return {status:'error',err:'Target closed'}
    }
    // Simulate login refusal without waiting for the real 90s timeout.
    catalog.loggedIn=async()=>{
      if(opened===1)return true
      return false
    }
    const driver=load('driver')
    const now=Date.now
    let clock=now()
    Date.now=()=>{clock+=opened>1?100000:1;return clock}
    try {
      const code=await driver.runBatch({units:[1]})
      assert.equal(code,failure==='stop'?0:1)
    } finally {Date.now=now}
    assert.equal(attempts,failure==='heartbeat'?0:1)
    assert.equal(refreshes,1)
    assert.equal(driver.getState().running,false)
    assert.equal(driver.getState().current,null)
    assert.equal(driver.getState().items.length,0)
  })
}

test('external edit during history preparation is not overwritten',t=>{
  const file=sandbox(t)('config').dataFile('harvest.json')
  saveHarvestHistory(file,[row('a')])
  const sync=fs.fsyncSync
  try {
    fs.fsyncSync=fd=>{
      sync(fd)
      fs.writeFileSync(file,JSON.stringify([row('other')]))
    }
    assert.throws(()=>saveHarvestHistory(file,[row('b')]),/其他程序修改/)
  } finally {fs.fsyncSync=sync}
  assert.deepEqual(readHarvestHistory(file),[row('other')])
  assert.deepEqual(fs.readdirSync(path.dirname(file)),['harvest.json'])
})
test('failed browser spawn emits a handled error without opening a browser',async()=>{
  const {EventEmitter}=require('node:events')
  const source=fs.readFileSync(require.resolve('../src/edge'),'utf8')
  const fake={
    fs:{existsSync:()=>true,mkdirSync(){}},path,
    child_process:{spawn(){
      const p=new EventEmitter()
      process.nextTick(()=>p.emit('error',Error('missing')))
      return p
    }},
    './cdp':{probe:async()=>false},
    './config':{cfg:{browserPath:'fixture'},profilePath:()=>'.',catalogUrl:()=>''},
    './logger':{log(){}}
  }
  const context={require:k=>fake[k],module:{exports:{}},process:{env:{}}}
  vm.runInNewContext(source,context)
  assert.equal(await context.module.exports.ensure(),false)
})

test('collector refuses another tab or navigation after destination check',async t=>{
  const load=sandbox(t),loader=load('catalog-load')
  load('cdp').sleep=async()=>{}
  loader.load=async()=>({launched:true})
  const {readOne}=load('harvest')
  const url=load('config').catalogUrl()
  const sess={tab:{id:1},c:{js:()=>assert.fail('read wrong tab')}}
  loader.destination=async()=>({id:2})
  assert.equal((await readOne(sess,'ITEM-ab')).err,'nav-timeout')
  loader.destination=async()=>({id:1})
  for (const href of [url,url+'&sco=ITEM-abc',url+'2&sco=ITEM-ab']) {
    sess.c.js=async expr=>vm.runInNewContext(expr,{URL,location:{href}})
    assert.equal((await readOne(sess,'ITEM-ab')).err,'wrong-target')
  }
  const doc={body:{innerText:''},querySelector:()=>null,querySelectorAll:()=>[]}
  sess.c.js=async expr=>vm.runInNewContext(expr,{URL,location:{href:url+'&sco=ITEM-ab'},document:doc})
  assert.equal((await readOne(sess,'ITEM-ab')).n,0)
})

test('an aborted collection stops on the first page and never saves partial history',async t=>{
  const load=sandbox(t), cdp=load('cdp'), catalog=load('catalog')
  const file=load('config').dataFile('harvest.json')
  const initial=JSON.stringify([row('old')])
  fs.writeFileSync(file,initial)
  cdp.sleep=async()=>{}
  load('edge').ensure=async()=>true
  load('driver').ensureLogin=async()=>true
  catalog.dumpRows=async()=>['ITEM-aa','ITEM-bb'].map(sco=>({unit:1,sco,icon:'fa-circle',text:sco}))
  catalog.ensureCatalogTab=async()=>({id:1})
  const loader=load('catalog-load')
  let launches=0,closed=false
  loader.load=async()=>{launches++;return {launched:true}}
  loader.destination=async()=>({id:1})
  cdp.connect=async()=>({
    js:async()=>{throw new (load('abort').AbortError)('stop')},
    cmd:async()=>({result:{}}),
    close(){closed=true}
  })
  await assert.rejects(load('harvest').harvest({all:true}),{aborted:true})
  assert.equal(launches,1)
  assert.equal(closed,true)
  assert.equal(fs.readFileSync(file,'utf8'),initial)
  assert.equal(fs.existsSync(file+'.bak'),false)
})

test('empty CSV version follows the current course only',t=>{
  const load=sandbox(t),bank=load('bank')
  load('config').cfg.bookVersion='A'
  bank.importList(parseCSV('prompt,answer,bookVersion\nA sample question,yes,  '))
  assert.equal(bank.lookup({prompt:'A sample question'})?.answer,'yes')
  assert.equal(bank.load().entries[0].bookVersion,'A')
  assert.ok(!bank.lookup({prompt:'A sample question',bookVersion:'B'}))
  bank.importList(parseCSV('prompt,answer,courseid,bookVersion\nother,no,2,'))
  assert.equal(bank.load().entries[1].bookVersion,'')
})
test('login and catalog prefer the live course tab, skipping closed and stale tabs',async t=>{
  const load=sandbox(t),cdp=load('cdp'),cat=load('catalog'),url=load('config').catalogUrl()
  const tabs=['closed','expired','live'].map(id=>({id,url,webSocketDebuggerUrl:id}))
  const closed=[]
  const request=t.mock.method(global,'fetch',async()=>({json:async()=>tabs.map(tab=>({...tab,type:'page'}))}))
  assert.equal(await cdp.tidy(),0)
  assert.equal(request.mock.callCount(),1)
  cdp.list=async()=>tabs
  cdp.connect=async id=>{
    if(id==='closed')throw Error('gone')
    return {js:async()=>id==='live'?'yes':'no',close(){closed.push(id)}}
  }
  assert.equal(await cat.loggedIn(),true)
  assert.equal((await cat.ensureCatalogTab()).id,'live')
  assert.deepEqual(closed,['expired','live','expired','live'])
  cdp.list=async()=>{throw Error('offline')}
  assert.equal(await cat.loggedIn(),false)
})
test('login response reports startup, timeout, exception and success separately',async t=>{
  const load=sandbox(t),ui=load('ui'),edge=load('edge'),driver=load('driver')
  edge.ensure=async()=>false
  assert.match((await ui.actLogin()).error,/浏览器/)
  edge.ensure=async()=>true
  driver.ensureLogin=async()=>false
  assert.equal((await ui.actLogin()).ok,false)
  driver.ensureLogin=async()=>{throw Error('offline')}
  assert.equal((await ui.actLogin()).ok,false)
  driver.ensureLogin=async()=>true
  assert.equal((await ui.actLogin()).ok,true)
})
test('page one is durable in both files when page two aborts',async t=>{
  const load=sandbox(t),cdp=load('cdp'),cat=load('catalog'),loader=load('catalog-load')
  cdp.sleep=async()=>{}
  load('edge').ensure=load('driver').ensureLogin=async()=>true
  cat.dumpRows=async()=>['ITEM-aa','ITEM-bb'].map(sco=>({unit:1,sco,icon:'fa-circle',text:sco}))
  cat.ensureCatalogTab=async()=>({id:1})
  loader.load=async()=>({launched:true})
  loader.destination=async()=>({id:1})
  let n=0
  cdp.connect=async()=>({cmd:async()=>({result:{}}),close(){},js:async()=>{
    if(n++) throw new (load('abort').AbortError)('stop')
    return JSON.stringify({n:2,questions:[],rows:[{i:1,key:'Example answer',before:'First sample question'},{i:2,key:'Answers will vary.',before:'Second sample question'}]})
  }})
  await assert.rejects(load('harvest').harvest({all:true,units:[1]}),{aborted:true})
  const history=readHarvestHistory(load('config').dataFile('harvest.json'))
  assert.deepEqual(history.map(h=>h.sco),['ITEM-aa'])
  assert.equal(history[0].entries.length,2)
  assert.equal(load('bank').stats().total,1)
})
test('external edit at backup rotation survives',t=>{
  const file=sandbox(t)('config').dataFile('harvest.json')
  saveHarvestHistory(file,[row('initial')])
  const rename=fs.renameSync
  try {
    fs.renameSync=(a,b)=>{
      rename(a,b)
      if(b===file+'.bak')fs.writeFileSync(file,JSON.stringify([row('outside')]))
    }
    assert.throws(()=>saveHarvestHistory(file,[row('new')]),/其他程序修改/)
  } finally {fs.renameSync=rename}
  assert.deepEqual(readHarvestHistory(file),[row('outside')])
})

test('edit immediately before rotation is restored; missing primary never starts an empty history',t=>{
  const file=sandbox(t)('config').dataFile('harvest.json')
  saveHarvestHistory(file,[row('initial')])
  const rename=fs.renameSync
  try {
    fs.renameSync=(a,b)=>{
      if(a===file)fs.writeFileSync(file,JSON.stringify([row('last')]))
      rename(a,b)
    }
    assert.throws(()=>saveHarvestHistory(file,[row('new')]),/其他程序修改/)
  } finally {fs.renameSync=rename}
  assert.deepEqual(readHarvestHistory(file),[row('last')])
  fs.unlinkSync(file)
  assert.throws(()=>saveHarvestHistory(file,[row('new')]),/备份/)
  assert.deepEqual(readHarvestHistory(file+'.bak'),[row('last')])
})

test('concurrent read during rotation window reads validated backup without breaking write or lock',t=>{
  const file=sandbox(t)('config').dataFile('harvest.json')
  saveHarvestHistory(file,[row('initial')])
  const rename=fs.renameSync
  let seen
  try {
    fs.renameSync=(a,b)=>{
      rename(a,b)
      if(b===file+'.bak'){
        assert.equal(fs.existsSync(file),false)
        seen=readHarvestHistory(file)
        assert.throws(()=>saveHarvestHistory(file,[row('race')]),e=>e.code==='EEXIST'&&/恢复/.test(e.message))
      }
    }
    saveHarvestHistory(file,[row('new')])
  } finally {fs.renameSync=rename}
  assert.deepEqual(seen,[row('initial')])
  assert.deepEqual(readHarvestHistory(file),[row('initial'),row('new')])
})

test('hard kill mid-rotation allows validated backup reads and blocks writes until recovered',t=>{
  const file=sandbox(t)('config').dataFile('harvest.json')
  saveHarvestHistory(file,[row('initial')])
  fs.renameSync(file,file+'.bak')
  fs.writeFileSync(file+'.lock','')
  fs.writeFileSync(file+'.orphan.tmp','[]')
  assert.deepEqual(readHarvestHistory(file),[row('initial')])
  assert.throws(()=>saveHarvestHistory(file,[row('new')]),e=>e.code==='EEXIST'&&/harvest\.json\.bak/.test(e.message)&&/恢复/.test(e.message))
  fs.unlinkSync(file+'.lock')
  assert.throws(()=>saveHarvestHistory(file,[row('new')]),/harvest\.json\.bak.*恢复|恢复.*harvest\.json\.bak/)
  assert.equal(fs.existsSync(file+'.lock'),false)
  const bak=fs.readFileSync(file+'.bak')
  fs.writeFileSync(file+'.bak','{"bad":true}')
  assert.throws(()=>readHarvestHistory(file),/顶层必须为数组/)
  fs.writeFileSync(file+'.bak',bak)
  fs.writeFileSync(file,'{"bad":true}')
  assert.throws(()=>readHarvestHistory(file),/顶层必须为数组/)
  fs.unlinkSync(file)
  fs.renameSync(file+'.bak',file)
  fs.unlinkSync(file+'.orphan.tmp')
  assert.deepEqual(saveHarvestHistory(file,[row('new')]),[row('initial'),row('new')])
  assert.deepEqual(readHarvestHistory(file),[row('initial'),row('new')])
})

test('interrupted item persists, stays scoped, and requires matching acknowledgement', t=>{
  const load=sandbox(t),cp=load('checkpoint'),{cfg}=load('config')
  cp.begin({sco:'ITEM-a',name:'sample'},[1])
  const record=cp.read()
  assert.throws(()=>cp.begin({sco:'ITEM-b'},[1]),{code:'EEXIST'})
  cfg.courseId='2'
  assert.equal(cp.read(),null)
  cfg.courseId='1'
  assert.equal(cp.finish(record.sco,'stale'),false)
  assert.deepEqual(cp.read(),record)
  assert.equal(cp.finish(record.sco,record.id),true)
  assert.equal(cp.read(),null)
})

test('restart checks the live directory before rebuilding a queue',async t=>{
  const load=sandbox(t),cat=load('catalog'),cp=load('checkpoint')
  cp.begin({sco:'ITEM-aa',name:'lesson'},[1])
  load('edge').ensure=cat.loggedIn=async()=>true
  cat.ensureCatalogTab=async()=>({})
  let icon='fa-circle', builds=0
  cat.dumpRows=async()=>[{unit:1,sco:'ITEM-aa',icon}]
  cat.buildQueue=()=>{ builds++;return {items:[]} }
  const driver=load('driver')
  assert.equal(await driver.runBatch({units:[1]}),1)
  assert.equal(builds,0)
  assert.ok(cp.read())
  icon='sound|fa-check'
  await driver.runBatch({units:[1]})
  assert.equal(builds,1)
  assert.equal(cp.read(),null)
})
