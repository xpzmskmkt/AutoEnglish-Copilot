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
// Browser code must stay literal: pkg strips function source.
const selectMedia = `function selectMedia(d){
  const all=[...d.querySelectorAll('audio,video')]
  const sourced=m=>!!(m.currentSrc||m.srcObject||m.getAttribute('src')?.trim()||
    m.querySelector('source[src]')||m.dataset.src||m.dataset.url||m.error||
    Number.isFinite(m.duration)&&m.duration>0)
  const hasSource=all.some(sourced)
  return all.filter(m=>{
    if(!hasSource||sourced(m))return true
    // Ignore only hidden, empty placeholders alongside a real player.
    const style=d.defaultView.getComputedStyle(m)
    return !m.closest('[hidden]')&&style.visibility!=='hidden'&&style.display!=='none'&&
      (m.getClientRects().length>0||m.tagName==='AUDIO')
  })
}`
const start = `async function start(d,rate,expected){
  const media=(${selectMedia})(d)
  if(expected!=null&&media.length!==expected)return null
  if(media.some(m=>!Number.isFinite(m.duration)||m.duration<=0))return null
  const result=[]
  for(const m of media){
    m.muted=true
    m.playbackRate=rate
    const dur=Math.max(1,Math.ceil(m.duration-m.currentTime))
    if(m.ended){result.push({dur});continue}
    try{await m.play();result.push({dur})}catch(e){result.push({err:e.name,dur})}
  }
  return result
}`
const inspect = `function inspect(d,rate,warm){
  const all=d.querySelectorAll('audio,video')
  return (${selectMedia})(d).map(m=>{
    const valid=Number.isFinite(m.duration)&&m.duration>0
    if(!valid&&warm&&m.paused&&!m.error&&m.readyState===0&&!m.srcObject&&
       (m.getAttribute('src')?.trim()||m.querySelector('source[src]'))){
      m.preload='metadata'
      if(m.networkState===0||m.networkState===1)m.load()
    }
    return {total:all.length,code:m.error?.code||0,playing:!m.paused||m.ended,ended:m.ended,
      dur:valid?Math.max(1,Math.ceil(m.duration-m.currentTime)):null}
  })
}`
async function monitor({js,frame,rate,sleep,out,expected=0,clock=Date.now}){
  const fail=(reason,text)=>{out('MEDIA '+text+'，未提交');return reason}
  const invoke=(fn,timeout,arg=false)=>js(`(async()=>{${frame}return await (${fn})(d,${normalize(rate)},${arg})})()`,timeout)
  const read=async()=>await invoke(inspect,5000)||[]
  const until=clock()+30000
  let ready=false,last='页面未返回媒体状态'
  for(let i=0;i<31&&clock()<=until;i++){
    const list=await invoke(inspect,5000,i===0||i===10)
    if(Array.isArray(list)){
      const count=list[0]?.total??list.length
      const broken=list.find(m=>m.code)
      if(broken)return fail('media_error','播放器错误码 '+broken.code)
      const missing=list.filter(m=>!Number.isFinite(m.dur)||m.dur<=0).length
      last='检测到 '+count+' 个播放器，'+missing+' 个时长未就绪'
      if(count>=expected&&!missing){
        if(!list.length)return null
        if(count>list.length)out('MEDIA 忽略 '+(count-list.length)+' 个隐藏且无来源的空播放器')
        expected=list.length
        ready=true
        break
      }
    }
    if(i===7)out('MEDIA '+last+'，继续等待元数据')
    await sleep(1000)
  }
  if(!ready)return fail('media_load',last)
  const items=await invoke(start,20000,expected)
  if(!Array.isArray(items)||items.length!==expected)return fail('media_load','媒体已变化或无法启动')
  if(!await resumeBlocked(items,read,sleep,out))return 'media_blocked'
  if(items.some(m=>m.err))return fail('media_error','播放器报错')
  const duration=Math.max(...items.map(m=>m.dur))
  out('MEDIA_WAIT 等待播放结束（剩余约 '+Math.ceil(duration/normalize(rate))+' 秒）')
  const deadline=clock()+waitMs(duration,rate)
  while(clock()<deadline){
    await sleep(1000)
    const current=await read()
    if(current.some(m=>m.code))return fail('media_error','播放过程中出错')
    if(current.length!==expected)return fail('media_changed','媒体消失或数量改变')
    if(current.every(m=>m.ended===true)){out('MEDIA_DONE');return null}
  }
  return fail('media_timeout','等待超时，未确认播放结束')
}
module.exports={speeds,normalize,waitMs,resumeBlocked,start,monitor}
