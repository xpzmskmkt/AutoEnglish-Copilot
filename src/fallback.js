'use strict'
const abort = require('./abort')
const { parseReply,checkReply } = require('./validator')

// Scope credentials, negative results and duplicate suppression to one batch.
function createFallback(key, ask = require('./flash').ask, report = () => {}, id) {
  const service=require('./providers').provider(id)
  if (typeof key !== 'string' || !/^[A-Za-z0-9_-]{12,200}$/.test(key)) return null
  const cache = new Map()
  let disabled = ''
  return async function resolve(question, options = [], shortAnswer=false) {
    abort.check()
    const skip=reason=>{report(service.label+' 未发送请求：'+reason);return null}
    if (typeof question !== 'string' || (shortAnswer===true ? !(/\p{L}/u.test(question)||/\d\s*[-+*/=]/.test(question)) : question.trim().length < 6) ||
        !Array.isArray(options) || options.length === 1 || options.length > 30 ||
        options.some(x => typeof x !== 'string' || !x.trim())) return skip('题干或选项不完整')
    if(new Set(options.map(s=>s.trim().toLowerCase().replace(/\s+/g,' '))).size!==options.length)return skip('选项无法唯一区分')
    if(options.some(opt=>parseReply(JSON.stringify({answer:opt}),options)===null))return skip('选项格式不支持')
    const text = JSON.stringify({question:question.trim(),options})
    if (Buffer.byteLength(text)>4000 || /https?:\/\/|@|[0-9]{9,}|sk-[a-z0-9_-]{10,}/i.test(text) || text.includes(key)) return skip('内容过长或触发隐私保护')
    if (cache.has(text)) return cache.get(text)
    if (disabled) return skip('本轮调用已暂停，'+disabled)
    const pending = (async()=>{
      report('答案缺失或不匹配，正在请求 '+service.label)
      const control = new AbortController()
      const timer = setInterval(()=>{ if (abort.isStopped()) control.abort() },100)
      let result
      try {
        result = await ask({key,text,provider:service.id,consent:true,automatic:true,signal:control.signal})
      } catch { result=null } finally { clearInterval(timer) }
      abort.check()
      if (!result?.ok) {
        const reason=typeof result?.error==='string'&&!result.error.includes(key)?result.error:'请求失败'
        if(result?.retryable===true){
          report(service.label+' '+reason+'，保留待处理，下一道不同题目仍可调用。')
          return null
        }
        disabled = reason
        report(service.label+' '+reason+'，本轮停止请求，未解决的题目保留待处理。')
        return null
      }
      const {answer,reason} = checkReply(result.answer,options)
      report(answer ? service.label+' 已返回可用候选答案' : service.label+' 未提供可用答案：'+reason+'，保留待处理')
      return answer
    })()
    cache.set(text,pending)
    return pending
  }
}
module.exports={createFallback}
