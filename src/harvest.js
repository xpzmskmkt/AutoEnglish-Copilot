// 采答：把平台上问答题的题干与模型答案采集进答案库（只读，不提交、不改成绩）
// 注意：平台用会话记录「当前题目」，直接改 URL 不会切换课件内容，
//      必须从目录里点击进入，所以这里复用与作答相同的入口。
const { readHarvestHistory, saveHarvestHistory } = require('./harvest-history');
const loader = require('./catalog-load');
const cdp = require('./cdp');
const catalog = require('./catalog');
const bank = require('./bank');
const { cfg, dataFile, catalogUrl } = require('./config');
const { log } = require('./logger');

const sleep = cdp.sleep;

const READ_EXPR = [
  "(function(){",
  "  var f=document.querySelector('iframe[name=contentFrame]');",
  "  var d=f?f.contentDocument:document;",
  "  if(!d||!d.body) return JSON.stringify({err:'no-body'});",
  "  if(d.readyState==='loading') return JSON.stringify({err:'loading'});",
  "  var clean=function(s){return String(s||'').replace(/[\\s\\u00a0]+/g,' ').trim();};",
  "  var body=clean(d.body.innerText);",
  "  var qs=(body.match(/[^.?!]{6,240}\\?/g)||[]).map(clean);",
  "  var tas=[].slice.call(d.querySelectorAll('textarea.blank'));",
  "  var rows=tas.map(function(t,i){",
  "    var el=t, key='';",
  "    for(var k=0;k<6&&el;k++){",
  "      var kk=el.querySelector && el.querySelector('.key');",
  "      if(kk){ key=clean(kk.textContent); break; }",
  "      el=el.parentElement;",
  "    }",
  "    var blk=t.closest('li,tr,p,div');",
  "    var before='';",
  "    if(blk){",
  "      var cp=blk.cloneNode(true);",
  "      [].slice.call(cp.querySelectorAll('.key,textarea')).forEach(function(x){x.remove();});",
  "      before=clean(cp.textContent).slice(0,300);",
  "    }",
  "    return {i:i+1, key:key, before:before};",
  "  });",
  "  return JSON.stringify({n:tas.length, rows:rows, questions:qs.slice(0,24), title:clean((d.querySelector('h1,h2')||{}).textContent||'')});",
  "})()"
].join('\n');

async function openCatalog(sess) {
  const nav = await sess.c.cmd('Page.navigate', {url:catalogUrl()}, 8000);
  if (!nav?.result || nav.result.errorText) throw Error('目录导航失败');
}

async function readOne(sess, sco) {
  const url = catalogUrl();
  const result = await loader.load({c:sess.c, url, sco, sleep, log});
  if (!result.launched) return {err:result.reason || 'launch-fail'};
  const tab = await loader.destination({list:cdp.list, id:sess.tab.id, url, sco, sleep});
  // destination only accepts the original tab. Never attach to another tab.
  if (!tab || tab.id !== sess.tab.id) return {err:'nav-timeout'};
  // Revalidate inside the same evaluation as the read, even after a redirect.
  const guardedRead = `(() => {
    const current = new URL(location.href);
    const expected = new URL(${JSON.stringify(url)});
    if (current.origin !== expected.origin ||
        current.searchParams.get('sco') !== ${JSON.stringify(sco)} ||
        (current.searchParams.has('cid') && current.searchParams.get('cid') !== expected.searchParams.get('cid')))
      return JSON.stringify({err:'wrong-target'});
    return ${READ_EXPR};
  })()`;
  let last = {err:'no-data'};
  for (let i = 0; i < 6; i++) {
    await sleep(i ? 1200 : 3000);
    try {
      const data = JSON.parse(await sess.c.js(guardedRead, 12000));
      if (data?.err === 'wrong-target') return data;
      if (!data || data.err || !Array.isArray(data.rows) || !Array.isArray(data.questions) ||
          data.n !== data.rows.length) continue;
      last = data;
      if (data.n > 0) break;
    } catch (e) { if (e.aborted) throw e; }
  }
  return last;
}

function sectionOf(name) {
  const m = String(name || '').match(/^U\d+\s+(.+)$/);
  return m ? m[1].trim() : String(name || '').trim();
}

async function harvest(opts) {
  opts = opts || {};
  const units = opts.units && opts.units.length ? opts.units : cfg.units;
  const budget = (opts.minutes || 20) * 60 * 1000;
  const only = opts.filter ? new RegExp(opts.filter, 'i') : null;
  const t0 = Date.now();

  // 先确保浏览器与登录态（独立跑 --harvest 时不会经过 driver 的 ensure 流程）
  const file = dataFile('harvest.json');
  let hist = readHarvestHistory(file);
  const edge = require('./edge');
  if (!(await edge.ensure())) throw new Error('浏览器启动失败');
  const driver = require('./driver');
  if (!(await driver.ensureLogin())) throw Error('未登录，已停止采集');

  const rows = await catalog.dumpRows();
  const prog = catalog.progress(rows, units);
  log('目录：' + prog.map(p => 'U' + p.unit + ' ' + p.done + '/' + p.total).join('  '));

  let list = rows.filter(r => r.sco && units.includes(r.unit) && !catalog.isLocked(r));
  if (!opts.all) list = list.filter(r => !catalog.isDone(r));
  if (only) list = list.filter(r => only.test(r.text));
  log('待检查 ' + list.length + ' 项' + (opts.filter ? '（过滤：' + opts.filter + '）' : ''));

  const catTab = await catalog.ensureCatalogTab();
  const sess = { c: await cdp.connect(catTab.webSocketDebuggerUrl), tab: catTab };
  try {
    for (let i = 0; i < list.length; i++) {
      if (Date.now() - t0 > budget) { log('达到采集时长上限，先停在这里'); break; }
      const r = list[i];
      const name = 'U' + r.unit + ' ' + String(r.text).replace(/开始学习.*/, '').replace(/\s+/g, ' ').trim();
      let data;
      try {
        await openCatalog(sess);
        data = await readOne(sess, r.sco);
      } catch (e) {
        if (e?.aborted) throw e;
        log('[' + (i + 1) + '/' + list.length + '] ' + name + ' 读取失败：' + ((e && e.message) || e));
        continue;
      }
      if (data.err) { log(name + ' 读取失败：' + data.err, 'warn'); continue; }
      if (!data.n) {
        log('[' + (i + 1) + '/' + list.length + '] ' + name + ' 无问答题');
        continue;
      }
      const sec = sectionOf(name);
      const entries = [];
      for (const row of data.rows) {
        const prompt = (row.before && row.before.length > 12) ? row.before : (data.questions[row.i - 1] || '');
        const ans = bank.deriveAnswer(row.key);
        entries.push({ prompt: prompt, answer: ans, modelKey: row.key, unit: r.unit, section: sec, idx: row.i });
      }
      const withAns = entries.filter(e => e.answer).length;
      // Checkpoint the complete page, including manual entries, before indexing it.
      hist = saveHarvestHistory(file, [{ sco:r.sco, name, unit:r.unit, section:sec, entries }]);
      if (withAns) bank.importList(entries.filter(e=>e.answer).map(e=>({
        ...e, origin:'harvest', source:'welearn-key'
      })));
      log('[' + (i + 1) + '/' + list.length + '] ' + name + '  问答题 ' + entries.length + ' 个，可直答 ' + withAns + ' 个');
    }
  } finally {
    try { await sess.c.cmd('Page.navigate', { url: catalogUrl() }, 6000); } catch (e) { }
    try { sess.c.close(); } catch (e) { }
  }

  const st = bank.stats();
  const short = hist.reduce((a, f) => a + f.entries.filter(e => !e.answer).length, 0);
  log('=== 采集完成 ===');
  log('问答题页累计 ' + hist.length + ' 个；答案库共 ' + st.total + ' 条（人工 ' + st.manual + ' / 采集 ' + st.auto + '）');
  if (short) log('其中 ' + short + ' 个空只有「Answers will vary.」没有示例，需人工补充（见 harvest.json）');
  log('答案库文件：' + bank.FILE());
  return { pages: hist.length, entries: st.total };
}

module.exports = { harvest, readOne, openCatalog, sectionOf };
