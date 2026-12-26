'use strict'
const pages=`
<div id="library" class="page" hidden>
  <div class="lib-stats" id="libStats" role="status"></div>
  <p class="lib-meta">只读浏览本机答案库。展开题目查看答案。冲突表示同一位置和题干存在多个不同答案，请自行核对。</p>
  <form class="lib-tools" id="libTools">
    <input id="libSearch" type="search" placeholder="搜索题干或答案" maxlength="200" aria-label="搜索题干或答案" autocomplete="off">
    <select id="libScope" aria-label="课程范围"><option value="">全部本地资料</option><option value="current">仅当前课程</option></select>
    <select id="libUnit" aria-label="单元"><option value="">全部单元</option></select>
    <select id="libFilter" aria-label="来源或状态"><option value="">全部记录</option><option value="manual">人工与导入</option><option value="auto">自动采集</option><option value="legacy">未标注课程</option><option value="conflict">答案冲突</option></select>
    <button class="btn btn-primary" type="submit">搜索</button>
    <button class="btn" type="button" id="libClear">重置筛选</button>
  </form>
  <div id="libList"></div>
  <div class="lib-foot" id="libFoot" hidden>
    <button class="btn" id="libPrev">上一页</button><span id="libPage"></span><button class="btn" id="libNext">下一页</button>
  </div>
</div>
<div id="about" class="page" hidden>
  <section class="lib-card"><h2>AutoEnglish Copilot <span id="aboutVersion"></span></h2>
    <p>for WE Learn · Windows x64 · 正式版</p>
    <p>本项目基于原有的AutoLearn v2.2进行重构开发</p>
    <p>项目负责人及主要开发者　@xpzmskmkt</p>
    <p>AI 辅助开发与审核　GPT-6.3 Astra、Claude Fable 5.2、Gemini Neon&amp;Carbon、DeepSeek v4.1flash1214</p>
    <p class="lib-meta">项目负责人负责开发决策与版本发布。</p>
  </section>
  <section class="lib-card"><h3>隐私与联网</h3>
    <p>资料库搜索在本机完成。新写入的题库、配置和学习记录加密保存，旧文件和浏览器资料除外。无遥测，不自动检查更新。</p>
    <p>登录与学习会连接课程平台。AI 默认关闭。手动发送或授权自动调用时，题干和选项会发给所选服务商，并用对应密钥认证，可能产生费用。</p>
  </section>
  <section class="lib-card"><h3>版本与反馈</h3>
    <p>仅点击更新时检查 GitHub，发现新版本后自动下载、校验并重启。</p>
    <button class="btn btn-primary" id="updateApp">一键更新</button>
    <p role="status" id="updateStatus"></p>
    <p>反馈前请移除账号、密钥、题库内容及个人路径。</p>
    <div class="lib-links">
      <a href="https://github.com/xpzmskmkt/AutoEnglish-Copilot/releases" target="_blank" rel="noopener noreferrer">查看发布版本</a>
      <a href="https://github.com/xpzmskmkt/AutoEnglish-Copilot/issues" target="_blank" rel="noopener noreferrer">反馈问题</a>
      <a href="https://github.com/xpzmskmkt/AutoEnglish-Copilot" target="_blank" rel="noopener noreferrer">项目主页</a>
    </div>
    <p class="lib-meta">GPL-3.0-only · 不提供任何担保。许可及第三方声明见随包文件 LICENSE 和 THIRD-PARTY-NOTICES.txt。</p>
  </section>
</div>`

const installLibrary=`function installLibrary($,post){
  $('updateApp').onclick=async()=>{
    const button=$('updateApp'),status=$('updateStatus')
    button.disabled=true
    status.textContent='正在检查并下载更新…'
    try{
      const result=await post('/api/update',{})
      status.textContent=result.message||result.error||'更新失败'
    }catch{status.textContent='连接中断，请检查程序是否已重启。'}
    finally{button.disabled=false}
  }
  $('aboutVersion').textContent=$('ver').textContent
  const list=$('libList'),stats=$('libStats'),unit=$('libUnit')
  let seq=0,page=1
  function clear(){
    seq++
    list.replaceChildren()
    $('libFoot').hidden=true
    stats.textContent=''
  }
  function add(parent,tag,text,style){
    const node=document.createElement(tag)
    node.textContent=text
    if(style)node.className=style
    parent.appendChild(node)
    return node
  }
  async function load(index=1){
    clear()
    const ticket=seq
    stats.textContent='正在读取本机资料…'
    const current=$('libScope').value==='current'
    let result
    try{result=await post('/api/library',{page:index,current,q:$('libSearch').value,
      filter:$('libFilter').value,unit:unit.value})}catch{result=null}
    if(ticket!==seq)return
    if(!result?.ok){stats.textContent=result?.error||'读取失败，请重试。若仍失败，请检查文件格式或 Windows 用户权限。';return}
    const selected=unit.value
    unit.replaceChildren(new Option('全部单元',''))
    for(const n of result.units)unit.add(new Option('单元 '+n,String(n)))
    if(selected&&!result.units.includes(Number(selected)))return load()
    unit.value=selected
    page=result.page
    stats.textContent='范围内 '+result.total+' 条 · 冲突 '+result.conflicts+' 组 · 符合筛选 '+result.matched+' 条'
    if(!result.total)add(list,'p',current?'当前课程暂无资料。可切换到全部本地资料。':'资料库还是空的。已有旧版资料可在「数据管理」中迁移。')
    else if(!result.matched)add(list,'p','没有匹配的记录，请更换关键词或重置筛选。')
    for(const row of result.rows){
      const card=add(list,'details','','lib-card')
      const title=add(card,'summary',row.prompt||'按题号记录')
      add(title,'span',[row.unit!==''&&'单元 '+row.unit,row.section,row.idx&&'第 '+row.idx+' 题',
        row.manual?'人工与导入':'自动采集',row.legacy&&'未标注课程',row.conflict&&'答案冲突'].filter(Boolean).join(' · '),'lib-meta')
      add(card,'div',row.answer,'lib-answer')
    }
    $('libFoot').hidden=result.pages<=1
    $('libPage').textContent=page+' / '+result.pages
    $('libPrev').disabled=page<=1
    $('libNext').disabled=page>=result.pages
    document.querySelector('main').scrollTop=0
  }
  $('libTools').onsubmit=e=>{e.preventDefault();load()}
  $('libScope').onchange=()=>{unit.value='';load()}
  unit.onchange=$('libFilter').onchange=()=>load()
  $('libClear').onclick=()=>{$('libTools').reset();load()}
  $('libPrev').onclick=()=>load(page-1)
  $('libNext').onclick=()=>load(page+1)
  return id=>{
    if(id==='library')load()
    else clear()
  }
}`
module.exports={pages,installLibrary}
