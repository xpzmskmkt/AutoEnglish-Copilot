const fs=require('node:fs')
const crypto=require('node:crypto')
const path=require('node:path')
const {execFileSync}=require('node:child_process')
const shell=path.join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe')
const prefix=Buffer.from('AL3E1:')
const keys=new Map()
let current,active=false
function dpapi(bytes,action){
  const script="$ErrorActionPreference='Stop';Add-Type -AssemblyName System.Security;$b=[Convert]::FromBase64String([Console]::In.ReadToEnd());if($b.Length -ne "+bytes.length+"){throw 'input length'};[Console]::Write([Convert]::ToBase64String([Security.Cryptography.ProtectedData]::"+action+"($b,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)))"
  try{
    return Buffer.from(execFileSync(shell,['-NoProfile','-NonInteractive','-Command',script],{
      input:bytes.toString('base64'),windowsHide:true,timeout:15000,encoding:'utf8',stdio:['pipe','pipe','pipe']
    }),'base64')
  }catch{throw Error('Windows 用户密钥不可用，已停止读写')}
}
function seal(bytes){
  if(!current){
    const key=crypto.randomBytes(32)
    const wrap=dpapi(key,'Protect')
    if(!wrap.length||wrap.length>4096||!dpapi(wrap,'Unprotect').equals(key))
      throw Error('密钥回读校验失败，未写入')
    keys.set(wrap.toString('base64'),key)
    current={key,wrap}
  }
  const {key,wrap}=current,iv=crypto.randomBytes(12),size=Buffer.alloc(2)
  size.writeUInt16BE(wrap.length)
  const c=crypto.createCipheriv('aes-256-gcm',key,iv)
  const body=Buffer.concat([c.update(bytes),c.final()])
  return Buffer.concat([prefix,size,wrap,iv,c.getAuthTag(),body])
}
function open(b){
  if(b instanceof Uint8Array&&!Buffer.isBuffer(b))b=Buffer.from(b.buffer,b.byteOffset,b.byteLength)
  if(!Buffer.isBuffer(b)||!b.subarray(0,prefix.length).equals(prefix))throw Error('无法识别加密格式')
  if(b.length<prefix.length+2+1+28)throw Error('加密数据不完整')
  const n=b.readUInt16BE(6),off=8+n
  if(!n||n>4096||b.length<off+28)throw Error('加密数据不完整')
  const wrap=b.subarray(8,off),id=wrap.toString('base64')
  const key=keys.get(id)||dpapi(wrap,'Unprotect')
  const c=crypto.createDecipheriv('aes-256-gcm',key,b.subarray(off,off+12))
  c.setAuthTag(b.subarray(off+12,off+28))
  const result=Buffer.concat([c.update(b.subarray(off+28)),c.final()])
  keys.set(id,key)
  if(!current){const copy=Buffer.alloc(wrap.length);wrap.copy(copy);current={key,wrap:copy}}
  return result
}
function readFileSync(file,opts){
  const encoding=typeof opts==='string'?opts:opts?.encoding
  if(encoding&&encoding!=='buffer')Buffer.alloc(0).toString(encoding)
  const rawOpts=typeof opts==='string'||opts==null?undefined:typeof opts==='object'?{...opts,encoding:null}:opts
  let b=fs.readFileSync(file,rawOpts)
  if(b.subarray(0,prefix.length).equals(prefix))b=open(b)
  return encoding&&encoding!=='buffer'?b.toString(encoding):b
}
function toBytes(value,opts){
  if(Buffer.isBuffer(value))return value
  if(ArrayBuffer.isView(value))return Buffer.from(value.buffer,value.byteOffset,value.byteLength)
  if(typeof value==='string'){
    const encoding=typeof opts==='string'?opts:opts?.encoding
    return Buffer.from(value,encoding&&encoding!=='buffer'?encoding:'utf8')
  }
  return Buffer.from(value)
}
function writeFileSync(file,value,opts){
  fs.writeFileSync(file,active?seal(toBytes(value,opts)):value,opts)
}
const io=Object.assign(Object.create(fs),{readFileSync,writeFileSync})
module.exports={io,shell,seal,open,enable(){active=true},enabled:()=>active,readFileSync,writeFileSync}

