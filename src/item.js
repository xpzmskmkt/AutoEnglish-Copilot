// 单项处理：走平台官方入口打开题目 → 自动作答 → 提交并确认 → 等待提交回执并核对平台目录
const fs = require('./vault').io;
const path = require('path');
const cdp = require('./cdp');
const abort = require('./abort');
const answerBank = require('./bank');
const { cfg, catalogUrl, dataFile, SHOTS } = require('./config');
const { log } = require('./logger');

const sleep = abort.sleep;
const confirmation = require('./confirmation');

async function runItem(opts) {
  const sco = opts.sco;
  const dwell = Number(opts.dwell || cfg.dwellSeconds);
  const settle = Number(opts.settle == null ? cfg.settleSeconds : opts.settle);
  if (opts.dry) return {status:'dry'};
  const resub = !!opts.resubmit;
  // v1.8 自然停留模式（防查作答时间，用户自选）：播放倍速独立设置，提交前随机停留
  const natural = opts.natural != null ? !!opts.natural : !!cfg.naturalMode;
  const rate = require('./playback').normalize(opts.rate ?? cfg.playbackRate);
  const randDwell = () => {
    const lo = Math.max(1, Math.round(cfg.naturalMinSec || 15));
    const hi = Math.max(lo, Math.round(cfg.naturalMaxSec || lo));
    return Math.round(lo + Math.random() * (hi - lo));
  };
  // 作答模式：objective 只做客观题；both 连问答题一起做
  const mode = (opts.mode || cfg.answerMode) === 'objective' ? 'objective' : 'both';
  const CAT = catalogUrl();
  const BASE = cdp.base();
  // 题名形如 "U2 A. Communicate" —— 用于答案库按单元/小节定位
  const nameStr = String(opts.name || '');
  const nm = nameStr.match(/^U(\d+)\s*(.*)$/);
  const unit = nm ? Number(nm[1]) : null;
  const section = nm ? nm[2].trim() : '';

  const list = () => cdp.list();
  const out = s => log(s);

  // v1.9 失败现场截图：存到 logs/screenshots/<时间>-U<单元>-<标签>.png，失败不影响主流程
  const shot = async label => {
    try {
      fs.mkdirSync(SHOTS(), { recursive: true });
      const tabs = await list();
      const t = tabs.find(x => /sco=ITEM-/.test(x.url)) || tabs.find(x => /course_info\.aspx/i.test(x.url));
      if (!t) return;
      const ts = new Date().toISOString().replace(/[-:T]/g, '').replace(/\..*$/, '');
      const file = path.join(SHOTS(), ts + '-U' + (unit == null ? 'x' : unit) + '-' + label + '.png');
      const ok = await cdp.screenshotPage(t.webSocketDebuggerUrl, file);
      if (ok) out('SCREENSHOT ' + label + ' → ' + path.basename(file));
    } catch (e) { }
  };

  // 1) 目录页点击该行（走官方启动路径，才会正确上报）
  const loader = require('./catalog-load');
  const catTab = await require('./catalog').ensureCatalogTab();
  const catalogSession = await cdp.connect(catTab.webSocketDebuggerUrl);
  let launch;
  try {
    launch = await loader.load({ c: catalogSession, url: CAT, sco, sleep, log: out });
  } finally { catalogSession.close(); }
  if (!launch.launched) {
    out('LAUNCH_FAIL ' + launch.reason);
    await shot('launch_fail');
    return { status: 'launch_fail', reason: launch.reason };
  }
  if (launch.uncertain) out('入口点击无回执，核对目标页，不重复点击');
  const tab = await loader.destination({ list, id: catTab.id, url: CAT, sco, sleep });
  if (!tab) {
    out('SCO_LOAD_FAIL 未检测到匹配的题目页面');
    await shot('load_fail');
    return { status: 'load_fail' };
  }
  await sleep(3500);
  const c = await cdp.connect(tab.webSocketDebuggerUrl);
  let FRAME = `const f=document.querySelector('iframe[name=contentFrame]');const d=f?f.contentDocument:document;`;
  const js = c.js;

  const netLog = [];
  if (opts.net) {
    await c.cmd('Network.enable', {}, 3000);
    c.ws.addEventListener('message', ev => {
      const d = JSON.parse(ev.data);
      if (d.method === 'Network.requestWillBeSent') {
        const u = d.params.request.url;
        if (/\.(png|jpg|jpeg|gif|css|js|woff2?|svg|ico|mp3|mp4|html)(\?|$)/i.test(u)) return;
        if (/google-analytics|googletagmanager/i.test(u)) return;
        netLog.push('REQ ' + d.params.request.method + ' ' + u.slice(0, 130));
      }
    });
  }

  // 轮询读取页面信息：内容帧渲染慢时多等几轮，避免误判「无题目」
  // v1.7：补充 et-blank 计数、页面内自定义标签清单、嵌套 iframe 探测
  const INFO_EXPR = `(()=>{${FRAME}
    if (!d || !d.body) return JSON.stringify({err:'no-body'});
    const read=doc=>{
      const t=doc.body.innerText.replace(/\\s+/g,' ');
      const am=t.match(/正确率[：:]\\s*([0-9.]+)%/);
      return {title:(doc.querySelector('h2,h1')||{}).textContent||'',acc:am?parseFloat(am[1]):null,
        hasSubmit:[...doc.querySelectorAll('button')].some(x=>x.textContent.trim()==='Submit'&&x.offsetParent!==null),
        hasReset:[...doc.querySelectorAll('button')].some(x=>x.textContent.trim()==='Reset'&&x.offsetParent!==null),
        media:doc.querySelectorAll('audio,video').length,
        material:!!doc.querySelector('et-wordbank,et-aside')&&!!t.trim(),
        areas:${require('./mixed-forms').visibleFields}(doc).length,ch:doc.querySelectorAll('et-choice').length,
        tof:doc.querySelectorAll('et-tof').length,bl:doc.querySelectorAll('span.blank:not(:has(textarea.blank))').length,
        eb:doc.querySelectorAll('et-blank:not(:has(textarea.blank))').length,mt:doc.querySelectorAll('et-matching').length,
        sl:doc.querySelectorAll('et-select').length,tk:doc.querySelectorAll('et-talk').length,
        etTags:[...new Set([...doc.querySelectorAll('*')].map(e=>e.tagName).filter(t=>/^et-/i.test(t)))].join(',')};
    };
    let r=read(d);
    // 主帧没有识别出任何题型时，探测嵌套 iframe（个别课件把题目再包一层）
    if(!r.tk&&!r.areas&&!r.ch&&!r.tof&&!r.bl&&!r.eb&&!r.mt&&!r.sl){
      r.nf=d.querySelectorAll('iframe').length;
      for(const [nestedIndex,nf] of [...d.querySelectorAll('iframe')].entries()){
        try{const nd=nf.contentDocument;if(nd&&nd.body){const s=read(nd);
          if(s.areas||s.ch||s.tof||s.bl||s.eb||s.mt||s.sl||s.tk){
            r=Object.assign(s,{nested:true,nestedIndex});break
          }
          if(!r.media&&!r.hasSubmit&&(s.media||s.material))r=Object.assign(s,{nested:true,nestedIndex})}}catch(e){}
      }
    }
    return JSON.stringify(r)})()`;
  let info = {};
  // 最多约 35 秒；题面元素一旦识别到就提前结束。
  // 若一直只有标题、无任何题型元素，再补 3 次慢轮询确认稳定后才下「无题目」结论。
  let stableZero = 0, previousLayout='' ;
  for (let i = 0; i < 14; i++) {
    if (i) await sleep(2500);
    try { info = JSON.parse(await js(INFO_EXPR, 15000) || '{}'); } catch (e) { if (e.aborted) throw e; out("INFO_READ_ERROR 页面读取失败，正在重试"); info = {}; }
    if (!info || !Object.hasOwn(info, 'acc')) info = {err:'no-body'};
    const empty = !info.areas && !info.ch && !info.tof && !info.bl && !info.eb && !info.mt && !info.sl && info.acc === null && !info.hasSubmit && !info.hasReset;
    const loaded = info.err !== 'no-body' && !empty;
    if (loaded) break;
    if (info.err !== 'no-body' && info.title) {
      const layout=JSON.stringify([info.title,info.etTags,info.media,info.nestedIndex,info.material])
      stableZero=previousLayout===layout?stableZero+1:1
      previousLayout=layout
      out('INFO_WAIT 第' + (i + 1) + '次只读到标题，未见题型元素' + (info.etTags ? '（et标签:' + info.etTags + '）' : ''));
      if (stableZero >= 4) { out('INFO_STABLE_ZERO 连续 4 次无题型元素，按无题目页处理'); break; }
    } else {
      stableZero=0;previousLayout=''
      out('INFO_WAIT 第' + (i + 1) + '次读取内容为空，继续等待…');
    }
  }
  if (info.nested && Number.isInteger(info.nestedIndex) && info.nestedIndex >= 0) {
    FRAME = `const outer=document.querySelector('iframe[name=contentFrame]');const host=outer?outer.contentDocument:document;const f=host.querySelectorAll('iframe')[${info.nestedIndex}];const d=f.contentDocument;`;
  }
  out('INFO ' + JSON.stringify(info));

  const navigate = async () => {
    const r = await c.cmd('Page.navigate', { url: CAT }, 8000);
    return !!(r && r.result && !r.result.errorText);
  };
  const backToCat = async () => {
    try { await navigate(); await sleep(2000); } finally { c.close(); }
  };
  const verifySuccess = async (status, locked = true, score = null) => {
    try {
      const result = await confirmation.verify({
        navigate, sleep, status, locked, score,
        read: () => js(confirmation.iconExpression(CAT, sco), 3000)
      });
      out('PLATFORM_RESULT ' + result.status);
      return result;
    } finally { c.close(); }
  };

  const playPage=async()=>{
    const reason=await require('./playback').monitor({js,frame:FRAME,rate,sleep,out,expected:info.media})
    if(!reason)return null
    await backToCat()
    return {status:'incomplete',reason}
  }
  if (info.err) { out('SKIP:no-body'); await shot('no_body'); await backToCat(); return { status: 'no_body' }; }

  const mixed = require('./mixed-forms');
  const scored = !!(info.ch || info.tof || info.bl || info.eb || info.mt || info.sl);
  const areaMode = mixed.policy(mode, info.areas);
  const answered = info.acc !== null && info.acc > 0;
  const suspiciousSubmit = !scored && !info.areas && (info.hasSubmit || info.hasReset);
  const resourceOnly=(info.material||info.media)&&!info.nf&&
    (info.etTags||'').split(',').filter(Boolean).every(t=>/^ET-(BREADCRUMB|TASK-TITLE|ITEM|BUTTON|WORDBANK|WORD|MY-WORDS|WORD-PRACTICE|WORD-EXPLANATION|ASIDE|AUDIO|VIDEO|DIRECTION|SCRIPT|ANCHOR)$/i.test(t))
  const suspiciousEt = !resourceOnly && !scored && !info.areas && !!(info.etTags || '').trim() && info.acc === null;
  const incompleteArea = async () => {
    out('AREA_INCOMPLETE 问答框内容或数量发生变化，未提交');
    await backToCat();
    return { status: 'incomplete' };
  };
  if (areaMode === 'invalid') return incompleteArea();
  if (areaMode === 'skip') {
    out('SKIP:objective-only 问答框 ' + info.areas + ' 个，整页跳过');
    await backToCat();
    return { status: 'subjective_skip', areas: info.areas };
  }
  if (areaMode === 'fill' && !info.hasSubmit && !resub && (answered || info.hasReset)) {
    return verifySuccess('locked', true, info.acc);
  }

  let expectedAreas = [];
  const readAreas = () => js(`(()=>{${FRAME}return ${mixed.visibleFields}(d).map(t=>t.value)})()`, 5000);
  const fillAreas = async () => {
    const readQuestions = () => js(`(()=>{${FRAME}
      const clean=s=>String(s||'').replace(/\\s+/g,' ').trim();
      const fields=${mixed.visibleFields}(d);
      const controls='textarea,input,select,button,et-choice,et-blank,et-select,et-tof,et-matching,span.blank,[contenteditable]:not([contenteditable="false"])';
      const ignore='.key,.answer,[hidden],[aria-hidden=true],script,style,nav,header,footer';
      function hidden(n){
        if(n.closest(ignore)||d.defaultView.getComputedStyle(n).visibility!=='visible')return true;
        for(let el=n;el;el=el.parentElement){
          const style=d.defaultView.getComputedStyle(el);
          if(style.display==='none')return true;
          if(el.matches('details:not([open])')&&!el.querySelector(':scope > summary')?.contains(n))return true;
        }
        return false;
      }
      const usable=text=>text.length<=1200 && (/\\p{L}/u.test(text)||/\\d\\s*[-+*/=]/.test(text)) &&
        !/^(?:第?[（(]?[一二三四五六七八九十百\\d]+[)）]?(?:小?题|分)?|q(?:uestion)?|answer|简答题|问答题|(?:请)?(?:输入)?(?:回答|答案|问题|题目|作答|解答|答|解|问))[\\s()（）一二三四五六七八九十百\\d.:：。、]*$/i.test(text);
      function rawText(node,inside){
        if(!node||hidden(node)||node.matches(controls))return '';
        const parts=[];
        function visit(n){
          if(n.nodeType===3){parts.push(n.nodeValue);return}
          if(n.nodeName==='BR'){parts.push(' ');return}
          if(n.nodeType!==1||n===inside||n.matches(controls)||hidden(n))return;
          for(const sub of n.childNodes)visit(sub);
        }
        visit(node);
        return clean(parts.join(''));
      }
      function textOf(node,inside){
        const value=rawText(node,inside);
        return usable(value)?value:'';
      }
      const visible=n=>n&&!hidden(n)&&!n.matches('br,hr');
      const prevOf=n=>{
        let prev=n.previousElementSibling;
        while(prev&&!visible(prev))prev=prev.previousElementSibling;
        return prev;
      };
      const standalone=n=>n&&!n.matches(controls)&&![...n.querySelectorAll(controls)].some(c=>!hidden(c));
      // Pair a complete list with a contiguous group of answer fields only.
      const qs=[];
      let common=fields[0]?.parentElement;
      while(common&&!fields.every(t=>common.contains(t)))common=common.parentElement;
      const group=fields.map(t=>{
        let node=t;
        while(node.parentElement&&node.parentElement!==common)node=node.parentElement;
        return node;
      });
      function prior(node){
        let p=prevOf(node);
        while(p&&p.matches('label,span')&&standalone(p)&&!textOf(p))p=prevOf(p);
        return p;
      }
      const foreign=el=>[...el.querySelectorAll(controls)].some(n=>!n.matches('button')&&!fields.some(t=>n.contains(t))&&!hidden(n));
      const grouped=fields.length>1&&new Set(group).size===fields.length&&
        group.every((el,i)=>!textOf(el)&&(!i||prior(el)===group[i-1]));
      if(grouped&&!foreign(common)){
        let prev=prior(group[0]);
        for(let ancestor=common;!prev&&ancestor&&ancestor!==d.body;ancestor=ancestor.parentElement){
          if(foreign(ancestor))break;
          prev=prior(ancestor);
        }
        if(prev?.matches('ol,ul,div,section')&&standalone(prev)){
          const items=[...prev.children].filter(visible);
          if(items.length===fields.length&&items.every(n=>n.matches('li,p,div')))qs.push(...items.map(n=>textOf(n)));
        }
        if(!qs.length)while(qs.length<=fields.length&&prev&&prev.matches('p,li')&&standalone(prev)){
          const value=textOf(prev)
          if(!value)break;
          qs.unshift(value);prev=prevOf(prev);
        }
        const promptLike=q=>/[?？]$/.test(q)||/^(?:\\d+[.)、]|explain|describe|write|give|list|name|state|summarize|discuss|compare|请|简述|说明|解释|列举)/i.test(q);
        if(qs.length!==fields.length||!qs.every(promptLike))qs.length=0;
      }
      function adjacent(child,t){
        const words=[];
        for(let n=child.previousSibling;n;n=n.previousSibling){
          if(n.nodeType===3){words.unshift(n.nodeValue);continue}
          if(n.nodeType!==1||hidden(n)||n.matches('br,hr'))continue;
          if(!standalone(n)||n.matches('label')&&n.control&&n.control!==t)break;
          if(n.matches('p,li,td,th,div,h3,h4,h5,legend,dt,et-stem,et-question')){
            if(usable(clean(words.join(''))))break;
            const line=textOf(n);
            if(line)return line;
            continue;
          }
          if(!n.matches('span,label,strong,b,i,em,u,small,sup,sub,a,code'))break;
          words.unshift(rawText(n));
        }
        const line=clean(words.join(''));
        return usable(line)?line:'';
      }
      return fields.map((t,i)=>{
        let el=t,key='';
        for(let k=0;k<6&&el;k++,el=el.parentElement){
          if(fields.filter(f=>el.contains(f)).length>1||[...el.querySelectorAll(controls)].some(n=>!n.contains(t)&&!hidden(n)))break;
          const kk=el.querySelector('.key');
          if(kk){key=clean(kk.textContent);break}
        }
        let before=Array.from(t.labels||[],n=>textOf(n,t)).find(Boolean)||'';
        // Prefer a unique explicit label. Never collect neighbouring answers or hidden keys.
        if(!before && t.hasAttribute('aria-labelledby')){
          const ids=t.getAttribute('aria-labelledby').trim().split(/\\s+/)
          const labels=ids.map(id=>d.getElementById(id))
          if(labels.length<=4&&labels.every(n=>n&&standalone(n)&&!hidden(n)&&
             !fields.some(other=>other!==t&&(other.getAttribute('aria-labelledby')||'').split(/\\s+/).includes(n.id)))){
            const line=clean(labels.map(n=>rawText(n)).join(' '))
            if(usable(line))before=line
          }
        }
        let child=t;
        for(let depth=0;!before&&depth<5&&child&&child!==d.body;depth++,child=child.parentElement){
          const parent=child.parentElement;
          if(!parent||grouped&&child===group[i])break;
          before=adjacent(child,t);
          if(fields.filter(f=>parent.contains(f)).length>1||foreign(parent))break;
        }
        if(!before&&!qs.length){
          const hint=[t.getAttribute('aria-label'),t.getAttribute('placeholder')].map(clean)
            .find(v=>usable(v)&&(/[?？]$/.test(v)||/^(explain|describe|discuss|summarize|compare|简述|解释|描述)/i.test(v)))
          if(hint)before=hint
        }
        // Only attach visible question text explicitly linked to this field.
        const refs=(t.getAttribute('aria-describedby')||'').trim().split(/\\s+/).filter(Boolean)
        const parts=refs.length<=3?refs.map(id=>d.getElementById(id)):[]
        const context=parts.filter(n=>n&&n.matches('et-stem,.question-context,[data-question-context],.question-stem')&&
          !hidden(n)&&standalone(n)&&!n.closest('.key,.answer,et-script,nav')&&
          !n.querySelector('.key,.answer,[contenteditable],input,textarea,select')).map(n=>textOf(n)).filter(Boolean).join(' ')
        return {i:i+1,key,before,context,q:qs.length===fields.length?qs[i]:'',cur:t.value};
      });
    })()`, 8000);
    const rows=await readQuestions();
    const answers=new Map(), backupAnswers=new Map(), materialMissing=new Set();
    const promptFor = row => row.before || row.q;

    let plan = mixed.prepare(rows, info.areas, r => {
      if (expectedAreas.length) {
        const ans=expectedAreas[r.i-1];
        answers.set(r.i,ans);
        return {ans};
      }
      const prompt=promptFor(r);
      const hit = answerBank.lookup({ prompt, unit, section, idx: r.i });
      if (hit?.match === 'conflict') {
        out('答案库冲突：问答框 ' + r.i + ' 有多个不同答案');
        return {ans:null};
      }
      const weak = opts.resolveAI && /(?:position|fuzzy)$/.test(hit?.match || '');
      if(weak && hit.answer)backupAnswers.set(r.i,hit.answer);
      const reference=opts.resolveAI && r.key ? answerBank.deriveAnswer(r.key) : '';
      const conflict=reference && hit?.answer && mixed.clean(reference)!==mixed.clean(hit.answer);
      const askFirst=opts.resolveAI && (weak || !mixed.clean(hit?.answer) || conflict);
      const ans = askFirst ? null : hit?.answer || answerBank.deriveAnswer(r.key);
      if(askFirst) backupAnswers.set(r.i,conflict&&!weak?hit.answer:reference||hit?.answer);
      answers.set(r.i,ans);
      return {ans};
    });
    if(plan.status==='missing'&&!opts.resolveAI)out('问答题未调用 AI：本轮未授权自动回答');
    if (plan.status === 'missing' && opts.resolveAI) {
      for (const row of plan.missing) {
        const prompt=promptFor(row);
        out('问答框 '+row.i+'/'+info.areas+' · '+(prompt?'题干 '+prompt.length+' 字符':'未提取到有效题干'))
        const related=row.context&&prompt&&!prompt.includes(row.context)&&row.context.length+prompt.length<1100
        const depends=/according to|based on|the (?:speaker|author|clip|video|dialogue|recording|passage|conversation)|听力|视频|根据.{0,6}材料/i.test(prompt)
        if(depends&&!related){
          materialMissing.add(row.i)
          out('问答框 '+row.i+' 可能依赖原文或音视频，未找到关联文字材料')
        }
        const question=related?'Context: '+row.context+' Question: '+prompt:prompt
        const answer=await opts.resolveAI(question,[],true) || backupAnswers.get(row.i);
        if(answer) answers.set(row.i,answer);
      }
      if(JSON.stringify(rows)!==JSON.stringify(await readQuestions())) return incompleteArea();
      plan=mixed.prepare(rows,info.areas,r=>({ans:answers.get(r.i)}));
    }
    if (plan.status === 'changed') return incompleteArea();
    if (plan.status === 'missing') {
      const file = dataFile('pending.json');
      let pend;
      try {
        pend = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')) : [];
        if (!Array.isArray(pend)) throw new Error('invalid pending list');
      } catch {
        out('待补清单无法读取，保留原文件，未提交');
        return incompleteArea();
      }
      for (const m of plan.missing) {
        const prior=pend.find(x=>x&&x.sco===sco&&x.idx===m.i)
        if(prior){
          if(!mixed.clean(prior.prompt)&&mixed.clean(promptFor(m)))prior.prompt=promptFor(m)
          continue
        }
        pend.push({ sco, name: nameStr, unit, section, idx:m.i, prompt:m.before || m.q, modelKey:m.key,
          at:new Date().toISOString().slice(0,19).replace('T',' ') });
      }
      fs.writeFileSync(file, JSON.stringify(pend,null,1));
      out('NEED_ANSWER 缺 ' + plan.missing.length + ' 个答案，已记入待补清单，未提交');
      await backToCat();
      return {status:'need_answer', reason:plan.missing.some(m=>materialMissing.has(m.i))?'material':undefined, missing:plan.missing.length};
    }
    if (!expectedAreas.length) expectedAreas = plan.expected;
    if (!mixed.matches(expectedAreas, plan.expected)) return incompleteArea();
    for (const entry of plan.writes) {
      const ok = await js(`(()=>{${FRAME}
        const fields=${mixed.visibleFields}(d);
        const t=fields[${entry.i-1}];
        if(fields.length!==${info.areas} || !t || t.readOnly || t.matches(':disabled'))return false;
        if(t.value.trim())return true;
        t.focus();
        if(!t.isConnected || d.activeElement!==t || t.value.trim())return false;
        const w=d.defaultView;
        Object.getOwnPropertyDescriptor(w.HTMLTextAreaElement.prototype,'value').set.call(t,${JSON.stringify(entry.text)});
        t.dispatchEvent(new w.Event('input',{bubbles:true}));
        t.dispatchEvent(new w.Event('change',{bubbles:true}));
        t.blur();
        return true;
      })()`,5000);
      if (!ok) return incompleteArea();
      await sleep(200);
    }
    return null;
  };

  if (areaMode === 'fill') {
    out('QUIZ_AREA n=' + info.areas + (scored ? '（混合题）' : '（问答题）'));
    const stop = await fillAreas();
    if (stop) return stop;
  }

  if (!scored && areaMode === 'none') {
    if (/et-talk/i.test(info.etTags || '')) {
      // 口语跟读组件（录音题）：程序无法代做，归类为需人工，不再重试
      out('SPEAKING 页面包含口语录音组件（et-talk），无法自动作答，需人工朗读');
      await sleep(1200);
      await backToCat();
      return { status: 'writing' };
    }
    if(resourceOnly&&!suspiciousSubmit)out('RESOURCE 学习资料页，完成状态以平台目录为准')
    if (suspiciousSubmit || suspiciousEt) {
      // 有 Submit（或页面里有一堆 et-* 自定义元素）却识别不出题型：
      // 结构特殊或尚未渲染完，记入重试队列而不是「无题目」
      out('UNKNOWN_STRUCTURE 探测=' + JSON.stringify({ etTags: info.etTags || '', eb: info.eb || 0, hasSubmit: !!info.hasSubmit, nested: info.nested || false, nf: info.nf || 0 }));
      if (info.nf) out('提示：内容帧里还有 ' + info.nf + ' 个嵌套 iframe，题型可能在其内部，已记录待适配');
      await shot('unknown_structure');
      await sleep(1500);
      await backToCat();
      return { status: 'unknown_structure' };
    }
    // 真正的「无题目」页：纯视频/纯文本。有媒体就播放并等它结束，否则短停留
    const pd = Math.min(dwell, cfg.passiveDwellSeconds || 8);
    const stopped=await playPage()
    if(stopped)return stopped
    if(!info.media){
      out('PASSIVE dwell=' + pd + ' (areas=' + info.areas + ')');
      await sleep(pd * 1000);
    }
    if (natural) {
      const rd = randDwell();
      out('NATURAL_DWELL 无题目页随机停留 ' + rd + 's（区间 ' + cfg.naturalMinSec + '~' + cfg.naturalMaxSec + 's）');
      await sleep(rd * 1000);
    }
    out('DONE passive');
    return verifySuccess('passive');
  }
  if (answered && !info.hasSubmit && !resub) {
    out('SKIP:locked acc=' + info.acc + ' -> 已锁定，' + settle + 's 后继续');
    await sleep(settle * 1000);
    return verifySuccess('locked', true, info.acc);
  }
  if (answered && info.hasSubmit) out('RESUME:saved acc=' + info.acc + ' but Submit still available -> re-fill and submit');

  const stoppedMedia=await playPage()
  if(stoppedMedia)return stoppedMedia

  const frameOffset = `const fr={left:0,top:0};
    for(let el=f;el;el=el.ownerDocument.defaultView.frameElement){
      const bounds=el.getBoundingClientRect();
      fr.left+=bounds.left+el.clientLeft;fr.top+=bounds.top+el.clientTop;
    }`;
  // 点 Key 显示答案，并读取每个空的正确答案
  await js(`(()=>{${FRAME}const kb=[...d.querySelectorAll('button')].find(b=>/^Key$/i.test(b.textContent.trim()));if(kb)kb.click();})()`, 8000);
  await sleep(800);
  const blanks = require('./blank-input');
  const BLANK_FRAME = FRAME + blanks.fields;
  let ratioPlan=null;
  const aiChecks=[];
  const bmeta = await js(blanks.inspect(FRAME), 8000) || [];
  const expectedCount = bmeta.length || ((info.eb || info.bl) ? 1 : 0);
  const written = new Map();
  const typeBlank = async (index, text) => {
    const result = await blanks.fill({ frame: FRAME, js, sleep, index, text });
    if (result === 'verified' || result === 'mismatch') written.set(index, blanks.normalize(text));
    const hints={'unavailable':'无可编辑控件','focus-changed':'焦点改变或控件已刷新','mismatch':'写入后回读不一致','input-rejected':'编辑器拒绝输入','missing':'未找到空位'}
    out('BLANK ' + (index + 1) + ' ' + result + (hints[result]?' · '+hints[result]:''));
    return result;
  };
  // 答案文字浮在空上会挡住点击，读到 key 后禁用它
  await js(`(()=>{${FRAME}let s=d.getElementById('wb-hide-keys');if(!s){s=d.createElement('style');s.id='wb-hide-keys';s.textContent='et-blank .key{pointer-events:none !important;opacity:0.15 !important;}';d.head.appendChild(s)}})()`, 8000);

  // ---- v1.7 配对题（et-matching）：平台把答案写在 key 属性里，格式 "a-b,..."（a/b 为 1 起始的左/右列序号）----
  // 左右两列是 svg 圆点：cx<100 为左列，否则右列；点击左点再点右点即画出一条连线
  let matchedAny = false;
  const mrows = JSON.parse(await js(`(()=>{${FRAME}return JSON.stringify([...d.querySelectorAll('et-matching')].map((m,mi)=>({mi:mi,key:m.getAttribute('key')||''})))})()`, 12000) || '[]');
  if (mrows.length) out('MATCHING n=' + mrows.length + ' keys=' + JSON.stringify(mrows.map(m => m.key)));
  for (const mr of mrows) {
    if (!mr.key) { out('MATCHING ' + mr.mi + ' 无 key 属性，跳过'); continue; }
    const pairs = mr.key.split(',').map(s => s.trim().split('-').map(Number)).filter(p => p.length === 2 && p.every(n => n > 0));
    if (!pairs.length) { out('MATCHING ' + mr.mi + ' key 无法解析：' + mr.key); continue; }
    for (const [a, b] of pairs) {
      const rc = JSON.parse(await js(`(()=>{${FRAME}const m=[...d.querySelectorAll('et-matching')][${mr.mi}];if(!m)return 'null';
        const svg=m.querySelector('svg');if(!svg)return 'null';
        const cs=[...svg.querySelectorAll('g.circles circle')].filter(x=>x.getAttribute('cx')!==null&&x.getAttribute('cy')!==null);
        if(!cs.length)return 'null';
        const A=cs.filter(x=>parseFloat(x.getAttribute('cx'))<100),B=cs.filter(x=>parseFloat(x.getAttribute('cx'))>=100);
        const ca=A[${a - 1}],cb=B[${b - 1}];if(!ca||!cb)return 'null';
        const r=svg.getBoundingClientRect();${frameOffset}
        return JSON.stringify({p1:{x:r.left+fr.left+parseFloat(ca.getAttribute('cx')),y:r.top+fr.top+parseFloat(ca.getAttribute('cy'))},p2:{x:r.left+fr.left+parseFloat(cb.getAttribute('cx')),y:r.top+fr.top+parseFloat(cb.getAttribute('cy'))}})})()`, 8000) || 'null');
      if (!rc) { out('MATCHING ' + mr.mi + ' pair ' + a + '-' + b + ' 找不到圆点'); continue; }
      await c.cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x: rc.p1.x, y: rc.p1.y, button: 'left', clickCount: 1 }, 2000);
      await c.cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x: rc.p1.x, y: rc.p1.y, button: 'left', clickCount: 1 }, 2000);
      await sleep(450);
      await c.cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x: rc.p2.x, y: rc.p2.y, button: 'left', clickCount: 1 }, 2000);
      await c.cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x: rc.p2.x, y: rc.p2.y, button: 'left', clickCount: 1 }, 2000);
      await sleep(550);
      out('MATCHING ' + mr.mi + ' pair ' + a + '-' + b + ' clicked');
    }
    const lines = await js(`(()=>{${FRAME}const m=[...d.querySelectorAll('et-matching')][${mr.mi}];if(!m)return -1;const g=m.querySelector('svg g.answers');if(!g)return -1;return [...g.querySelectorAll('line')].filter(l=>l.getAttribute('x1')).length})()`, 8000);
    out('MATCHING ' + mr.mi + ' 已画连线 ' + lines + ' / ' + pairs.length);
    if (lines >= pairs.length) matchedAny = true;
  }

  // ---- v1.7 下拉选择题（et-select）：原生 <select>，带 key 类的 option 即正确项，直接设值并触发 change ----
  const selRows = JSON.parse(await js(`(()=>{${FRAME}return JSON.stringify([...d.querySelectorAll('et-select select')].map((s,si)=>{const o=[...s.options].find(x=>x.classList.contains('key'));return {si:si,key:o?(o.value||''):'',keyIdx:o?o.index:-1,sel:s.selectedIndex,cur:s.value||''}}))})()`, 12000) || '[]');
  if (selRows.length) out('SELECT n=' + selRows.length);
  for (const sr of selRows) {
    if (sr.keyIdx < 0) { out('SELECT ' + sr.si + ' 无 key option，跳过'); continue; }
    if (sr.sel === sr.keyIdx) { out('SELECT ' + sr.si + ' already'); continue; }
    // v2.1：按 index 选中而不是只按 value（有的选项 value 为空，旧写法设不进去）
    const ok = await js(`(()=>{${FRAME}const s=[...d.querySelectorAll('et-select select')][${sr.si}];if(!s)return 'no';const o=s.options[${sr.keyIdx}];if(!o)return 'nokey';s.selectedIndex=o.index;s.dispatchEvent(new Event('change',{bubbles:true}));s.dispatchEvent(new Event('input',{bubbles:true}));return s.selectedIndex===o.index?'yes':'no'})()`, 8000);
    out('SELECT ' + sr.si + ' -> ' + JSON.stringify(sr.key) + ' ' + ok);
  }

  // ---- 隐藏词库模式：<et-options><li>，顺序为「先点空，再点词」----
  const bank = JSON.parse(await js(`(()=>{${FRAME}${blanks.picker}return JSON.stringify([...d.querySelectorAll('et-options li')].map((l,i)=>({txt:optionLabel(l),i:i})).filter(x=>x.txt))})()`, 12000) || '[]');
  if (bank.length) {
    out('BANK n=' + bank.length);
    const nb = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
    for (let i = 1; i <= bmeta.length; i++) {
      const key = bmeta[i - 1].key;
      let curv = bmeta[i - 1].cur;
      if (curv || !nb(key)) continue;
      if (bmeta[i - 1].editable) continue;
      const hits = bank.filter(b => nb(b.txt) === nb(key));
      const hit=hits.length===1?hits[0]:null;
      if (!hit) { out('BANK ' + i + ' NO_MATCH'); continue; }

        for (let a = 0; a < 4; a++) {
          // 收起可能残留的选项面板
          await c.cmd('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }, 2000);
          await c.cmd('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }, 2000);
          await sleep(120);
          // 点空槽中心打开选项面板
          const rc = JSON.parse(await js(`(()=>{${BLANK_FRAME}const b=slots.map(s=>s.ui)[${i - 1}];if(!b)return 'null';b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect();${frameOffset}return JSON.stringify({x:r.left+fr.left+r.width/2,y:r.top+fr.top+r.height/2})})()`, 8000) || 'null');
          if (!rc) break;
          await c.cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x: rc.x, y: rc.y, button: 'left', clickCount: 1 }, 2500);
          await c.cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x: rc.x, y: rc.y, button: 'left', clickCount: 1 }, 2500);
          await sleep(450);
          // 立即在可见选项面板里点匹配项；面板结构特殊时退回 et-options li 直点
          const pk = await js(`(()=>{${FRAME}${blanks.picker}
            const o=optionFor(${JSON.stringify(nb(key))})
            if(!o)return menus.length?'ambiguous':'absent'
            if(${a}===0){o.click();return 'ok'}
            return 'pointer'
          })()`,8000)
          if(pk==='pointer'||pk==='absent'){
            const orc = pk==='pointer' && await js(`(()=>{${FRAME}${blanks.picker}
              const o=optionFor(${JSON.stringify(nb(key))});if(!o)return null
              const r=o.getBoundingClientRect();${frameOffset}
              return {x:r.left+fr.left+r.width/2,y:r.top+fr.top+r.height/2}
            })()`,8000)
            if (orc) {
              await c.cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x: orc.x, y: orc.y, button: 'left', clickCount: 1 }, 2000);
              await c.cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x: orc.x, y: orc.y, button: 'left', clickCount: 1 }, 2000);
            } else if(pk==='absent'){
              await js(`(()=>{${FRAME}${blanks.picker}
                const matches=[...d.querySelectorAll('et-options li')].filter(li=>optionText(li)===${JSON.stringify(nb(key))})
                if(matches.length===1)matches[0].click()
              })()`,8000)
            }
          }
          await sleep(400);
          curv = await js(`(()=>{${BLANK_FRAME}return slots[${i - 1}]?.value() || ''})()`, 8000);
          if (curv && nb(curv) === nb(key)) break;
        }
      const ok = Boolean(curv && nb(curv) === nb(key));
      if (ok) written.set(i - 1, hit.txt);
      out('BANK ' + i + (ok ? ' OK' : ' MISMATCH · 选词后回读不一致'));
    }
  }

  {
    // 选择题（两种 DOM：<li> 列表 或 行内 span[ng-click]）
    // Only use unambiguous markers within this question.
    const readChoices = async () => JSON.parse(await js(`(()=>{${FRAME}
      const clean=s=>String(s||'').replace(/\\s+/g,' ').trim();
      const norm=s=>clean(s).toLowerCase();
      return JSON.stringify([...d.querySelectorAll('et-choice')].map((el,ci)=>{
        const lis=[...el.querySelectorAll('li')];const sp=[...el.querySelectorAll('.wrapper span[ng-click]')];const use=lis.length?lis:sp;
        const max=parseInt(el.getAttribute('max')||'1',10)||1;
        const marker=s=>/^(key|correct|right)$/i.test(clean(s));
        let keyIdx=use.flatMap((l,i)=>[...l.classList].some(marker)||l.querySelector('.key')||
          marker(l.title)||marker(l.getAttribute('aria-label'))?[i]:[]);
        let via='class';
        if(!keyIdx.length){
          const keys=[...el.querySelectorAll('.key')].map(k=>norm(k.textContent)).filter(Boolean);
          keyIdx=use.flatMap((l,i)=>keys.includes(norm(l.textContent))?[i]:[]);
          via='keytxt';
        }
        if(keyIdx.length>max)keyIdx=[];
        const copy=el.cloneNode(true);
        copy.querySelectorAll('li,.wrapper span[ng-click],.key,script,style,textarea,input').forEach(n=>n.remove());
        return {ci,max:String(max),n:use.length,keyIdx,via,prompt:clean(copy.textContent),
          chosen:use.flatMap((n,i)=>n.classList.contains('chosen')?[i]:[]),options:use.map(n=>clean(n.innerText))};
      }))
    })()`, 12000) || '[]');
    const cplan=await readChoices();
    const readJudgments = async () => JSON.parse(await js(`(()=>{${FRAME}return JSON.stringify([...d.querySelectorAll('et-tof')].map((el,ti)=>{const sp=[...el.querySelectorAll('.controls span')];const copy=el.cloneNode(true);copy.querySelectorAll('.controls,.key,script,style').forEach(x=>x.remove());return {ti,prompt:copy.textContent.trim(),max:'1',n:sp.length,options:sp.map(s=>s.textContent.trim()),chosen:sp.flatMap((s,i)=>s.classList.contains('chosen')?[i]:[]),keyIdx:sp.map((s,i)=>s.classList.contains('key')?i:-1).filter(i=>i>=0)}}))})()`, 12000) || '[]');
    const tplan=await readJudgments();
    if(tplan.some(tp=>tp.keyIdx.length>1)){
      await backToCat();return {status:'manual'}
    }
    if(cplan.length!==(info.ch||0)||cplan.some(cp=>
      cp.options.length!==cp.n ||
      (cp.max!=='1' && (!cp.keyIdx.length || (opts.ratio && cp.chosen.some(i=>!cp.keyIdx.includes(i))))) ||
      (cp.max==='1'&&!cp.keyIdx.length&&(cp.chosen.length||cp.n<2)))){
      await backToCat();return {status:'manual'}
    }
    const initial=JSON.stringify(cplan);
    let usedAI=false;
    if(opts.resolveAI && cplan.length===(info.ch||0)){
      for(const cp of cplan){
        if(cp.options.length!==cp.n || cp.keyIdx.length || cp.max!=='1' || cp.chosen.length || cp.n<2)continue;
        usedAI=true;
        const option=await opts.resolveAI(cp.prompt,cp.options);
        if(option && cp.options.includes(option)){
          cp.ai=true;
          cp.keyIdx=[cp.options.indexOf(option)];
          aiChecks.push(async()=>{
            const live=(await readChoices())[cp.ci];
            return live && live.prompt===cp.prompt && JSON.stringify(live.options)===JSON.stringify(cp.options) &&
              live.chosen.length===1 && live.chosen[0]===cp.keyIdx[0];
          });
        }
      }
    }
    if(usedAI && (initial!==JSON.stringify(await readChoices())||JSON.stringify(tplan)!==JSON.stringify(await readJudgments()))){
      await backToCat();return {status:'manual'};
    }
    out('CHOICES '+cplan.length);
    if (cplan.length !== (info.ch || 0) || cplan.some(cp => !cp.keyIdx.length)) {
      out('MANUAL:ambiguous choice');
      await backToCat();
      return {status:'manual'};
    }
    // 判断题
    if(opts.ratio){
      ratioPlan=require('./accuracy').planPage(opts.ratio,cplan,tplan);
      const matches=(rows,live,id)=>rows.length===live.length && rows.every((row,i)=>{
        if(row.planned==null)return true;
        const current=live[row[id]];
        return row[id]===i && current && current[id]===row[id] && current.prompt===row.prompt &&
          JSON.stringify(current.options)===JSON.stringify(row.options) &&
          JSON.stringify(current.keyIdx)===JSON.stringify(row.keyIdx) &&
          current.chosen.length===1 && current.chosen[0]===row.planned;
      });
      aiChecks.push(async()=>matches(cplan,await readChoices(),'ci') && matches(tplan,await readJudgments(),'ti'));
    }
    for (const cp of cplan) {
      if(opts.ratio && cp.chosen.length){
        if(cp.max==='1')continue;
        aiChecks.push(async()=>{
          const live=(await readChoices())[cp.ci];
          return live && live.prompt===cp.prompt && JSON.stringify(live.options)===JSON.stringify(cp.options) &&
            live.chosen.length===cp.keyIdx.length && cp.keyIdx.every(i=>live.chosen.includes(i));
        });
      }
      await js(`(()=>{${FRAME}const el=[...d.querySelectorAll('et-choice')][${cp.ci}];const lis=[...el.querySelectorAll('li')];const use=lis.length?lis:[...el.querySelectorAll('.wrapper span[ng-click]')];const keys=${JSON.stringify(cp.planned==null?cp.keyIdx:[cp.planned])};use.forEach((l,i)=>{const k=keys.includes(i),ch=l.classList.contains('chosen');if(k&&!ch)l.click();else if(!k&&ch)l.click()})})()`, 12000);
      await sleep(140);
    }
    out('TOF ' + JSON.stringify(tplan).slice(0, 400));
    for (const tp of tplan) {
      if (!tp.keyIdx.length || (opts.ratio && tp.chosen.length)) continue;
      await js(`(()=>{${FRAME}const el=[...d.querySelectorAll('et-tof')][${tp.ti}];const sp=[...el.querySelectorAll('.controls span')];const ki=${tp.planned ?? tp.keyIdx[0]};sp.forEach((s,i)=>{const k=i===ki,ch=s.classList.contains('chosen');if(k&&!ch)s.click();else if(!k&&ch)s.click()})})()`, 12000);
      await sleep(140);
    }

  }

  // A hidden bank can coexist with unrelated editors and independent pickers.
  const remaining = bmeta.filter(m => !written.has(m.i - 1) && (String(m.key ?? '').trim() || (opts.resolveAI && !m.cur)));
  const blankPrompt = i => js(blanks.prompt(FRAME,i-1),5000);
  if (remaining.length) {
    const needPicker = remaining.filter(m => !m.editable && !m.cur);
    const pools = new Map(), bankPools=new Set();
    for (const m of needPicker) {
      const rect = JSON.parse(await js(`(()=>{${BLANK_FRAME}const bl=slots.map(s=>s.ui)[${m.i - 1}];if(!bl)return 'null';bl.scrollIntoView({block:'center'});const r=bl.getBoundingClientRect();${frameOffset}return JSON.stringify({x:r.left+fr.left+r.width/2,y:r.top+fr.top+r.height/2})})()`, 8000) || 'null');
      if (!rect) continue;
      await c.cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x: rect.x, y: rect.y, button: 'left', clickCount: 1 }, 2000);
      await c.cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x: rect.x, y: rect.y, button: 'left', clickCount: 1 }, 2000);
      await sleep(450);
      const choices=await js(`(()=>{${FRAME}${blanks.picker}return menu?entries(menu).map(optionLabel):[]})()`,8000)||[]
      if (!choices.length) {
        const fresh = await js(blanks.inspect(FRAME), 8000);
        const field = fresh?.[m.i - 1];
        if (fresh?.length === bmeta.length && field?.editable && !field.cur && field.key === m.key) {
          if(!m.key&&opts.resolveAI){m.editable=true;continue}
          if (m.key && await typeBlank(m.i - 1, m.key) === 'verified') continue;
        }
      }
      if(opts.resolveAI && !choices.length && bank.length && await js('(()=>{'+FRAME+'return d.querySelectorAll("et-options").length===1})()',5000)){
        choices.push(...bank.map(entry=>entry.txt));
        bankPools.add(m.i);
      }
      pools.set(m.i, choices);
      await c.cmd('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }, 2000);
      await c.cmd('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }, 2000);
      await sleep(200);
    }
    out('PICKERS ' + pools.size);

    const norm = s => String(s ?? '').toLowerCase().replace(/[^\p{L}\p{N}%]+/gu, ' ').trim();
    const skel = w => w.replace(/[^a-z0-9%]/g, '').replace(/[aeiou]/g, '');
    const tokf = (a, b) => { if (a === b) return 1; if (a.length >= 3 && b.length >= 3 && (a.startsWith(b) || b.startsWith(a))) return 0.92; if (a.length >= 3 && b.length >= 3 && skel(a) && skel(a) === skel(b)) return 0.95; return 0; };
    const sc = (key, opt) => {
      const ka = norm(key).split(' ').filter(Boolean), oa = norm(opt).split(' ').filter(Boolean);
      if (!ka.length || !oa.length) return 0;
      if (norm(key) === norm(opt)) return 1;
      let hit = 0;
      for (const k of ka) { let b = 0; for (const o of oa) b = Math.max(b, tokf(k, o)); if (b > 0) hit += b; }
      const cov = hit / ka.length;
      const len = Math.min(1, 2 * Math.min(norm(key).length, norm(opt).length) / Math.max(norm(key).length, norm(opt).length));
      return cov * 0.85 + len * 0.15;
    };
    const plan = [];
    for (const m of remaining) {
      if (written.has(m.i - 1)) continue;
      if (m.cur) { plan.push({ i: m.i, key: m.key, mode: 'keep', cur: m.cur }); continue; }
      if (m.editable) {
        if(!m.key && opts.resolveAI){
          const prompt=await blankPrompt(m.i);
          const value=await opts.resolveAI(prompt);
          if(!value || prompt!==await blankPrompt(m.i)){await backToCat();return {status:'manual'};}
          aiChecks.push(async()=>prompt===await blankPrompt(m.i));
          plan.push({i:m.i,key:value,mode:'type',ai:true});
          continue;
        }
        plan.push({ i: m.i, key: m.key, mode: 'type' });
        continue;
      }
      let best = { opt: null, s: 0 },fromAI=false,sourcePrompt='';
      for (const o of pools.get(m.i) || []) { const s = sc(m.key, o); if (s > best.s) best = { opt: o, s }; }
      if(opts.resolveAI && (!best.opt || best.s<0.45) && pools.get(m.i)?.length){
        const prompt=await blankPrompt(m.i);
        const option=await opts.resolveAI(prompt,pools.get(m.i));
        if(option && pools.get(m.i).filter(v=>v===option).length===1 && prompt===await blankPrompt(m.i)){
          fromAI=true;sourcePrompt=prompt;
          aiChecks.push(async()=>prompt===await blankPrompt(m.i));
          best={opt:option,s:1};
        }
      }
      if(opts.resolveAI && !pools.get(m.i)?.length)out('AI 未调用：未读取到可选答案，请检查题目控件');
      plan.push({ i: m.i, key: m.key, ai:fromAI,sourcePrompt, mode: 'pick', opt: best.opt, s: +best.s.toFixed(2) });
    }
    const nbOption=v=>String(v).trim().toLowerCase().split(/\s+/).join(" ")
    async function aiChecksForPicker(p){
      if(!p.sourcePrompt||p.sourcePrompt!==await blankPrompt(p.i))return false
      const live=await js(blanks.inspect(FRAME),8000)
      if(live?.length!==bmeta.length||live[p.i-1]?.cur)return false
      return js(`(()=>{${FRAME}
        ${blanks.picker}
        const root=${bankPools.has(p.i)}?d.querySelector('et-options'):menu
        if(!root)return false
        const texts=(${bankPools.has(p.i)}?[...root.querySelectorAll('li')]:entries(root)).map(optionLabel).filter(Boolean)
        return JSON.stringify(texts)===${JSON.stringify(JSON.stringify(pools.get(p.i)))}
      })()`,5000)
    }
    if (plan.length) out('PLAN n=' + plan.length);
    const bad = plan.filter(p => p.mode === 'pick' && (!p.opt || p.s < 0.45));
    if (bad.length) { out('MAP_FAIL 未匹配的空位：' + bad.map(p=>p.i).join(',')); await shot('map_fail'); await backToCat(); return { status: 'map_fail' }; }

    for (const p of plan) {
      if (p.mode === 'keep') { out('FILL ' + p.i + ' kept'); continue; }
      if (p.mode === 'type') {
        const result=await typeBlank(p.i - 1, p.key);
        if(p.ai && result!=='verified'){await backToCat();return {status:'incomplete'};}
      } else {
        const curv = await js(`(()=>{${BLANK_FRAME}return slots[${p.i - 1}]?.value() || ''})()`, 8000);
        if (curv && curv.toLowerCase() === String(p.opt).toLowerCase()) { out('FILL ' + p.i + ' already'); continue; }
        if(p.ai&&curv){await backToCat();return {status:'manual'}}
        written.set(p.i - 1, p.opt);
        let now = '';
        for (let attempt = 0; attempt < 3; attempt++) {
          await c.cmd('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }, 2000);
          await c.cmd('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }, 2000);
          await sleep(180);
          {
            const rc = JSON.parse(await js(`(()=>{${BLANK_FRAME}const b=slots.map(s=>s.ui)[${p.i - 1}];if(!b)return 'null';b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect();${frameOffset}return JSON.stringify({x:r.left+fr.left+r.width/2,y:r.top+fr.top+r.height/2})})()`, 8000) || 'null');
            if (rc) {
              await c.cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x: rc.x, y: rc.y, button: 'left', clickCount: 1 }, 2000);
              await c.cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x: rc.x, y: rc.y, button: 'left', clickCount: 1 }, 2000);
              await sleep(600);
            }
          }
          if(p.ai && !await aiChecksForPicker(p)){await backToCat();return {status:'manual'}}
          if(bankPools.has(p.i)){
            const clicked=await js(`(()=>{${FRAME}
              ${blanks.picker}
              const groups=d.querySelectorAll('et-options');
              if(groups.length!==1)return false;
              const hits=[...groups[0].querySelectorAll('li')].filter(li=>optionLabel(li)===${JSON.stringify(p.opt)});
              if(hits.length!==1)return false;
              hits[0].click();return true;
            })()`,8000)
            if(!clicked){await backToCat();return {status:'manual'}}
          }else await js(`(()=>{${FRAME}${blanks.picker}const o=optionFor(${JSON.stringify(nbOption(p.opt))});if(!o)return 'nooption';o.click();return 'ok'})()`, 8000);
          await sleep(350);
          now = await js(`(()=>{${BLANK_FRAME}return slots[${p.i - 1}]?.value() || ''})()`, 8000);
          if (now && now.toLowerCase() === String(p.opt).toLowerCase()) break;
          const orc = JSON.parse(await js(`(()=>{${FRAME}${blanks.picker}const o=optionFor(${JSON.stringify(nbOption(p.opt))});if(!o)return 'null';const r=o.getBoundingClientRect();${frameOffset}return JSON.stringify({x:r.left+fr.left+r.width/2,y:r.top+fr.top+r.height/2})})()`, 8000) || 'null');
          if (orc) {
            await c.cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x: orc.x, y: orc.y, button: 'left', clickCount: 1 }, 2000);
            await c.cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x: orc.x, y: orc.y, button: 'left', clickCount: 1 }, 2000);
            await sleep(350);
            now = await js(`(()=>{${BLANK_FRAME}return slots[${p.i - 1}]?.value() || ''})()`, 8000);
            if (now && now.toLowerCase() === String(p.opt).toLowerCase()) break;
          }
          const refreshed=await js(blanks.inspect(FRAME),5000)
          if(refreshed?.length!==bmeta.length||!refreshed[p.i-1]?.editable||refreshed[p.i-1].cur)break
          await typeBlank(p.i - 1, p.opt);
          now = await js(`(()=>{${BLANK_FRAME}return slots[${p.i - 1}]?.value() || ''})()`, 8000);
          if (now && now.toLowerCase() === String(p.opt).toLowerCase()) break;
        }
        await c.cmd('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }, 2000);
        await c.cmd('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }, 2000);
        if(p.ai&&now!==p.opt){await backToCat();return {status:'incomplete',reason:'picker'}}
        const okFill = now && now.toLowerCase() === String(p.opt).toLowerCase() ? 'OK' : 'MISMATCH';
        out('FILL ' + p.i + ' ' + okFill);
      }
    }
  }

  // ---- 补漏 + 校验（v1.7 改为最多两轮）：第一轮没填满的空，稍候再补一遍再决定是否放弃 ----
  let st = {}; let incomplete = 0;
  for (let round = 1; round <= 2; round++) {
    // 仅重试仍可编辑且为空的同一控件
    const current = await js(blanks.inspect(FRAME), 8000);
    if (current && current.length === bmeta.length) {
      for (const field of current) {
        const saved = bmeta[field.i - 1];
        if (!field.cur && field.editable && saved.key && field.key === saved.key) {
          await typeBlank(field.i - 1, saved.key);
        }
      }
    }
    st = JSON.parse(await js(`(()=>{${BLANK_FRAME}return JSON.stringify({empty:slots.filter(s=>!s.value()).length+Math.max(0,${expectedCount}-slots.length),noPick:[...d.querySelectorAll('et-choice')].filter(c=>!c.querySelector('.chosen')).length,tofNoPick:[...d.querySelectorAll('et-tof')].filter(t=>![...t.querySelectorAll('.controls span')].some(s=>s.classList.contains('chosen'))).length,areas:${mixed.visibleFields}(d).filter(t=>!t.value.trim()).length,selNoPick:[...d.querySelectorAll('et-select select')].filter(s=>{const o=[...s.options].find(x=>x.classList.contains('key'));return o&&s.selectedIndex!==o.index}).length,mtMiss:[...d.querySelectorAll('et-matching')].reduce((n,m)=>{const k=(m.getAttribute('key')||'').split(',').filter(s=>s.trim());const g=m.querySelector('svg g.answers');const drawn=g?[...g.querySelectorAll('line')].filter(l=>l.getAttribute('x1')).length:0;return n+Math.max(0,k.length-drawn)},0)})})()`, 12000) || '{}');
    incomplete = (Number.isInteger(st.empty) ? st.empty : 1) + (st.noPick || 0) + (st.tofNoPick || 0) + (st.areas || 0) + (st.selNoPick || 0) + (st.mtMiss || 0);
    out('STATE ' + JSON.stringify(st) + ' incomplete=' + incomplete + (round > 1 ? ' (重试后)' : ''));
    if (incomplete === 0) break;
    if (round === 1) {
      out('REFILL 第1轮未填满，等待后补填重试…');
      if ((st.areas || 0) > 0 && areaMode === 'fill') {
        const stop = await fillAreas();
        if (stop) return stop;
      }
      await sleep(1200);
    }
  }
  if (incomplete > 0) { out('ABORT:incomplete (not submitting)'); await shot('incomplete'); await backToCat(); return { status: 'incomplete',reason:st.empty&&bank.length?'picker':undefined }; }
  const canSubmit = await js(`(()=>{${FRAME}return [...d.querySelectorAll('button')].some(x=>x.textContent.trim()==='Submit'&&x.offsetParent!==null)?'yes':'no'})()`, 8000);
  if (canSubmit !== 'yes') { out('NO_SUBMIT_BUTTON (locked) -> ' + settle + 's'); await sleep(settle * 1000); await backToCat(); return { status: 'no_submit' }; }
  // v1.8 自然停留：提交前在配置区间内随机停一段再 Submit（模拟真人作答时间）
  if (natural) {
    const rd = randDwell();
    out('NATURAL_DWELL 随机停留 ' + rd + 's（区间 ' + cfg.naturalMinSec + '~' + cfg.naturalMaxSec + 's）后再提交');
    await sleep(rd * 1000);
  } else if (cfg.humanize) {
    // v1.9 节律随机化：不开自然停留时也加一小段随机停顿（默认 2~8s），作答节奏不至于整齐划一
    const lo = Math.max(0, Math.round(cfg.answerDelayMinSec));
    const hi = Math.max(lo, Math.round(cfg.answerDelayMaxSec));
    const rd = lo + Math.round(Math.random() * (hi - lo));
    if (rd > 0) {
      out('HUMANIZE 提交前随机停顿 ' + rd + 's（区间 ' + lo + '~' + hi + 's）');
      await sleep(rd * 1000);
    }
  }
  // The page can replace an editor during the pre-submit delay.
  if (expectedCount) {
    const latest = await js(blanks.inspect(FRAME), 5000);
    const invalid = !Array.isArray(latest) || latest.length !== expectedCount ||
      latest.some((slot, i) => !slot.cur || (written.has(i) && slot.cur !== written.get(i)));
    if (invalid) {
      out('ABORT:blank changed before submit');
      await shot('incomplete');
      await backToCat();
      return { status: 'incomplete' };
    }
  }
  if (!mixed.matches(expectedAreas, await readAreas())) return incompleteArea();
  for(const check of aiChecks){
    if(!await check()){await backToCat();return {status:'incomplete'};}
  }
  out('SUBMITTING');

  let dialogHit = 0;
  const onDialog = ev => {
    const d = JSON.parse(ev.data);
    if (d.method === 'Page.javascriptDialogOpening') {
      dialogHit++;
      out('DIALOG_OPEN type=' + d.params.type + ' msg=' + String(d.params.message).slice(0, 40));
      c.cmd('Page.handleJavaScriptDialog', { accept: true }, 3000).catch(() => out('DIALOG_FAILED'));
    }
  };
  c.ws.addEventListener('message', onDialog);
  try {
    await c.cmd('Page.enable', {}, 3000);
    await js(`(()=>{${FRAME}const b=[...d.querySelectorAll('button')].find(x=>x.textContent.trim()==='Submit'&&x.offsetParent!==null);if(b){b.scrollIntoView({block:'center'});b.click()}})()`, 8000);
    await sleep(1200);
    out('SUBMIT dialogHit=' + dialogHit);

    // 迟到的确认框可能出现在旧版的 20 秒超时之后。等待期间不再次点击。
    const lock = await confirmation.waitLock(async () => {
      return js(`(()=>{${FRAME}
        if (!d || !d.body) return null;
        const names = [...d.querySelectorAll('button')].filter(b => b.offsetParent !== null).map(b => b.textContent.trim());
        const text = d.body.innerText || '';
        return {sub:names.includes('Submit'), res:names.includes('Reset'), done:/已提交|^Submitted$/im.test(text)};
      })()`, 3000);
    }, sleep);
    if(lock.ok && ratioPlan && ratioPlan.correct.length){
      ratioPlan.commit();
      out('本页可控题 '+ratioPlan.correct.length+' 道，主动选错 '+ratioPlan.correct.filter(v=>!v).length+' 道');
    }
    out('RESET_DETECTED=' + lock.ok + ' 用时 ' + Math.round(lock.ms / 1000) + 's');
    if (netLog.length) out('NET_AT_SUBMIT ' + JSON.stringify(netLog));
    if (settle > 0) await sleep(settle * 1000);
    let score = null;
    if (lock.ok) {
      try { score = await js(`(()=>{${FRAME}const m=d.body.innerText.match(/正确率[：:]\\s*([0-9]+(?:\\.[0-9]+)?)%/);return m?Number(m[1]):null})()`, 3000);
      } catch (e) { if (e.aborted) throw e; out('SCORE_UNAVAILABLE'); }
    }
    c.ws.removeEventListener?.('message', onDialog);
    return verifySuccess('submitted', lock.ok, score);
  } catch (e) { c.ws.removeEventListener?.('message', onDialog); c.close(); throw e; }
}

module.exports = { runItem };
