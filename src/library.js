'use strict'
const bank=require('./bank')

function unitValue(value){
  if(typeof value==='number'&&Number.isSafeInteger(value)&&value>=0)return value
  if(typeof value!=='string'||!/^\d+$/.test(value.trim())||!Number.isSafeInteger(Number(value)))return ''
  return String(Number(value))
}
function query(entries,external,options={},courseId){
  const {q,unit,filter,page,current}=options||{}
  const needle=typeof q==='string'?q.trim().toLowerCase():''
  const groups=new Map(),units=new Set(),records=[]
  for(const [list,extra] of [[entries,false],[external,true]]){
    for(const e of list){
      if(current===true&&(courseId==null||courseId===''||e.courseId==null||String(e.courseId)!==String(courseId)))continue
      const id=bank.idOf(e)
      if(!groups.has(id))groups.set(id,new Set())
      groups.get(id).add(bank.answerKey(e))
      if(unitValue(e.unit)!=='')units.add(Number(e.unit))
      records.push({e,id,manual:extra||e.origin==='manual'||e.origin==='import'})
    }
  }
  const unitFilter=unit==null||unit===''?null:String(unitValue(unit))
  const matches=[]
  for(const {e,id,manual} of records){
    const legacy=e.courseId==null||e.courseId==='', conflict=groups.get(id).size>1
    if(unitFilter!==null&&(unitFilter===''||String(unitValue(e.unit))!==unitFilter))continue
    if(filter==='manual'&&!manual||filter==='auto'&&manual||
       filter==='legacy'&&!legacy||filter==='conflict'&&!conflict)continue
    if(needle&&![e.prompt,e.answer].some(v=>v?.toLowerCase().includes(needle)))continue
    matches.push({prompt:e.prompt||'',answer:e.answer,unit:unitValue(e.unit),section:e.section||'',
      idx:e.idx||'',manual,legacy,conflict})
  }
  const pages=Math.max(1,Math.ceil(matches.length/20))
  const index=Number.isInteger(page)?Math.max(1,Math.min(page,pages)):1
  return {total:records.length,matched:matches.length,units:[...units].sort((a,b)=>a-b),
    conflicts:[...groups.values()].filter(g=>g.size>1).length,
    page:index,pages,rows:matches.slice((index-1)*20,index*20)}
}
module.exports={query}
