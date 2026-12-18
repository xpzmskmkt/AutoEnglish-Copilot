// Native fs always returns ciphertext. vault.enable only toggles vault.io writes.
const fs=require('node:fs')
const path=require('node:path')
const {randomUUID,createHash}=require('node:crypto')
const vault=require('./vault')
const {ROOT}=require('./config')
const {courseKey}=require('./workspace')
const {validate}=require('./legacy-validate')
const globalFiles=['answers.json','answers-manual.json','day-tally.json','legacy-bank-course.json']
const courseFiles=['done.json','pending.json','harvest.json','status-rows.json']
const fields='courseId classId bookVersion units settleSeconds dwellSeconds passiveDwellSeconds sessionMinutes playbackRate answerMode naturalMode naturalMinSec naturalMaxSec humanize answerDelayMinSec answerDelayMaxSec maxItemsPerDay stopAtPercent logKeepDays closeBrowserOnExit'.split(' ')
function config(value){
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('旧版配置异常')
  const output={}
  for(const k of fields){
    const v=value[k]
    if(k==='units'){
      if(v==null)continue
      if(Array.isArray(v)&&v.every(n=>Number.isSafeInteger(n)&&n>0))output[k]=v
      else throw Error('配置字段无效 '+k)
      continue
    }
    if(v==null)continue
    if(['string','boolean','number'].includes(typeof v))output[k]=v
    else throw Error('配置字段无效 '+k)
  }
  return output
}
function check(root,rel){
  let p=root
  for(const part of rel.split('/')){
    p=path.join(p,part)
    if(fs.lstatSync(p,{throwIfNoEntry:false})?.isSymbolicLink())throw Error('不支持目录联接或符号链接')
  }
  return p
}
function allowed(file){
  if(typeof file!=='string')return false
  const parts=file.split('/')
  return file==='config.json'||globalFiles.some(f=>file==='data/'+f)||
    (parts.length===4&&parts[0]==='data'&&parts[1]==='courses'&&/^[a-f0-9]{32}$/.test(parts[2])&&courseFiles.includes(parts[3]))
}
function realRoot(){
  const tail=[]
  let cur=path.resolve(ROOT)
  while(!fs.lstatSync(cur,{throwIfNoEntry:false})){
    const parent=path.dirname(cur)
    if(parent===cur)throw Error('迁移目标磁盘或共享目录不可用')
    tail.unshift(path.basename(cur))
    cur=parent
  }
  try{return path.join(fs.realpathSync(cur),...tail)}
  catch(e){
    if(e.code==='ENOENT')throw Error('迁移目标目录或链接指向的位置不存在')
    throw e
  }
}
function preview(input,restore=false){
  if(!input||!path.isAbsolute(input)||!(/^[A-Za-z]:[\\/]/.test(input)))throw Error('请选择本地绝对路径')
  const source=fs.realpathSync(input)
  const entries=[],seen=new Set()
  let total=0
  function add(file,value){
    if(!allowed(file)||seen.has(file))throw Error('目标文件重复或不受支持')
    seen.add(file)
    const name=path.basename(file)
    const data=file==='config.json'?config(value):validate(name,value)
    if(name==='answers.json'||name==='answers-manual.json'){
      const list=Array.isArray(data)?data:data.entries
      if(list.some(e=>!require('./bank').valid(e)||e.courseid!=null||e.bookversion!=null))
        throw Error('旧版题库字段与当前版本不兼容，已停止迁移')
    }
    if(name==='harvest.json')require('./harvest-history').validateHarvestHistory(data)
    if(fs.existsSync(check(ROOT,file)))throw Error('目标已有 '+name+'，请使用全新解压目录')
    entries.push({file,data})
  }
  if(restore){
    const st=fs.statSync(source)
    if(!st.isFile())throw Error('请选择有效的备份文件')
    if(st.size>140*1024*1024)throw Error('备份过大')
    const raw=vault.open(fs.readFileSync(source))
    let doc
    try{doc=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw))}
    catch{throw Error('备份文件损坏或无法解析')}
    if(!doc||typeof doc!=='object'||Array.isArray(doc)||doc.version!==1||!Array.isArray(doc.entries))
      throw Error('不是迁移备份')
    for(const row of doc.entries){
      if(!row||typeof row!=='object'||Array.isArray(row)||typeof row.file!=='string'||!Object.hasOwn(row,'data'))
        throw Error('备份数据结构异常')
      add(row.file,row.data)
    }
  }else{
    const root=realRoot()
    if(!fs.statSync(source).isDirectory()||!path.relative(source,root)||!path.relative(root,source))throw Error('请选择独立旧版目录')
    const nested=(a,b)=>{const rel=path.relative(a,b);return !path.isAbsolute(rel)&&rel.split(path.sep)[0]!=='..'}
    if(nested(source,root)||nested(root,source))throw Error('新旧目录不能相互包含')
    function load(file){
      const p=check(source,file)
      if(!fs.existsSync(p))return
      const st=fs.statSync(p)
      if(!st.isFile()||(total+=st.size)>64*1024*1024)throw Error('文件异常或合计超过64 MiB')
      try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(fs.readFileSync(p)))}
      catch{throw Error(path.basename(p)+' 无法解析，请检查旧版文件')}
    }
    const settings=load('config.json')
    if(settings!==undefined)add('config.json',settings)
    for(const f of globalFiles){
      const rel='data/'+f,v=load(rel)
      if(v!==undefined)add(rel,v)
    }
    function course(prefix,key){
      for(const f of courseFiles){
        const v=load(prefix+f)
        if(v==null)continue
        if(!key)throw Error('旧记录缺少课程标识，无法安全归档')
        if(f==='status-rows.json'&&prefix==='data/'){
          if(!Array.isArray(v)||v.some(r=>!r||typeof r!=='object'||Array.isArray(r)))
            throw Error('旧版状态记录格式异常')
          validate(f,v)
          for(const r of v){
            if(r.courseId!=null&&!['string','number'].includes(typeof r.courseId))
              throw Error('旧版状态记录格式异常')
            if(r.courseId!=null&&String(r.courseId)!==String(settings.courseId))throw Error('课程归属冲突')
            r.courseId=String(settings.courseId)
          }
        }
        add('data/courses/'+key+'/'+f,v)
      }
    }
    course('data/',settings?.courseId?courseKey(settings):null)
    const folder=check(source,'data/courses')
    if(fs.existsSync(folder))for(const k of fs.readdirSync(folder).sort()){
      if(/^[a-f0-9]{32}$/.test(k))course('data/courses/'+k+'/',k)
    }
  }
  if(!entries.length)throw Error('没有可迁移的旧版数据')
  const bytes=Buffer.from(JSON.stringify({version:1,entries}))
  return {source,restore,entries,bytes,hash:createHash('sha256').update(bytes).digest('hex')}
}
function apply(plan){
  const current=preview(plan.source,plan.restore)
  if(current.hash!==plan.hash)throw Error('来源已变化，请重新预览')
  const folder=check(ROOT,'backups')
  fs.mkdirSync(folder,{recursive:true})
  const name='migration-'+randomUUID()+'.albackup'
  const backup=path.join(folder,name)
  fs.writeFileSync(backup,vault.seal(current.bytes),{flag:'wx',flush:true})
  if(!vault.open(fs.readFileSync(backup)).equals(current.bytes))throw Error('备份回读失败')
  const written=[]
  try{
    for(const {file,data} of current.entries){
      const p=check(ROOT,file)
      fs.mkdirSync(path.dirname(p),{recursive:true})
      const plain=JSON.stringify(data),bytes=vault.seal(plain)
      const tmp=p+'.'+randomUUID()+'.tmp'
      fs.writeFileSync(tmp,bytes,{flag:'wx',flush:true})
      try{fs.linkSync(tmp,p);written.push({p,bytes})}finally{fs.unlinkSync(tmp)}
      if(vault.open(fs.readFileSync(p)).toString()!==plain)throw Error('迁移回读失败')
    }
  }catch(e){
    for(const {p,bytes} of written.reverse()){
      try{if(fs.readFileSync(p).equals(bytes))fs.unlinkSync(p)}catch{}
    }
    throw Error('迁移失败，请检查备份与目标目录。请使用支持硬链接的本地磁盘。',{cause:e})
  }
  return name
}
module.exports={preview,apply}

