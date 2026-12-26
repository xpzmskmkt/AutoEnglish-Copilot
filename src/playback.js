'use strict'
const speeds = Object.freeze([0.5,0.75,1,1.25,1.5,1.75,2])
const normalize = value => speeds.includes(Number(value)) ? Number(value) : 1
function waitMs(seconds,rate){
  return Number.isFinite(seconds) && seconds>0 ? Math.ceil(seconds/normalize(rate)*1000)+30000 : 120000
}
async function resumeBlocked(items,read,sleep,out){
  if(!items.some(m=>m.err==='NotAllowedError'))return true
  out('浏览器阻止了自动播放，请在课程页点击播放。等待 30 秒，超时后保留待处理。')
  for(let attempt=0;attempt<30;attempt++){
    await sleep(1000)
    const current=await read()
    if(current.length!==items.length)continue
    for(const [i,m] of items.entries()){
      if(m.err==='NotAllowedError' && current[i]?.playing && Number.isFinite(current[i].dur) && current[i].dur>0)
        items[i]={dur:current[i].dur}
    }
    if(!items.some(m=>m.err==='NotAllowedError'))return true
  }
  out('媒体仍未开始播放，已保留待处理')
  return false
}
// Browser-side functions are serialized into the course frame.
async function start(d,rate){
  const media=[...d.querySelectorAll('audio,video')]
  const result=[]
  for(const m of media){
    if(!Number.isFinite(m.duration)||m.duration<=0)return null
    m.muted=true
    m.playbackRate=rate
    const dur=Math.max(1,Math.ceil(m.duration-m.currentTime))
    if(m.ended){result.push({dur});continue}
    try{await m.play();result.push({dur})}catch(e){result.push({err:e.name,dur})}
  }
  return result
}
function inspect(d){
  return [...d.querySelectorAll('audio,video')].map(m=>({
    playing:!m.paused||m.ended,ended:m.ended,
    dur:Math.max(1,Math.ceil(m.duration-m.currentTime))
  }))
}
async function monitor({js,frame,rate,sleep,out,expected=0,clock=Date.now}){
  const fail=(reason,text)=>{out('MEDIA '+text+'，未提交');return reason}
  const invoke=(fn,timeout)=>js(`(async()=>{${frame}return await (${fn})(d,${normalize(rate)})})()`,timeout)
  const read=async()=>await invoke(inspect,5000)||[]
  let ready=false
  for(let i=0;i<8;i++){
    const list=await invoke(inspect,5000)
    if(Array.isArray(list)&&list.length>=expected&&list.every(m=>Number.isFinite(m.dur))){
      if(!list.length)return null
      expected=list.length
      ready=true
      break
    }
    await sleep(1000)
  }
  if(!ready)return fail('media_load','无法读取媒体时长')
  const items=await invoke(start,20000)
  if(!Array.isArray(items)||items.length!==expected)return fail('media_load','媒体已变化或无法启动')
  if(!await resumeBlocked(items,read,sleep,out))return 'media_blocked'
  if(items.some(m=>m.err))return fail('media_error','播放器报错')
  const duration=Math.max(...items.map(m=>m.dur))
  out('MEDIA_WAIT 等待播放结束（剩余约 '+Math.ceil(duration/normalize(rate))+' 秒）')
  const deadline=clock()+waitMs(duration,rate)
  while(clock()<deadline){
    await sleep(1000)
    const current=await read()
    if(current.length!==expected)return fail('media_changed','媒体消失或数量改变')
    if(current.every(m=>m.ended===true)){out('MEDIA_DONE');return null}
  }
  return fail('media_timeout','等待超时，未确认播放结束')
}
module.exports={speeds,normalize,waitMs,resumeBlocked,start,monitor}
