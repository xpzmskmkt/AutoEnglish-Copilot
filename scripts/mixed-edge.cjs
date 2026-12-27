// Synthetic pages only. Execute the actual form handlers up to the submit boundary.
const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const source = fs.readFileSync(require.resolve('../src/item'), 'utf8')
function section(start,end) {
  const a = source.indexOf(start), b = source.indexOf(end,a)
  assert.ok(a>=0 && b>a)
  return source.slice(a,b)
}
const handlers = section("  const mixed = require", "  if (!scored && areaMode") +
  section("  const frameOffset =", "  out('SUBMITTING');")

async function run() {
  const browser = await chromium.launch({channel:'msedge',headless:true})
  try {
    const page = await browser.newPage({offline:true})
    await page.setContent('<iframe></iframe>')
    const playback=require('../src/playback')
    // pkg erases Function#toString. Both browser probes must work without it.
    const options={frame:'const d=document;',expected:0,rate:1,js:code=>page.evaluate(code),sleep:async()=>{},out:()=>{}}
    const original=Function.prototype.toString
    let scripts=[]
    try{
      Function.prototype.toString=()=> 'function () { [native code] }'
      await playback.monitor({...options,expected:1,js:async code=>{
        scripts.push(code)
        return [{dur:2,ended:true}]
      }})
    }finally{Function.prototype.toString=original}
    assert.equal(scripts.length,3)
    for(const code of scripts)assert.doesNotMatch(code,/native code/)
    assert.equal(await playback.monitor(options),null)
    await page.setContent('<audio></audio>')
    await page.evaluate(()=>{
      const el=document.querySelector('audio')
      Object.defineProperty(el,'duration',{value:2})
      el.play=async()=>Object.defineProperty(el,'ended',{value:true})
    })
    assert.equal(await playback.monitor({...options,expected:1}),null)
    assert.equal(await playback.monitor({...options,expected:1,js:async()=>null}),'media_load')
    for(const scenario of ['late','placeholder','visibleMissing','three','hiddenWithSource','disabledPreload']){
      await page.setContent('<video></video>')
      await page.evaluate(kind=>{
        const player=document.querySelector('video')
        window.plays=0
        window.ready=m=>{
          Object.defineProperty(m,'duration',{value:4})
          m.play=async()=>{window.plays++;Object.defineProperty(m,'ended',{value:true})}
        }
        if(kind==='disabledPreload'){
          player.preload='none'
          player.setAttribute('src','about:blank')
          Object.defineProperty(player,'networkState',{value:1})
          Object.defineProperty(player,'error',{value:null})
          player.load=()=>window.ready(player)
        }else if(kind!=='late')window.ready(player)
        if(kind==='three')for(let i=0;i<2;i++)window.ready(document.body.appendChild(document.createElement('audio')))
        if(['placeholder','visibleMissing','hiddenWithSource'].includes(kind)){
          const empty=document.body.appendChild(document.createElement('audio'))
          empty.controls=true
          empty.hidden=kind!=='visibleMissing'
          if(kind==='hiddenWithSource')empty.dataset.src='delayed'
        }
      },scenario)
      let now=0
      const result=await playback.monitor({...options,clock:()=>now,expected:await page.locator('video,audio').count(),sleep:async ms=>{
        now+=ms
        if(scenario==='late'&&now===12000)await page.evaluate(()=>window.ready(document.querySelector('video')))
      }})
      const blocked=['visibleMissing','hiddenWithSource'].includes(scenario)
      assert.equal(result,blocked?'media_load':null,scenario)
      assert.equal(await page.evaluate(()=>window.plays),blocked?0:scenario==='three'?3:1,scenario)
    }
    assert.equal(playback.waitMs(240,1),270000)
    assert.equal(playback.normalize(16),1)
      for(const rate of playback.speeds){
        const expr='('+playback.start+')(document,'+rate+')'
        const actual=await page.evaluate(async code=>{
          document.querySelectorAll('audio,video').forEach(m=>m.remove())
          const media=['audio','video'].map(tag=>{
            const m=document.createElement(tag)
            Object.defineProperty(m,'duration',{value:240})
            m.play=async()=>{}
            document.body.appendChild(m)
            return m
          })
          await eval(code)
          return media.map(m=>m.playbackRate)
        },expr)
        assert.deepEqual(actual,[rate,rate])
      }
    await page.setContent('<iframe></iframe>')
    const frame = 'const d=document.querySelector("iframe").contentDocument;'
    async function exercise({ bothEmpty=false, prior=[], layout, resolveAI, match, reference='', short=false, mode='both', missing=false, redraw=false, late=false, pure=false, locked=false }={}) {
      await page.evaluate(pure=>{
        const d=document.querySelector('iframe').contentDocument
        d.body.innerHTML=(pure?'':'<et-blank><span class="blank"><input></span><span class="key">sample</span></et-blank>')+
          '<div>Short prompt<textarea class="blank">OK</textarea></div>'+
          '<div>Another long prompt<textarea class="blank"></textarea></div><button>Submit</button>'
        window.edits=0
        d.addEventListener('input',()=>window.edits++)
      },pure)
      if(reference)await page.evaluate(value=>{
        const d=document.querySelector('iframe').contentDocument
        const key=d.createElement('span')
        key.className='key'
        key.textContent=value
        d.querySelectorAll('textarea')[1].parentNode.appendChild(key)
      },reference)
      if(short)await page.evaluate(()=>{
        const d=document.querySelector('iframe').contentDocument
        d.body.insertAdjacentHTML('afterbegin','<p>First question?</p><p>Second question?</p>')
        d.querySelectorAll('textarea')[0].parentNode.firstChild.nodeValue='Q1'
        d.querySelectorAll('textarea')[1].parentNode.firstChild.nodeValue='Q2'
      })
      if(layout)await page.evaluate(layout=>{
        const t=document.querySelector('iframe').contentDocument.querySelectorAll('textarea')[1]
        if(layout==='split'){t.parentNode.firstChild.nodeValue='';t.parentNode.insertAdjacentHTML('beforebegin','<p>Explain your opinion in English.</p>')}
        if(layout==='short')t.parentNode.firstChild.nodeValue='Why?'
        if(layout==='mixed'){t.parentNode.firstChild.nodeValue='';t.parentNode.insertAdjacentHTML('beforebegin','<p>Where do you live?</p>')}
        if(layout==='label'||layout==='noisy'){
          t.parentNode.firstChild.nodeValue='回答：'
          if(layout==='noisy'){
            t.ownerDocument.body.insertAdjacentHTML('afterbegin','<p>Unrelated question?</p>')
            t.parentNode.insertAdjacentHTML('beforebegin','<p>What happened?</p><br><p>答案：</p><span class="key">secret</span>')
          }
        }
        if(layout==='boundary'){
          t.parentNode.insertAdjacentHTML('beforebegin','<p>Unrelated introduction</p>')
          t.parentNode.innerHTML='<et-choice>Wrong prompt</et-choice><textarea class="blank"></textarea>'
        }
        if(layout==='hiddenControl')t.parentNode.innerHTML='<div style="display:none"><label for="a">Wrong prompt</label><input></div><details><label for="a">Wrong prompt</label></details><p>Correct question?</p><textarea id="a" class="blank"></textarea>'
        if(layout==='numbers')t.parentNode.innerHTML='Calculate <strong>12</strong> + <strong>34</strong> =<textarea class="blank"></textarea>'
        if(layout==='keyword')t.parentNode.innerHTML='Explain your <em>answer</em>:<textarea class="blank"></textarea>'
        if(layout==='readonly')t.parentNode.innerHTML='<span contenteditable="false">Why is this?</span><textarea class="blank"></textarea>'
        if(layout==='other')t.parentNode.innerHTML='<input type="checkbox" id="flag"><label for="flag">Mark question</label><textarea class="blank"></textarea>'
        if(['table','flat','overflow','foreign'].includes(layout)){
          const prefix=(layout==='overflow'?'<p>Extra?</p>':'')+'<p>First?</p><p>Second?</p>'
          const flat='<label for="a">Answer 1:</label><textarea id="a" class="blank">OK</textarea><span>2.</span><textarea class="blank"></textarea>'
          const table='<table><tr><td><textarea class="blank">OK</textarea></td></tr><tr><td><textarea class="blank"></textarea></td></tr></table>'
          t.ownerDocument.body.innerHTML=(layout==='foreign'?'<input>':'')+prefix+(layout==='table'?table:flat)+'<button>Submit</button>'
        }
        if(layout==='inline')t.parentNode.innerHTML='请解释 <strong>光合作用</strong> 的含义：<textarea class="blank"></textarea>'
        if(layout==='reading')t.ownerDocument.body.insertAdjacentHTML('afterbegin','<p>First text?</p><p>Second text?</p>')
        if(layout==='list'){
          t.ownerDocument.querySelector('textarea').parentNode.firstChild.nodeValue='Q1'
          t.parentNode.firstChild.nodeValue='Q2'
          t.ownerDocument.body.insertAdjacentHTML('afterbegin','<ol><li><p>First?</p></li><li><p>Second?</p></li></ol>')
        }
        if(layout==='wrapped'){
          const d=t.ownerDocument
          d.body.innerHTML='<ol><li><p>First?</p></li><li><p>Explain the ending.</p></li></ol><div><div><textarea class="blank">OK</textarea></div><div><textarea class="blank"></textarea></div></div><button>Submit</button>'
        }
        if(layout==='single')t.parentNode.firstChild.nodeValue='谁？'
        if(layout==='masked'){
          t.parentNode.firstChild.nodeValue='答案（1）：'
          t.parentNode.insertAdjacentHTML('beforebegin','<p>Describe this.</p><span style="display:none">secret</span>')
        }
        if(layout==='aria'){
          t.parentNode.firstChild.nodeValue='回答：'
          t.setAttribute('aria-labelledby','myQuestion')
          t.ownerDocument.body.insertAdjacentHTML('afterbegin','<p id="myQuestion">What is<br>your view?<span class="key">hidden</span></p>')
        }
        if(layout==='stem')t.parentNode.innerHTML='<et-stem>Explain why.</et-stem><et-blank><textarea class="blank"></textarea></et-blank>'
        if(layout==='hint'){t.parentNode.firstChild.nodeValue='';t.placeholder='What do you think?'}
        if(layout==='context'||layout==='hiddenContext'){
          t.setAttribute('aria-describedby','source')
          t.ownerDocument.body.insertAdjacentHTML('afterbegin','<p id="source" class="question-context" '+(layout==='hiddenContext'?'hidden':'')+'>A short statement.</p>')
        }
        if(layout==='empty')t.parentNode.firstChild.nodeValue=''
        if(layout==='private')t.parentNode.firstChild.nodeValue='Mail test@example.invalid'
      },layout)
      if(bothEmpty)await page.evaluate(()=>{document.querySelector('iframe').contentDocument.querySelector('textarea').value=''})
      let pending=[], lookups=0, cleared=false
      const js=expr=>page.evaluate(expr)
      const context={
        FRAME:frame,mode,js,opts:{resolveAI},resub:false,info:{areas:2,eb:pure?0:1,bl:pure?0:1,acc:locked?100:null,hasSubmit:!locked},
        nameStr:'fixture',unit:1,section:'sample',sco:'fixture',natural:true,cfg:{},dry:false,
        out(){},shot:async()=>{},backToCat:async()=>{},verifySuccess:async status=>({status}),
        require:key=>{ assert.ok(['./mixed-forms','./blank-input'].includes(key));return require('../src/'+key.slice(2)) },
        fs:{existsSync:()=>prior.length>0,readFileSync:()=>JSON.stringify(prior),writeFileSync:(_,data)=>{pending=JSON.parse(data)}}, dataFile:()=>null,
        answerBank:{lookup:q=>{lookups++;if(!bothEmpty)assert.equal(q.idx,2);return missing?null:{match,answer:'stored'}},
          deriveAnswer:key=>{assert.equal(key,reference);return key||null}},
        randDwell:()=>2,
        sleep:async ms=>{
          if (!cleared && ((redraw && ms===800) || (late && ms===2000))) {
            cleared=true
            await page.evaluate(()=>{document.querySelector('iframe').contentDocument.querySelectorAll('textarea')[1].value=''})
          }
        }
      }
      const result=await vm.runInNewContext('(async()=>{'+handlers+'return {status:"ready"}})()',context)
      const values=await js('(()=>{'+frame+'return [...d.querySelectorAll("textarea")].map(t=>t.value)})()')
      assert.equal(values[0],bothEmpty?'':'OK')
      return {status:result.status,pending,lookups,values,edits:await page.evaluate(()=>window.edits)}
    }
    const blanks=require('../src/blank-input')
    for(const scenario of ['off','valid','invalid','stale','changed']){
      const trusted=scenario!=='off'
      await page.evaluate(()=>{
        const d=document.querySelector('iframe').contentDocument
        d.body.innerHTML='<p>The <et-blank><span class="blank">previous</span></et-blank> sky is <et-blank><span class="blank"></span><span class="key">unknown</span></et-blank>.</p><et-options><li>blue</li><li>white</li></et-options>'
        for(const li of d.querySelectorAll('li'))li.onclick=()=>{d.querySelectorAll('span.blank')[1].textContent=li.textContent}
      })
      const js=expr=>page.evaluate(expr)
      let calls=0
      const resolveAI=require('../src/fallback').createFallback('example-fixture-key',async body=>{
        calls++
        const q=JSON.parse(body.text)
        assert.deepEqual(q.options,['blue','white'])
        assert.match(q.question,/sky is \[TARGET\]/)
        assert.doesNotMatch(q.question,/previous|unknown/)
        if(scenario==='stale')await js('document.querySelector("iframe").contentDocument.querySelector("li").textContent="red"')
        if(scenario==='changed')await js('document.querySelector("iframe").contentDocument.querySelector("p").firstChild.nodeValue="Changed "')
        return {ok:true,answer:scenario==='invalid'?'{"answer":"red"}':'{"answer":"blue"}'}
      })
      const ctx={bmeta:await js(blanks.inspect(frame)),blanks,FRAME:frame,BLANK_FRAME:frame+blanks.fields,frameOffset:'const fr={left:0,top:0};',js,
        written:new Map(),opts:trusted?{resolveAI}:{},aiChecks:[],bank:[{txt:'blue'},{txt:'white'}],
        out(){},shot:async()=>{},backToCat:async()=>{},sleep:async()=>{},c:{cmd:async()=>{}}}
      const result=await vm.runInNewContext('(async()=>{'+section('  const remaining = bmeta','  // ---- 补漏')+'return {status:"ready"}})()',ctx)
      assert.equal(calls,trusted?1:0)
      assert.equal(result.status,scenario==='valid'?'ready':scenario==='stale'?'manual':'map_fail')
      assert.equal((await js(blanks.inspect(frame)))[1].cur,scenario==='valid'?'blue':'')
      for(const check of ctx.aiChecks)assert.ok(await check())
    }
    const skip=await exercise({mode:'objective'})
    assert.equal(skip.status,'subjective_skip')
    assert.equal(skip.lookups+skip.edits,0)
    for(const [layout,expected] of [['context','Context: A short statement. Question: Another long prompt'],['hiddenContext','Another long prompt'],['aria','What is your view?'],['stem','Explain why.'],['hint','What do you think?'],['short','Why?'],['split','Explain your opinion in English.'],['mixed','Where do you live?'],['private',null],['empty',null],['label',null],['wrapped','Explain the ending.'],['single','谁？'],['inline','请解释 光合作用 的含义：'],['reading','Another long prompt'],['numbers','Calculate 12 + 34 ='],['keyword','Explain your answer:'],['readonly','Why is this?'],['other',null],['boundary',null],['hiddenControl','Correct question?'],['table','Second?'],['flat','Second?'],['overflow',null],['foreign',null],['masked','Describe this.'],['noisy','What happened?'],['list','Second?']]){
      const sent=[]
      const resolveAI=require('../src/fallback').createFallback('demo-key-example123',async body=>{
        sent.push(JSON.parse(body.text).question)
        return {ok:true,answer:'{"answer":"demo"}'}
      })
      const r=await exercise({layout,missing:true,resolveAI,pure:layout!=='mixed'})
      assert.deepEqual(sent,expected?[expected]:[])
      assert.equal(r.status,expected?'ready':'need_answer')
      assert.deepEqual(r.values,['OK',expected?'demo':''])
    }
    const messages=[],seen=[]
    const simulated=require('../src/fallback').createFallback('synthetic_example',async body=>{
      seen.push(JSON.parse(body.text).question)
      return {ok:true,answer:JSON.stringify({answer:seen.length===1?'Example':null})}
    },line=>messages.push(line))
    const partial=await exercise({bothEmpty:true,missing:true,resolveAI:simulated,prior:[{sco:'fixture',idx:2,prompt:'',at:'original'}]})
    assert.deepEqual(seen,['Short prompt','Another long prompt'])
    assert.equal(partial.status,'need_answer')
    assert.equal(partial.edits,0)
    assert.deepEqual(partial.pending,[{sco:'fixture',idx:2,prompt:'Another long prompt',at:'original'}])
    assert.ok(messages.some(line=>line.includes('模型返回空答案')))
    const absent=await exercise({missing:true})
    assert.equal(absent.status,'need_answer')
    assert.equal(absent.edits,0)
    assert.deepEqual(absent.pending.map(p=>p.idx),[2])
    let requests=0
    const resolveAI=async prompt=>{requests++;assert.equal(prompt,'Another long prompt');return 'candidate'}
    for(const scenario of [{missing:true},{match:'conflict'},{match:'fuzzy'}]){
      const solved=await exercise({...scenario,resolveAI})
      assert.equal(solved.status,'ready')
      assert.deepEqual(solved.values,['OK','candidate'])
    }
    assert.equal((await exercise({match:'exact',resolveAI})).values[1],'stored')
    assert.equal(requests,3)
    assert.equal((await exercise({match:'exact',reference:'different',resolveAI})).values[1],'candidate')
    assert.equal((await exercise({match:'exact',reference:'stored',resolveAI})).values[1],'stored')
    assert.equal(requests,4)
    assert.equal((await exercise({missing:true,reference:'reference',resolveAI})).values[1],'candidate')
    assert.equal((await exercise({match:'fuzzy',reference:'stored',resolveAI})).values[1],'candidate')
    assert.equal(requests,6)
    assert.equal((await exercise({missing:true,reference:'reference'})).values[1],'reference')
    assert.equal((await exercise({match:'position',resolveAI:async()=>null})).values[1],'stored')
    assert.equal((await exercise({pure:true,missing:true,short:true,resolveAI:async q=>{
      assert.equal(q,'Second question?')
      return 'short answer'
    }})).values[1],'short answer')
    assert.equal((await exercise({missing:true,resolveAI:async()=>null})).status,'need_answer')
    const locked=await exercise({locked:true})
    assert.equal(locked.status,'locked')
    assert.equal(locked.edits+locked.lookups,0)
    for (const options of [{},{pure:true},{redraw:true}]) {
      const full=await exercise(options)
      assert.equal(full.status,'ready')
      assert.deepEqual(full.values,['OK','stored'])
      assert.equal(full.lookups,1)
    }
    assert.equal((await exercise({late:true})).status,'incomplete')
    await regression(page)
    await catalogMarkers(page)
    console.log('Edge mixed forms: skip, missing, locked, mixed, pure, refill, late clear OK')
  } finally { await browser.close() }
}
run().catch(e=>{console.error(e);process.exitCode=1})

// Exercise frame detection, mixed controls and per-slot mapping, without submission.
async function regression(page) {
  const detect=section('  const INFO_EXPR =', "  out('INFO '")
  const handle=section('  const frameOffset =', '  // ---- 补漏')
  const run=async (code,extra={})=>vm.runInNewContext('(async()=>{'+code+'})()',{
    FRAME:'const f=document.querySelector("iframe[name=contentFrame]");const d=f?f.contentDocument:document;',
    opts:{},out(){},js:s=>page.evaluate(s),sleep:async()=>{},require:k=>require('../src/'+k.slice(2)),
    shot:async()=>{},backToCat:async()=>{},...extra
  })
  await page.setContent('<iframe name="contentFrame"></iframe>')
  for(const tag of ['et-choice','et-tof','span class="blank"','et-matching','et-select','textarea class="blank"','et-blank']){
    await page.evaluate(tag=>{
      const host=document.querySelector('iframe').contentDocument
      host.body.innerHTML='<iframe></iframe><iframe></iframe>'
      const inner=host.querySelectorAll('iframe')[1].contentDocument
      inner.body.innerHTML='<'+tag+' id="target"></'+tag.split(' ')[0]+'>'
    },tag)
    const frame=await run(detect+'return FRAME')
    assert.equal(await page.evaluate('(()=>{'+frame+'return !!d.getElementById("target")})()'),true,tag)
  }
  for(const tag of ['audio','et-talk']){
    await page.evaluate(tag=>{
      const host=document.querySelector('iframe').contentDocument
      host.body.innerHTML='<iframe></iframe>'.repeat(4)
      host.querySelectorAll('iframe')[3].contentDocument.body.innerHTML='<'+tag+'></'+tag+'>'
    },tag)
    assert.equal((await run(detect+'return info')).nestedIndex,3)
  }
  for (const opt of ['','blue']) {
    await page.setContent('<et-options><li>'+opt+'</li></et-options><et-choice><li class="key" onclick="this.classList.add(\'chosen\')">x</li></et-choice><et-tof><div class="controls"><span class="key" onclick="this.classList.add(\'chosen\')">y</span></div></et-tof>')
    await run(handle,{info:{ch:1,tof:1}})
    assert.equal(await page.locator('.chosen').count(),2)
  }
  const runLocal=async(...args)=>structuredClone(await run(...args))
  for(const withBank of [false,true]){
    await page.setContent((withBank?'<et-options><li>other</li></et-options>':'')+
      '<et-blank><span class="blank" style="display:block;height:35px"></span><span class="key">late</span></et-blank>')
    await page.evaluate(()=>{
      const slot=document.querySelector('.blank')
      slot.onclick=()=>{slot.innerHTML='<input>'}
    })
    const c={cmd:async(method,p)=>{if(p.type==='mouseReleased')await page.mouse.click(p.x,p.y)}}
    assert.equal(await run(handle+'return "ok"',{info:{},c}),'ok')
    assert.equal(await page.locator('input').inputValue(),'late')
  }
  for(const keys of [['blue','blue'],['red','blue']]){
    await page.setContent(keys.map((key,i)=>'<et-blank><span class="blank" onclick="openSlot('+i+')"></span><span class="key">'+key+'</span></et-blank>').join('')+'<div class="optionsPicker"></div><style>.blank{display:block;height:40px;width:80px}</style>')
    await page.evaluate(()=>{
      window.openSlot=i=>{
        const panel=document.querySelector('.optionsPicker')
        panel.innerHTML='<button>blue</button>'+(i?'<button>red</button>':'')
        panel.onclick=e=>{document.querySelectorAll('.blank')[i].textContent=e.target.textContent;panel.innerHTML=''}
      }
    })
    const c={cmd:async(method,p)=>{
      if(p.type==='mouseReleased')await page.mouse.click(p.x,p.y)
      if(p.type==='keyDown')await page.evaluate(()=>document.querySelector('.optionsPicker').replaceChildren())
    }}
    const result=await run(handle+'return "ok"',{info:{},c})
    if(keys[0]==='red')assert.equal(result.status,'map_fail')
    else assert.deepEqual(await page.locator('.blank').allTextContents(),keys)
  }
  const cClick={cmd:async(method,p)=>{if(p.type==='mouseReleased')await page.mouse.click(p.x,p.y)}}
  await page.setContent(
    '<et-options><li>blue</li></et-options>'+
    '<et-blank><span class="blank" style="display:block;height:35px;width:80px"></span><span class="key">blue</span></et-blank>'+
    '<div class="optionsPicker"></div>'
  )
  await page.evaluate(()=>{
    const slot=document.querySelector('.blank'),panel=document.querySelector('.optionsPicker')
    slot.onclick=()=>{
      panel.innerHTML='<button>blues</button>'
      panel.onclick=e=>{slot.textContent=e.target.textContent;panel.innerHTML=''}
    }
  })
  const cBankPick={cmd:async(method,p)=>{
    if(p.type==='mouseReleased')await page.mouse.click(p.x,p.y)
    if(p.type==='keyDown'&&p.key==='Escape')await page.evaluate(()=>document.querySelector('.optionsPicker').replaceChildren())
  }}
  assert.deepEqual(await runLocal(handle+'return [...written]',{info:{},c:cBankPick}),[[0,'blues']])
  assert.equal(await page.locator('.blank').textContent(),'blues')
  await page.setContent(
    '<et-options><li>late</li></et-options>'+
    '<et-blank><span class="blank" style="display:block;height:35px;width:80px"></span><span class="key">late</span></et-blank>'
  )
  await page.evaluate(()=>{
    const slot=document.querySelector('.blank')
    slot.onclick=()=>{if(!slot.querySelector('input'))slot.innerHTML='<input>'}
  })
  assert.deepEqual(await runLocal(handle+'return [...written]',{info:{},c:cClick}),[[0,'late']])
  assert.equal(await page.locator('input').inputValue(),'late')
  await page.setContent(
    '<et-blank><span class="blank" style="display:block;height:35px;width:80px"></span></et-blank>'+
    '<et-blank><span class="blank" style="display:block;height:35px;width:80px"><input></span></et-blank>'+
    '<et-blank><span class="blank" style="display:block;height:35px;width:80px"><input></span><span class="key">ok</span></et-blank>'
  )
  await page.evaluate(()=>{
    window.keylessClicked=false
    document.querySelector('.blank').onclick=()=>{window.keylessClicked=true}
  })
  assert.deepEqual(await runLocal(handle+'return [...written]',{info:{},c:cClick}),[[2,'ok']])
  assert.equal(await page.evaluate(()=>window.keylessClicked),false)
  assert.deepEqual(await page.locator('input').evaluateAll(els=>els.map(e=>e.value)),['','ok'])
  await page.setContent(
    '<et-blank><span class="blank" style="display:block;height:35px;width:80px"></span><span class="key">late</span></et-blank>'
  )
  await page.evaluate(()=>{
    const slot=document.querySelector('.blank')
    slot.onclick=()=>{if(!slot.querySelector('input'))slot.innerHTML='<input>'}
  })
  const cEsc={cmd:async(method,p)=>{
    if(p.type==='mouseReleased')await page.mouse.click(p.x,p.y)
    if(p.type==='keyDown'&&p.key==='Escape')await page.evaluate(()=>document.querySelector('.blank').replaceChildren())
  }}
  assert.deepEqual(await runLocal(handle+'return [...written]',{info:{},c:cEsc}),[[0,'late']])
  assert.equal(await page.locator('input').inputValue(),'late')
  await page.setContent(
    '<et-blank><span class="blank" style="display:block;height:35px;width:80px"></span><span class="key">first</span></et-blank>'+
    '<et-blank><span class="blank" style="display:block;height:35px;width:80px"></span><span class="key">second</span></et-blank>'
  )
  await page.evaluate(()=>{
    for(const slot of document.querySelectorAll('.blank')){
      slot.onclick=()=>{
        if(slot.querySelector('input'))return
        const inp=document.createElement('input')
        inp.value=slot.textContent
        inp.onblur=()=>{slot.textContent=inp.value}
        slot.replaceChildren(inp)
        inp.focus()
      }
    }
  })
  assert.deepEqual(await runLocal(handle+'return [...written]',{info:{},c:cClick}),[[0,'first'],[1,'second']])
  assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('.blank')].map(b=>b.querySelector('input')?.value??b.textContent)),['first','second'])
}

async function catalogMarkers(page) {
  const {iconExpression,checked,classifyIcon}=require('../src/confirmation')
  const loader=require('../src/catalog-load')
  const url='https://example.invalid/catalog?cid=1',sco='ITEM-ab'
  await page.route('**/*',r=>r.request().url()===url ? r.fulfill({contentType:'text/html',
    body:'<h4 class="panel-title"><a href="#collapse1">Unit 1</a></h4><div id="collapse1" class="show" style="display:none"><li onclick="ITEM-ab"></li></div>'}) : r.abort())
  await page.goto(url)
  for(const [markup,state] of [
    ['<i class="sound"></i><i class="fa-check"></i>','done'],
    ['<img src="/checked.png"><i class="sound"></i>','done'],
    ['<img src="/check-circle.svg"><i class="fa-circle-o"></i>','unknown'],
    ['<span class="icon-checked"></span><span class="icon-unchecked"></span>','unknown'],
    ['<span class="icon-not-checked"></span>','open'],
    ['<i class="fa-check"></i><i class="sound"></i>','done'],
    ['<i class="fa-circle"></i><span hidden><i class="fa-check"></i></span>','open'],
    ['<span class="fa-check"></span><i class="fa-circle"></i>','unknown'],
    ['<i class="fa-check"></i><i class="fa-lock"></i>','blocked']
  ]){
    await page.evaluate(html=>document.querySelector('li').innerHTML=html,markup)
    const icon=await page.evaluate(iconExpression(url,sco))
    const scan=await loader.load({url,c:{js:expr=>page.evaluate(expr)},sleep:async()=>{}})
    assert.equal(scan.rows[0].icon,icon)
    assert.equal(classifyIcon(icon),state)
    assert.equal(checked(icon),state==='done')
  }
  console.log('Edge nested frames, mixed questions, repeated and isolated options, catalog markers OK')
}
