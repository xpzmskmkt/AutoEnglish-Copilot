'use strict'
const fs=require('node:fs')
const path=require('node:path')
const {createHash}=require('node:crypto')
const {spawn}=require('node:child_process')
const api='https://api.github.com/repos/xpzmskmkt/AutoEnglish-Copilot/releases/latest'
const prefix='https://github.com/xpzmskmkt/AutoEnglish-Copilot/releases/download/'
const version=/^(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})$/
function newer(tag,current){
  if(typeof tag!=='string'||!tag.startsWith('v')||!version.test(tag.slice(1))||!version.test(current))return false
  const a=tag.slice(1).split('.').map(Number),b=current.split('.').map(Number)
  for(let i=0;i<3;i++)if(a[i]!==b[i])return a[i]>b[i]
  return false
}
async function download(current,request=fetch){
  const res=await request(api,{redirect:'error',signal:AbortSignal.timeout(15000)})
  if(!res.ok)throw Error('metadata')
  const r=await res.json(),tag=r.tag_name
  if(r.draft||r.prerelease||typeof tag!=='string'||!tag.startsWith('v')||!version.test(tag.slice(1)))throw Error('tag')
  if(!newer(tag,current))return null
  const name='AutoEnglish-Copilot-'+tag+'-win64.zip'
  const asset=r.assets.find(x=>x.name===name)
  if(!asset||asset.browser_download_url!==prefix+tag+'/'+name||!/^sha256:[a-f0-9]{64}$/.test(asset.digest)||
     !Number.isSafeInteger(asset.size)||asset.size<1||asset.size>160*1024*1024)throw Error('asset')
  const zip=await request(asset.browser_download_url,{signal:AbortSignal.timeout(180000)})
  if(!zip.ok)throw Error('download')
  const chunks=[]
  let size=0
  for await(const chunk of zip.body){
    size+=chunk.length
    if(size>asset.size)throw Error('size')
    chunks.push(chunk)
  }
  const bytes=Buffer.concat(chunks)
  const hash=createHash('sha256').update(bytes).digest('hex')
  if(size!==asset.size||'sha256:'+hash!==asset.digest)throw Error('digest')
  return {bytes,hash,tag}
}
// The installer is embedded in the current executable, never supplied by the archive.
const installer=String.raw`
$ErrorActionPreference='Stop'
$root=$env:AEC_ROOT
$stage=$env:AEC_STAGE
$old=Join-Path $stage 'previous'
$fresh=Join-Path $stage 'new'
$zip=Join-Path $stage 'update.zip'
$files=@('LICENSE','QUICKSTART.md','THIRD-PARTY-NOTICES.txt','build-manifest.json','AutoEnglish-cli.exe','AutoEnglish-tray.exe','AutoEnglish.exe')
$applied=@()
try {
  Add-Type -AssemblyName System.IO.Compression
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  [IO.Directory]::CreateDirectory($old)|Out-Null
  [IO.Directory]::CreateDirectory($fresh)|Out-Null
  $stream=[IO.File]::OpenRead($zip)
  try {
    if((Get-FileHash -InputStream $stream -Algorithm SHA256).Hash -ne $env:AEC_HASH){throw 'hash'}
    $stream.Position=0
    $archive=[IO.Compression.ZipArchive]::new($stream)
    try {
      if($archive.Entries.Count -ne $files.Count){throw 'layout'}
      foreach($name in $files){
        $e=$archive.GetEntry($name)
        if(!$e -or $e.Length -gt 200MB -or !$e.Length){throw 'entry'}
        [IO.Compression.ZipFileExtensions]::ExtractToFile($e,(Join-Path $fresh $name))
        $dest=Join-Path $root $name
        if((Get-Item -LiteralPath $dest).Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'link'}
        [IO.File]::Copy($dest,(Join-Path $old $name))
      }
    } finally {$archive.Dispose()}
  } finally {$stream.Dispose()}
  $manifest=Get-Content -LiteralPath (Join-Path $fresh 'build-manifest.json') -Raw|ConvertFrom-Json
  foreach($name in $files){
    if($name.EndsWith('.exe') -and (Get-FileHash -LiteralPath (Join-Path $fresh $name)).Hash -ne $manifest.outputs.$name){throw 'binary'}
  }
  $parent=Get-Process -Id ([int]$env:AEC_PID)
  [IO.File]::WriteAllText((Join-Path $stage 'ready'),'ok')
  if(!$parent.WaitForExit(60000)){throw 'timeout'}
  if(!(Test-Path -LiteralPath (Join-Path $stage 'confirmed'))){throw 'cancelled'}
  foreach($name in $files){
    $dest=Join-Path $root $name
    for($i=0;;$i++){
      try{[IO.File]::Replace((Join-Path $fresh $name),$dest,(Join-Path $stage ($name+'.bak')));break}
      catch{if($i -ge 20){throw};Start-Sleep -Milliseconds 250}
    }
    $applied+= $name
  }
  Start-Process -FilePath (Join-Path $root 'AutoEnglish.exe') -WorkingDirectory $root
  try {
    [IO.File]::Delete($zip)
    foreach($name in $files){[IO.File]::Delete((Join-Path $stage ($name+'.bak')))}
  } catch {}
} catch {
  foreach($name in $applied){[IO.File]::Copy((Join-Path $old $name),(Join-Path $root $name),$true)}
  if($applied.Count){Start-Process -FilePath (Join-Path $root 'AutoEnglish.exe') -WorkingDirectory $root}
  [IO.File]::WriteAllText((Join-Path $stage 'failed'),'failed')
  exit 1
}
`
async function install(root,update){
  const stage=fs.mkdtempSync(path.join(root,'.aec-update-'))
  fs.writeFileSync(path.join(stage,'update.zip'),update.bytes,{flag:'wx'})
  await new Promise((resolve,reject)=>{
    const child=spawn(require('./vault').shell,['-NoProfile','-NonInteractive','-Command',
      "Start-Process -FilePath (Join-Path $PSHOME 'powershell.exe') -WindowStyle Hidden -ArgumentList @('-NoProfile','-NonInteractive','-EncodedCommand',$env:AEC_SCRIPT)"],{
      cwd:root,windowsHide:true,detached:false,stdio:'ignore',
      env:{...Object.fromEntries(Object.entries(process.env).filter(([k])=>k.toLowerCase()!=='psmodulepath')),
        PSModulePath:path.join(path.dirname(require('./vault').shell),'Modules'),AEC_SCRIPT:Buffer.from(installer,'utf16le').toString('base64'),AEC_ROOT:root,AEC_STAGE:stage,AEC_HASH:update.hash,AEC_PID:String(process.pid)}
    })
    const stop=()=>{clearInterval(timer);reject(Error('installer'))}
    const start=Date.now()
    const timer=setInterval(()=>{
      if(fs.existsSync(path.join(stage,'ready'))){
        clearInterval(timer)
        try{fs.writeFileSync(path.join(stage,'confirmed'),'ok')}catch{return stop()}
        child.unref()
        resolve()
      }else if(fs.existsSync(path.join(stage,'failed'))||Date.now()-start>60000)stop()
    },150)
    child.once('error',stop)
    child.once('exit',code=>{if(code)stop()})
  })
}
module.exports={newer,download,install,installer}
