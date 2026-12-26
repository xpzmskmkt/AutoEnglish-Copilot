// 课程目录：打开目录页、抓取条目状态、计算进度、生成待办队列
const fs = require('./vault').io;
const cdp = require('./cdp');
const { cfg, catalogUrl, dataFile } = require('./config');
const { log } = require('./logger');

const sleep = cdp.sleep;

const loader = require('./catalog-load');

async function ensureCatalogTab() {
  const url = catalogUrl();
  return cdp.ensureTab(cdp.catalogMatch(url), url, liveCatalog);
}

// Re-check the live document because the tab can redirect after enumeration.
const loginProbe = `(function(url) {
  const expected = new URL(url), here = new URL(location.href);
  if (here.origin !== expected.origin || here.pathname.toLowerCase() !== expected.pathname.toLowerCase() ||
      here.searchParams.has('sco') || here.searchParams.get('cid') !== expected.searchParams.get('cid')) return 'no';
  const body = document.body?.innerText || '';
  if (/请.{0,8}登录|登录.{0,6}(?:过期|失效)|重新登录|会话.{0,6}(?:过期|失效)|session (?:has )?expired|please (?:log|sign) in/i.test(body) ||
      document.querySelector('input[type=password]')) return 'no';
  return /退出登录|学习进度|sign out|log out/i.test(body) ||
    document.querySelector('h4.panel-title, li[onclick*="ITEM-"]') ? 'yes' : 'no';
})`;

async function liveCatalog(tabs, url) {
  for (const tab of tabs) {
    if (!loader.sameCourse(tab.url, url)) continue;
    let c;
    try {
      c = await cdp.connect(tab.webSocketDebuggerUrl);
      if (await c.js(loginProbe + '(' + JSON.stringify(url) + ')', 8000) === 'yes') return tab;
    } catch (e) {
      if (e?.aborted) throw e;
      // A tab may close or redirect between enumeration and evaluation.
    } finally { try { c?.close(); } catch {} }
  }
  return null;
}

async function loggedIn() {
  try { return !!await liveCatalog(await cdp.list(), catalogUrl()); }
  catch (e) { if (e?.aborted) throw e; return false; }
}

// 展开所有单元并抓取每条学习项的状态
async function dumpRows(wait = sleep) {
  if (!cfg.courseId) { log('请先扫描并选择课程', 'warn'); return []; }
  const url = catalogUrl();
  const tab = await ensureCatalogTab();
  const c = await cdp.connect(tab.webSocketDebuggerUrl);
  try {
    const result = await loader.load({ c, url, sleep: wait, log });
    if (!Array.isArray(result.rows) || !result.rows.some(row => row?.sco != null && row.sco !== '')) {
      log('目录未完整加载（' + result.reason + '），保留上次进度快照', 'error');
      return [];
    }
    const rows = progressState.normalizeRows(result.rows).map(r => ({ ...r, courseId:String(cfg.courseId) }));
    if (!rows.length) return [];
    const seen = new Set(), duplicates = new Set();
    for (const row of rows) {
      if (row.sco && seen.has(row.sco)) duplicates.add(row.sco);
      seen.add(row.sco);
    }
    if (duplicates.size) {
      log('目录含重复条目，保留上次快照，请刷新后再试', 'error');
      return [];
    }
    const notes = readDone();
    const updated = progressState.reconcile(rows, notes, classify);
    if (JSON.stringify(notes) !== JSON.stringify(updated)) saveJson(doneFile(), updated);
    saveJson(dataFile('status-rows.json'), rows);
    return rows;
  } finally { c.close(); }
}

const progressState = require('./progress-state');
const { classifyIcon } = require('./confirmation');
function classify(row) { return classifyIcon(row?.icon || ''); }
const isDone = r => classify(r) === 'done';
const isLocked = r => classify(r) === 'blocked';

function progress(rows, units) {
  const out = [];
  for (const u of units) {
    // v2.2：只统计真正可点的学习项。目录里的分组标题（Listening / Speaking 等）
    // 没有 sco，网站本来就不算完成项，旧版把它们计入分母和已完成，进度虚高。
    const rs = rows.filter(r => r?.unit === u && r.sco);
    if (!rs.length) continue;
    out.push({ unit: u, done: rs.filter(isDone).length, total: rs.length });
  }
  return out;
}

function buildQueue(rows, units, skip, mode, trustedQA=false) {
  const items = rows
    .filter(r => r.sco && classify(r) === 'open' && units.includes(r.unit) && !shouldSkip(skip[r.sco], mode, r, undefined, trustedQA))
    .map(r => ({
      sco: r.sco,
      unit: r.unit,
      name: ('U' + r.unit + ' ' + String(r.text).replace(/开始学习.*/, '').replace(/\s+/g, ' ').trim()).slice(0, 40)
    }));
  const q = { items, cursor: 0, built: new Date().toISOString() };
  writeQueue(q);
  return q;
}

const FINAL = new Set(['submitted', 'passive', 'writing', 'locked', 'manual','platform_done']);
function shouldSkip(note, mode, row, now, trustedQA=false) {
  if (row && classify(row) !== 'open') return true;
  return progressState.skip(note, mode, now, trustedQA);
}

function readQueue() { try { return JSON.parse(fs.readFileSync(dataFile('queue.json'), 'utf8')); } catch (e) { return null; } }
function writeQueue(q) { saveJson(dataFile('queue.json'), q); }

const doneFile = () => dataFile('done.json');
function saveJson(file, data) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 1));
  fs.renameSync(tmp, file);
}
function readDone() {
  const file = doneFile();
  if (!fs.existsSync(file)) return {};
  const records = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  if (!records || typeof records !== 'object' || Array.isArray(records)) throw Error('done.json 格式错误，已停止写入');
  return records;
}
function markDone(sco, note, now) {
  const d = readDone();
  const entry = typeof note === 'string' ? { status:'legacy', note } : note;
  d[sco] = progressState.nextAttempt(d[sco], entry, now);
  saveJson(doneFile(), d);
}

// ---------- v1.9 课程扫描：从学生首页抓取账号下全部课程（cid/classId/名称） ----------
async function scanCourses() {
  const idxUrl = 'https://welearn.sflep.com/student/index.aspx';
  let tab = (await cdp.list()).find(t => /student\/(index|course_info)\.aspx/i.test(t.url));
  if (!tab) { tab = await cdp.newTab(idxUrl); await sleep(3500); }
  const c = await cdp.connect(tab.webSocketDebuggerUrl);
  try {
    const cur = await c.js('location.href', 5000);
    if (!/student\/index\.aspx/i.test(cur || '')) {
      await c.cmd('Page.navigate', { url: idxUrl }, 10000);
      await sleep(4500);
    }
    const expr = `(()=>{const out=[];const seen={};
      [...document.querySelectorAll('a')].forEach(a=>{
        const href=a.getAttribute('href')||'';const cm=href.match(/cid=(\\d+)/);if(!cm)return;
        const km=href.match(/classid=(\\d+)/);
        const name=(a.textContent||'').replace(/\\s+/g,' ').trim();
        if(!name||name.length<2)return;
        const key=cm[1]+'-'+(km?km[1]:'');
        if(seen[key])return;seen[key]=1;
        out.push({cid:cm[1],classId:km?km[1]:'',name:name.slice(0,60)});
      });
      return JSON.stringify(out)})()`;
    const raw = await c.js(expr, 15000);
    let list = [];
    try { list = JSON.parse(raw || '[]'); } catch (e) { }
    return list;
  } finally {
    try { c.close(); } catch (e) { }
  }
}

module.exports = { classify, ensureCatalogTab, loggedIn, dumpRows, progress, buildQueue, readQueue, writeQueue, readDone, markDone, isDone, isLocked, shouldSkip, FINAL, scanCourses };
