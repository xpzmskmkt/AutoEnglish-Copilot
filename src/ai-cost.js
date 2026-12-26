'use strict'
// Rates are per provider. Ledger amounts stay in the original currency.
function estimate(usage,id){
  const [input,hit,output]=require('./providers').provider(id).rates
  const {prompt_tokens:p,completion_tokens:c,prompt_cache_hit_tokens:h=0}=usage||{}
  if(![p,c,h].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1e9)||h>p)return null
  return ((p-h)*input+h*hit+c*output)/1e8
}
function empty(){
  return {manual:0,automatic:0,known:0,input:0,output:0,units:0}
}
function reserve(old,date,spent,automatic){
  const today=old?.date===date&&old.today||empty()
  const total=old?.total||empty()
  for(const row of [today,total])row[automatic?'automatic':'manual']++
  return {date,spent,today,total}
}
function settle(state,date,usage,id){
  const amount=estimate(usage,id)
  if(amount===null)return
  for(const row of state.date===date?[state.today,state.total]:[state.total]){
    row.known++
    row.input+=usage.prompt_tokens
    row.output+=usage.completion_tokens
    row.units+=Math.round(amount*1e8)
  }
}
function dailyLimit(state){
  const limit=state?.limit===undefined?500:state.limit
  if(!Number.isSafeInteger(limit)||limit<2)throw Error('Invalid budget')
  return limit
}
module.exports={dailyLimit,estimate,reserve,settle,empty}
