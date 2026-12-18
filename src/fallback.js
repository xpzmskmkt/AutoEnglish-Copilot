'use strict'
const abort = require('./abort')
const { parseReply } = require('./validator')

// Scope credentials, negative results and duplicate suppression to one batch.
function createFallback(key, ask = require('./flash').ask, report = () => {}, id) {
  const service=require('./providers').provider(id)
  if (typeof key !== 'string' || !/^[A-Za-z0-9_-]{12,200}$/.test(key)) return null
  const cache = new Map()
  let disabled = false
  return async function resolve(question, options = []) {
    abort.check()
    if (typeof question !== 'string' || question.trim().length < 6 ||
        !Array.isArray(options) || options.length === 1 || options.length > 30 ||
        options.some(x => typeof x !== 'string' || !x.trim())) return null
    if(new Set(options.map(s=>s.trim().toLowerCase().replace(/\s+/g,' '))).size!==options.length)return null
    if(options.some(opt=>parseReply(JSON.stringify({answer:opt}),options)===null))return null
    const text = JSON.stringify({question:question.trim(),options})
    if (Buffer.byteLength(text)>4000 || /https?:\/\/|@|[0-9]{9,}|sk-[a-z0-9_-]{10,}/i.test(text) || text.includes(key)) return null
    if (cache.has(text)) return cache.get(text)
    if (disabled) return null
    const pending = (async()=>{
      const control = new AbortController()
      const timer = setInterval(()=>{ if (abort.isStopped()) control.abort() },100)
      let result
      try {
        result = await ask({key,text,provider:service.id,consent:true,automatic:true,signal:control.signal})
      } catch { result=null } finally { clearInterval(timer) }
      abort.check()
      if (!result?.ok) {
        disabled = true
        report(service.label+' 调用失败或额度不足，本轮停止请求，未解决的题目保留待处理。')
        return null
      }
      const answer = parseReply(result.answer,options)
      report(answer ? service.label+' 已返回可用候选答案' : service.label+' 未提供可用答案，保留待处理')
      return answer
    })()
    cache.set(text,pending)
    return pending
  }
}
module.exports={createFallback}
