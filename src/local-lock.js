'use strict'
const {performance}=require('node:perf_hooks')
const pause=new Int32Array(new SharedArrayBuffer(4))
function retry(fn,attempts=6){
  for(let n=0;;n++){
    try{return fn()}catch(e){
      if(n>=attempts||!['EPERM','EACCES','EBUSY','ENOTEMPTY'].includes(e.code))throw e
      Atomics.wait(pause,0,0,10*(n+1))
    }
  }
}
// Use SQLite only for its OS file lock. No schema or user data. Never
// unlink the shared guard. Windows releases the handle on process death.
function busy(e){return [5,6].includes(e.errcode & 255)}
function acquire(file,timeout=6000){
  const {DatabaseSync}=process.getBuiltinModule('node:sqlite')
  for(let i=0;;i++){
    let db
    try{
      db=new DatabaseSync(file+'.guard')
      db.exec('PRAGMA busy_timeout='+Math.max(0,Math.trunc(timeout)))
      db.exec('BEGIN EXCLUSIVE')
      return db
    }catch(e){
      db?.close()
      if(i>=3||![10,14].includes(e.errcode & 255))throw e
      Atomics.wait(pause,0,0,25*(i+1))
    }
  }
}
function locked(file,operation,timeout=6000){
  if(require('node:util').types.isAsyncFunction(operation))throw TypeError('锁操作必须同步')
  const db=acquire(file,timeout)
  try{
    const result=operation()
    if(typeof result?.then==='function')throw TypeError('锁操作必须同步')
    return result
  }finally{db.close()}
}
async function queued(file,operation){
  if(require('node:util').types.isAsyncFunction(operation))throw TypeError('锁操作必须同步')
  const deadline=performance.now()+12000
  for(;;){
    let entered=false
    try{return locked(file,()=>{entered=true;return operation()},0)}
    catch(e){
      if(entered||!busy(e)||performance.now()>=deadline)throw e
      await new Promise(resolve=>setTimeout(resolve,50+Math.floor(Math.random()*60)))
    }
  }
}
module.exports={locked,acquire,busy,retry,queued}
