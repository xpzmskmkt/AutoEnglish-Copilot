// Browser-side field lookup shared by initial entry, retries and validation.
const fields = `
const cleanBlank = s => String(s ?? '').replace(/[\\u200b\\ufeff]/g,'').trim()
const visibleBlank = el => {
  if(el.closest('[hidden],[aria-hidden=true]'))return false
  for(let p=el;p;p=p.parentElement){
    const style=d.defaultView.getComputedStyle(p)
    if(style.display==='none'||style.visibility==='hidden'||style.visibility==='collapse')return false
  }
  return true
}
const allRoots = [...d.querySelectorAll('et-blank,span.blank')].filter(el =>
  !el.querySelector('textarea.blank') && !el.parentElement?.closest('et-blank,span.blank') && !el.closest('.key'))
const roots=allRoots.filter(visibleBlank)
const slots = roots.map(root => {
  const box = root.matches('et-blank') ? root : root.querySelector('et-blank') || root
  const ui = box.querySelector('span.blank') || root
  const selector = 'input:not([type]),input[type=text],input[type=search],textarea:not(.blank),[contenteditable]'
  const nodes = [root,...root.querySelectorAll(selector)].filter(el =>
    el.matches(selector) && (el.matches('input,textarea') || el.isContentEditable) &&
    !el.closest('.key') && visibleBlank(el) && el.getClientRects().length)
  const candidates=nodes.filter(el=>!el.matches(':disabled,[readonly]') &&
    !el.closest('[inert],[aria-disabled=true],[aria-readonly=true]'))
  const editor=candidates.find(el=>el.matches('input,textarea'))||candidates[0]
  const control=editor||nodes[0]||ui
  const editable=!!editor
  const value = () => {
    if (control.matches('input,textarea')) return cleanBlank(control.value)
    const copy = control.cloneNode(true)
    if(!editor){
      copy.querySelectorAll('.index,.number,.option-index,.optionsPicker,[role=listbox]').forEach(n=>n.remove())
    }
    copy.querySelectorAll('.key,script,style,[hidden],.placeholder,[aria-hidden=true]').forEach(el => el.remove())
    const text=cleanBlank(copy.textContent)
    if(!editor && (/^(?:请选择|点击选择|选择|select|choose|select an option|please select|_+|…+)[.…]*$/i.test(text) ||
       (control.hasAttribute('placeholder')&&text===control.getAttribute('placeholder'))))return ''
    return text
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
      if(!sel)return 'focus-changed'
      sel.removeAllRanges()
      sel.addRange(range)
      if(!d.execCommand('insertText',false,text)&&!slot.value())return 'input-rejected'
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
      const local=allRoots.filter(el=>block.contains(el))
      const copy=block.cloneNode(true)
      const nodes=[...copy.querySelectorAll('et-blank,span.blank')].filter(el=>
        !el.querySelector('textarea.blank') && !el.parentElement?.closest('et-blank,span.blank')&&!el.closest('.key'))
      if(nodes.length!==local.length)return ''
      nodes.forEach((el,i)=>el.replaceWith(local[i]===target?' [TARGET] ':' ___ '))
      copy.querySelectorAll('.key,script,style,textarea,input,select,.optionsPicker,et-options,[contenteditable],button,[hidden],.answer').forEach(el=>el.remove())
      const text=copy.textContent.replace(/\\s+/g,' ').trim()
      if(!text.includes('[TARGET]')||text.length>1200)continue
      if(text.replace(/\\[TARGET\\]|_/g,'').trim().length>=3)return 'Fill [TARGET] only: '+text
    }
    return ''
  `)
}
// Compose with FRAME. A fixed-position menu may have no offsetParent.
const picker = `
const visibleOption=e=>e.getClientRects().length&&!e.closest('[hidden],[aria-hidden=true]')&&d.defaultView.getComputedStyle(e).visibility==='visible'
const panels=[...d.querySelectorAll('.optionsPicker,[role=listbox],.options-picker')].filter(visibleOption)
const menus=panels.filter(el=>!panels.some(parent=>parent!==el&&parent.contains(el)))
const menu=menus.length===1?menus[0]:null
const entries=root=>{
  const list=[...root.querySelectorAll('li,button,[role=option],.option-item')].filter(visibleOption)
  return (list.length?list:[...root.querySelectorAll('*')].filter(e=>!e.children.length&&visibleOption(e)))
    .filter(e=>e.textContent.trim()&&!e.closest('[disabled],[aria-disabled=true]')&&!list.some(parent=>parent!==e&&parent.contains(e)))
}
const optionLabel=e=>{
  const copy=e.cloneNode(true)
  copy.querySelectorAll('.key,.index,.number,.option-index,[hidden],[aria-hidden=true]').forEach(n=>n.remove())
  return copy.textContent.trim()
}
const optionText=e=>optionLabel(e).toLowerCase().split(/\\s+/).join(' ')
const optionFor=t=>{
  const matches=menu?entries(menu).filter(e=>optionText(e)===t):[]
  return matches.length===1?matches[0]:null
}
`
module.exports = { picker, normalize, fields, inspect, fill, write, prompt }
