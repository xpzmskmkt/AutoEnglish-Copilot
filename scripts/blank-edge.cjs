const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const { inspect, fill } = require('../src/blank-input')
async function run() {
  const browser = await chromium.launch({channel:'msedge',headless:true})
  try {
    const page = await browser.newPage({offline:true})
    await page.setContent('<iframe></iframe>')
    const frame = 'const d=document.querySelector("iframe").contentDocument;'
    await page.evaluate(()=>{
      const doc = document.querySelector('iframe').contentDocument
      doc.body.innerHTML = '<et-blank><span class="blank"><input></span><span class="key">sample</span></et-blank><et-blank><div contenteditable="true"></div></et-blank><et-blank><input readonly value="fixed"></et-blank><span class="blank" contenteditable="false"></span><et-blank><input value="existing"></et-blank>'
      window.events=0
      doc.addEventListener('input',()=>window.events++)
      const first = doc.querySelector('input')
      first.addEventListener('input',()=>{first.outerHTML='<input>'},{once:true})
    })
    const js = expr=>page.evaluate(expr)
    const sleep = ms=>new Promise(resolve=>setTimeout(resolve,ms))
    const type = (index,text)=>fill({frame,js,sleep,index,text})
    assert.deepEqual((await js(inspect(frame))).map(s=>s.editable),[true,true,false,false,true])
    assert.equal(await type(0,'one'),'verified')
    assert.equal(await type(1,'two'),'verified')
    assert.equal(await type(2,'no'),'kept')
    assert.equal(await type(3,'no'),'unavailable')
    assert.equal(await type(4,'no'),'kept')
    assert.deepEqual((await js(inspect(frame))).map(s=>s.cur),['one','two','fixed','','existing'])
    assert.equal(await page.evaluate(()=>window.events),3)
    await page.evaluate(()=>{
      const doc = document.querySelector('iframe').contentDocument
      doc.body.innerHTML='<et-blank><input></et-blank><et-blank><input></et-blank>'
      doc.querySelector('input').onfocus=e=>{e.target.value='saved'}
    })
    assert.equal(await type(0,'other'),'kept')
    assert.equal(await type(1,'wo\u200br\ufeffd'),'verified')
    assert.deepEqual((await js(inspect(frame))).map(s=>s.cur),['saved','word'])
    // Execute the application's entry and validation branches, stopping before submission.
    const source = require('node:fs').readFileSync(require.resolve('../src/item'), 'utf8')
    const block = source.slice(source.indexOf('  const frameOffset ='),source.indexOf("  out('SUBMITTING');"))
    const exercise = async (bank, clear) => {
      await page.evaluate(bank=>{
        const d = document.querySelector('iframe').contentDocument
        d.body.innerHTML = '<et-blank><span class="blank"><input></span><span class="key">alpha</span></et-blank>' +
          '<et-blank><div contenteditable="true"></div><span class="key">beta</span></et-blank>' +
          (bank?'<et-options><li>alpha</li></et-options>':'') + '<button>Submit</button>'
      },bank)
      const context = {
        opts:{},FRAME:frame, info:{bl:1,eb:2}, js, cfg:{}, dry:false, natural:true, areaMode:'none',
        expectedAreas:[], mixed:require('../src/mixed-forms'),
        readAreas:()=>js('(()=>{'+frame+'return [...d.querySelectorAll("textarea.blank")].map(t=>t.value)})()'),
        randDwell:()=>2, out(){}, shot:async()=>{}, backToCat:async()=>{},
        require:key=>{assert.equal(key,'./blank-input');return require('../src/blank-input')},
        sleep:async ms=>{
          if (clear && ms===2000) await page.evaluate(()=>{document.querySelector('iframe').contentDocument.querySelector('input').value=''})
          await sleep(5)
        }
      }
      return require('node:vm').runInNewContext('(async()=>{'+block+'return {status:"ready"}})()',context)
    }
    assert.equal((await exercise(true,false)).status,'ready')
    assert.deepEqual((await js(inspect(frame))).map(s=>s.cur),['alpha','beta'])
    assert.equal((await exercise(false,false)).status,'ready')
    assert.equal((await exercise(true,true)).status,'incomplete')
    assert.ok(block.includes('const cplan') && block.includes('const written'))
    async function controls(markup,ch,resolveAI,ratio) {
      await page.evaluate(html=>{
        const d=document.querySelector('iframe').contentDocument
        d.body.innerHTML=html+'<button>Submit</button>'
      },markup)
      return require('node:vm').runInNewContext('(async()=>{'+block+'return {status:"ready"}})()',{
        opts:{resolveAI,ratio},FRAME:frame,info:{ch},js,cfg:{},natural:false,areaMode:'none',expectedAreas:[],
        mixed:require('../src/mixed-forms'),readAreas:async()=>[],out(){},shot:async()=>{},
        backToCat:async()=>{},sleep:async()=>{},require:key=>require('../src/'+key.slice(2))
      })
    }
    const choice=`<et-choice>What is two plus two?<li onclick="this.classList.add('chosen')">three</li><li onclick="this.classList.add('chosen')">four</li></et-choice>`
    assert.equal((await controls(choice,1,async(q,options)=>options[1])).status,'ready')
    assert.equal((await controls(choice,1,async()=>null)).status,'manual')
    assert.equal((await controls(choice,1,async()=>{
      await js('(()=>{'+frame+'d.querySelector("li").textContent="changed"})()')
      return 'four'
    })).status,'manual')
    const blank='<p>I ___ happy.<et-blank><span class="blank"><input></span></et-blank></p>'
    assert.equal((await controls(blank,0,async()=> 'am')).status,'ready')
    const {createRatio}=require('../src/accuracy')
    const one=`<et-choice><li class="key" onclick="this.classList.add('chosen')">A</li><li onclick="this.classList.add('chosen')">B</li></et-choice>`
    const tof=`<et-tof><div class="controls"><span class="key" onclick="this.classList.add('chosen')">T</span><span onclick="this.classList.add('chosen')">F</span></div></et-tof>`
    for(const target of [100,85,50,0]){
      const result=await controls(one.repeat(10)+tof.repeat(10),10,null,target===100?null:createRatio(target))
      assert.equal(result.status,'ready')
      assert.equal(await js('(()=>{'+frame+'return d.querySelectorAll(".chosen").length})()'),20)
      assert.equal(await js('(()=>{'+frame+'return d.querySelectorAll(".chosen.key").length})()'),target/5)
    }
    const replaced=tof.replace('<et-tof>','<et-tof>Original ').replaceAll("this.classList.add('chosen')","this.classList.add('chosen');this.closest('et-tof').firstChild.nodeValue='Replaced'")
    assert.equal((await controls(replaced,0,null,createRatio(50))).status,'incomplete')
    const select='<et-select><select><option value="">A</option><option class="key" value="">B</option></select></et-select>'
    assert.equal((await controls(select,0)).status,'ready')
    assert.equal(await js('(()=>{'+frame+'return d.querySelector("select").selectedIndex})()'),1)
    for (const cls of ['incorrect','pull-right','keyboard']) {
      const html='<et-choice><li class="'+cls+'">A</li><li>B</li></et-choice><p class="key">A</p>'
      assert.equal((await controls(html,1)).status,'manual')
    }
    await page.evaluate(()=>{
      const doc=document.querySelector('iframe').contentDocument
      doc.body.innerHTML='<et-blank><input readonly><input></et-blank><et-blank hidden><input></et-blank>'+
        '<et-blank><span class="blank"><button>请选择</button></span></et-blank>'+
        '<et-blank><input style="visibility:hidden"></et-blank>'+
        '<div class="optionsPicker" style="position:fixed"><li><span>blue</span> sky</li></div>'
    })
    assert.equal(await type(0,'visible'),'verified')
    assert.equal(await type(1,'blank'),'unavailable')
    assert.equal(await type(2,'hidden'),'unavailable')
    assert.deepEqual((await js(inspect(frame))).map(s=>s.cur),['visible','',''])
    const picker=require('../src/blank-input').picker
    const lookup='(()=>{'+frame+picker+'return !!optionFor("blue sky")})()'
    assert.equal(await js(lookup),true)
    await page.evaluate(()=>document.querySelector('iframe').contentDocument.querySelector('li').insertAdjacentHTML('afterend','<li>blue sky</li>'))
    assert.equal(await js(lookup),false)
    await page.evaluate(()=>{
      const doc=document.querySelector('iframe').contentDocument
      doc.body.innerHTML='<div role="listbox"><div role="option"><span class="option-index">A.</span><b>blue</b> sky</div></div>'
    })
    assert.equal(await js(lookup),true)
    console.log('Offline Edge iframe, re-render, editor, readonly and preservation OK')
  } finally { await browser.close() }
}
run().catch(e=>{ console.error(e); process.exitCode=1 })
