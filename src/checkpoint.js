// A checkpoint records uncertainty. It never grants completion.
const fs = require('./vault').io;
const {randomUUID} = require('node:crypto')
const {dataFile, scope} = require('./config')
const {acquire,busy,retry}=require('./local-lock')
const leases=new Map()
const file = () => dataFile('checkpoint.json')
function read() {
  let raw
  try { raw=retry(()=>fs.readFileSync(file(),'utf8')) }
  catch(e){ if(e.code==='ENOENT') return null; throw e }
  return parseRecord(raw)
}
function parseRecord(raw){
  const invalid=()=>Error('中断记录无法识别，请保留文件并检查课程')
  let v
  try{v=JSON.parse(raw)}catch{throw invalid()}
  if(!v || v.scope!==scope() || typeof v.sco!=='string' || !v.sco.trim() ||
      typeof v.id!=='string' || !v.id.trim() || !Array.isArray(v.units) ||
      !v.units.every(n=>Number.isSafeInteger(n)&&n>0) ||
      (v.guarded!==undefined&&typeof v.guarded!=='boolean'))throw invalid()
  if(!Number.isSafeInteger(v.pid)||v.pid<=0||v.pid>0x7fffffff)
    throw Error('中断记录缺少有效进程标识，请保留文件并核对旧版任务')
  return v
}
function begin(item,units) {
  const dest=file()
  const conflict=()=>Object.assign(Error('已有中断记录或其他实例正在处理，请先核对任务'),{code:'EEXIST'})
  if(leases.has(dest))throw conflict()
  const raw=JSON.stringify({scope:scope(),id:randomUUID(),pid:process.pid,guarded:true,
    sco:item?.sco,name:item?.name,units,at:new Date().toISOString()})
  const {id}=parseRecord(raw)
  let db
  try{db=acquire(dest,0)}catch(e){if(busy(e))throw conflict();throw e}
  try{
    beginLocked(dest,raw)
    leases.set(dest,{db,id})
    return id
  }catch(e){db.close();if(e.code==='EEXIST')throw conflict();throw e}
}
function beginLocked(dest,raw) {
  const tmp=dest+'.'+randomUUID()+'.tmp'
  try {
    fs.writeFileSync(tmp,raw,{flag:'wx',flush:true})
    try { retry(()=>fs.linkSync(tmp,dest)) }
    catch(e) {
      if(!['EISDIR','EPERM','ENOSYS','ENOTSUP','EOPNOTSUPP'].includes(e.code)) throw e
      retry(()=>fs.copyFileSync(tmp,dest,fs.constants.COPYFILE_EXCL))
    }
  }
  finally { retry(()=>fs.rmSync(tmp,{force:true})) }
}
function finish(sco,id) {
  const dest=file(),owner=leases.get(dest)
  if(owner&&owner.id!==id)return false
  let db
  try{db=owner?.db??acquire(dest,0)}
  catch(e){if(busy(e))return false;throw e}
  let done=false
  try{
    done=finishLocked(sco,id)
    return done
  }finally{
    if(!owner||done){
      leases.delete(dest)
      db.close()
    }
  }
}
function finishLocked(sco,id){
  const v=read()
  if(!v || v.sco!==sco || id!==v.id) return false
  // Legacy writers predate guard files. Never clear a possibly live writer.
  if(v.guarded!==true){
    try{process.kill(v.pid,0);return false}
    catch(e){if(e.code!=='ESRCH')throw Error('无法确认旧版进程已退出，请退出旧版后重试')}
  }
  try{retry(()=>fs.unlinkSync(file()))}catch(e){if(e.code==='ENOENT')return false;throw e}
  return true
}
function release(id){
  if(!id)return
  for(const [dest,owner] of leases){
    if(owner.id!==id)continue
    leases.delete(dest)
    owner.db.close()
    return
  }
}
module.exports={read,begin,finish,release}
