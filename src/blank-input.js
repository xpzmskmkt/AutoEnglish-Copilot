// Browser-side field lookup shared by initial entry, retries and validation.
const fields = `
const cleanBlank = s => String(s ?? '').replace(/[\\u200b\\ufeff]/g,'').trim()
const roots = [...d.querySelectorAll('et-blank,span.blank')].filter(el =>
  !el.parentElement?.closest('et-blank,span.blank') && !el.closest('.key'))
const slots = roots.map(root => {
  const box = root.matches('et-blank') ? root : root.querySelector('et-blank') || root
  const ui = box.querySelector('span.blank') || root
  const selector = 'input:not([type]),input[type=text],input[type=search],textarea:not(.blank),[contenteditable]'
  const nodes = [root,...root.querySelectorAll(selector)].filter(el =>
    el.matches(selector) && (el.matches('input,textarea') || el.isContentEditable) &&
    !el.closest('.key') && el.getClientRects().length)
  const editor = nodes.find(el => el.matches('input,textarea')) || nodes.find(el => el.isContentEditable)
  const control = editor || nodes[0] || ui
  const editable = !!editor && !editor.matches(':disabled,[readonly],[aria-readonly=true]') &&
    !editor.closest('[inert],[aria-disabled=true],[aria-readonly=true]')
  const value = () => {
    if (control.matches('input,textarea')) return cleanBlank(control.value)
    const copy = control.cloneNode(true)
    copy.querySelectorAll('.key').forEach(el => el.remove())
    return cleanBlank(copy.textContent)
  }
  return { ui, editor, editable, value, key: cleanBlank(box.querySelector('.key')?.textContent) }
})
`
function expression(frame, body) {
  return '(()=>{' + frame + '\n' + fields + '\n' + body + '})()'
}
function inspect(frame) {
  return expression(frame, 'return slots.map((s,i)=>({i:i+1,key:s.key,editable:s.editable,cur:s.value()}))')
}

// Resolve and write in one browser turn to avoid typing into a previous target.
function write(frame, index, text) {
  return expression(frame, `
    const slot = slots[${index}]
    const text = ${JSON.stringify(text)}
    if (!slot) return 'missing'
    if (slot.value()) return 'occupied'
    if (!slot.editable || !cleanBlank(text)) return 'unavailable'
    const el = slot.editor
    el.scrollIntoView({block:'center'})
    el.focus()
    if (!el.isConnected || d.activeElement !== el || slot.value()) return 'focus-changed'
    if (el.matches('input,textarea')) {
      const w = d.defaultView
      const proto = el.matches('input') ? w.HTMLInputElement.prototype : w.HTMLTextAreaElement.prototype
      Object.getOwnPropertyDescriptor(proto,'value').set.call(el,text)
      el.dispatchEvent(new w.InputEvent('input',{bubbles:true,data:text,inputType:'insertText'}))
      el.dispatchEvent(new w.Event('change',{bubbles:true}))
    } else {
      const range = d.createRange()
      range.selectNodeContents(el)
      range.collapse(false)
      const sel = d.getSelection()
      sel.removeAllRanges()
      sel.addRange(range)
      d.execCommand('insertText',false,text)
    }
    if (el.isConnected && d.activeElement === el) el.blur()
    return 'attempted'
  `)
}

function normalize(text) {
  return String(text ?? '').replace(/[\u200b\ufeff]/g, '').trim()
}

async function fill({ frame, js, sleep, index, text }) {
  const expected = normalize(text)
  if (!expected) return 'no-text'
  let attempted = false
  for (let attempt = 0; attempt < 2; attempt++) {
    let action = await js(write(frame, index, expected), 4000)
    if (action === 'occupied' && !attempted) return 'kept'
    if (action === 'occupied') action = 'attempted'
    if (action === 'unavailable') return 'unavailable'
    if (action !== 'attempted') {
      if (attempt === 0) {
        await sleep(250)
        continue
      }
      return action || 'missing'
    }
    await sleep(250)
    attempted = true
    const read = () => js(expression(frame, 'return slots[' + index + ']?.value() ?? null'), 3000)
    let value = await read()
    if (value === expected) {
      await sleep(200)
      value = await read()
      if (value === expected) return 'verified'
    }
    if (value) return 'mismatch'
    if (value == null && attempt === 1) return 'missing'
  }
  return 'empty'
}
// Mark only the requested slot, never include previous responses or answer keys.
function prompt(frame,index){
  return expression(frame,`
    const target=roots[${index}]
    if(!target)return ''
    let block=target.parentElement
    for(let depth=0;block&&block!==d.body&&depth<5;depth++,block=block.parentElement){
      if(!block.matches('p,li,td,div,section,label'))continue
      const local=roots.filter(el=>block.contains(el))
      const copy=block.cloneNode(true)
      const nodes=[...copy.querySelectorAll('et-blank,span.blank')].filter(el=>
        !el.parentElement?.closest('et-blank,span.blank')&&!el.closest('.key'))
      if(nodes.length!==local.length)return ''
      nodes.forEach((el,i)=>el.replaceWith(local[i]===target?' [TARGET] ':' ___ '))
      copy.querySelectorAll('.key,script,style,textarea,input,.optionsPicker,et-options,[contenteditable],button,[hidden],.answer').forEach(el=>el.remove())
      const text=copy.textContent.replace(/\\s+/g,' ').trim()
      if(!text.includes('[TARGET]')||text.length>1200)return ''
      if(text.replace(/\\[TARGET\\]|_/g,'').trim().length>=3)return 'Fill [TARGET] only: '+text
    }
    return ''
  `)
}
module.exports = { normalize, fields, inspect, fill, write, prompt }
