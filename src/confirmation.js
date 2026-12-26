// A score on the page can belong to a previous attempt.
const blocked = /(?:^|[\s|])fa-(?:ban|lock)(?:$|[\s|])/i
const open = /(?:^|[\s|/])(?:fa-circle(?:-o)?|(?:icon-)?(?:unchecked|not-checked))(?:$|[\s|.?#])/i
function checked(icon) {
  return classifyIcon(icon) === 'done'
}
function hasCheck(icon) {
  return /(?:^|[\s|/])(?:fa-check(?:-circle(?:-o)?)?|(?:icon-)?check-circle|(?:icon-)?checked)(?=$|[\s|?#]|\.(?:png|svg|gif)(?:$|[|?#]))/i.test(icon || '')
}

function classifyIcon(icon) {
  if (blocked.test(icon)) return 'blocked'
  if (open.test(icon)) return hasCheck(icon) ? 'unknown' : 'open'
  return hasCheck(icon) ? 'done' : 'unknown'
}

// Browser expression used by both the progress scan and receipt check.
const rowIcons = `li => [...li.querySelectorAll('i,span[class*=icon],span[class*=fa-],span[class*=check],img')]
  .filter(el => {
    if (!el.closest) return true
    if (el.closest('li[onclick]') !== li) return false
    // Ignore hidden markers inside the row, but allow collapsed unit panels.
    for (let node=el; node && node!==li; node=node.parentElement) {
      const style=getComputedStyle(node)
      if (node.hidden || style.display==='none' || style.visibility==='hidden') return false
    }
    return true
  })
  .map(el => [el.className, el.getAttribute('src')].filter(Boolean).join('|'))
  .filter(Boolean).join('|')`

// Executed inside the catalog tab. Keep this function self-contained.
function iconExpression(catalog, sco) {
  return `((doc, href, catalog, sco) => {
  const here = new URL(href)
  const target = new URL(catalog)
  if (here.searchParams.has('sco') || here.origin !== target.origin || here.pathname.toLowerCase() !== target.pathname.toLowerCase() ||
      here.searchParams.get('cid') !== target.searchParams.get('cid')) return ''
  const rows = [...doc.querySelectorAll('li[onclick]')].filter(li =>
    ((li.getAttribute('onclick') || '').match(/ITEM-[0-9a-f-]+/ig) || []).some(id=>id.toLowerCase()===String(sco).toLowerCase()))
  if (rows.length !== 1) return ''
  return (${rowIcons})(rows[0])
  })(document, location.href, ${JSON.stringify(catalog)}, ${JSON.stringify(sco)})`
}

async function waitLock(probe, sleep, clock = Date.now) {
  const start = clock()
  while (clock() - start < 45000) {
    const state = await probe()
    if (state && !state.sub && (state.res || state.done)) {
      return { ok: true, ms: clock() - start }
    }
    await sleep(600)
  }
  return { ok: false, ms: clock() - start }
}

async function verify({ navigate, read, sleep, status, locked = true, score = null }) {
  let openReads = 0
  for (let round = 0; round < 2; round++) {
    openReads = 0
    if (!await navigate()) continue
    for (let i = 0; i < 4; i++) {
      await sleep(1500)
      const current = await read()
      const observed=classifyIcon(current||'')
      openReads=observed==='open'?openReads+1:0
      if (observed==='done') {
        if (!locked) return { status: 'locked', acc: null }
        const acc = Number.isFinite(score) && score >= 0 && score <= 100 ? score : null
        return { status, acc }
      }
    }
  }
  return { status: openReads>=2 ? 'not_recorded' : 'unverified', acc: null }
}
module.exports = { classifyIcon, rowIcons, checked, iconExpression, waitLock, verify }
