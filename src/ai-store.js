'use strict'
const fs=require('node:fs')
const path=require('node:path')
const {randomUUID}=require('node:crypto')
const {retry,queued}=require('./local-lock')
const vault=require('./vault')
const {empty,dailyLimit}=require('./ai-cost')
const {normalize,beijing:day}=require('./ledger-date')
function store(root,id){
  const {prefix}=require('./providers').provider(id)
  const secret=path.join(root,prefix+'-key.bin')
  const budget=path.join(root,prefix+'-budget.bin')
  function read(file){
    let bytes
    try{bytes=retry(()=>fs.readFileSync(file))}
    catch(e){if(e.code==='ENOENT')return null;throw e}
    const state=JSON.parse(vault.open(bytes).toString())
    if(file===budget)state.date=normalize(state.date)
    return state
  }
  function write(file,value){
    const tmp=file+'.'+randomUUID()
    const bytes=vault.seal(Buffer.from(JSON.stringify(value)))
    try{
      fs.writeFileSync(tmp,bytes,{flag:'wx',flush:true})
      retry(()=>fs.renameSync(tmp,file))
    }finally{retry(()=>fs.rmSync(tmp,{force:true}))}
  }
  function key(){
    const value=read(secret)
    if(value!==null&&(typeof value!=='string'||!valid(value)))throw Error()
    return value
  }
  function valid(value){return /^[A-Za-z0-9_-]{12,200}$/.test(value)}
  function status(){
    const result={ok:true,saved:false}
    try{result.saved=!!key()}catch{result.locked=true}
    try{
      const state=read(budget)
      const today=day()
      if(state&&(!Number.isInteger(state.spent)||state.spent<0||state.date>today||!/^\d{4}-\d\d-\d\d$/.test(state.date)))throw Error()
      const same=state?.date===today
      result.stats={limit:dailyLimit(state),spent:same?state.spent:0,today:same&&state.today||empty(),total:state?.total||empty()}
    }catch{result.stats=null}
    return result
  }
  function manage(name,body){
    try{
      if(name==='ai-limit'){
        const limit=dailyLimit({limit:body?.limit??null})
        const state=read(budget)??{date:day(),spent:0}
        write(budget,{...state,limit})
      }else if(name==='ai-save'){
        const value=typeof body?.key==='string'?body.key.trim():''
        if(!valid(value))return {ok:false,error:'请检查 API Key 格式'}
        write(secret,value)
      }else if(name==='ai-delete')fs.rmSync(secret,{force:true})
      return status()
    }catch{return {ok:false,error:name==='ai-limit'?'预算保存失败，请核对金额及目录权限':'密钥操作失败，请检查 Windows 用户和目录权限'}}
  }
  return {manage,lock:fn=>queued(budget,fn),resolve(value,saved){
      if(value!=null&&typeof value!=='string')throw Error()
      return value?.trim()||(saved===true?key():undefined)
    },
    load:()=>read(budget),save:data=>write(budget,data),day}
}
module.exports={store,local:id=>store(require('./config').ROOT,id)}
