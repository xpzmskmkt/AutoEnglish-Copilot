const fs = require('./vault').io;
const {randomUUID} = require('node:crypto')

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v)
}

function validateHarvestHistory(rows) {
  if (!Array.isArray(rows)) throw Error('harvest.json 顶层必须为数组，已拒绝覆盖')
  const ids = new Set()
  for (const [i,row] of rows.entries()) {
    if (!isPlainObject(row) || typeof row.sco !== 'string' || !row.sco.trim() ||
        ids.has(row.sco.trim()) || !Array.isArray(row.entries) ||
        !row.entries.every(e=>isPlainObject(e) &&
          ['prompt','answer','modelKey'].some(k=>typeof e[k] === 'string') &&
          ['prompt','answer','modelKey'].every(k=>e[k] == null || typeof e[k] === 'string'))) {
      throw Error('harvest.json 第 ' + (i+1) + ' 条异常或重复，已拒绝覆盖')
    }
    ids.add(row.sco.trim())
  }
  return rows
}

function readRaw(file) {
  try { return fs.readFileSync(file) }
  catch (e) {
    if (e.code === 'ENOENT') return null
    throw Error('读取 harvest.json 失败，已拒绝覆盖', {cause:e})
  }
}
function parse(raw) {
  if (raw === null) return []
  let rows
  try { rows = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw)) }
  catch (e) { throw Error('解析 harvest.json 失败，已拒绝覆盖', {cause:e}) }
  return validateHarvestHistory(rows)
}
function sourceBytes(file) {
  const raw = readRaw(file)
  if (raw === null && fs.existsSync(file + '.bak'))
    throw Error('harvest.json 缺失但存在 .bak 备份，已拒绝覆盖；恢复方式：确认无写入进程后，先核验 harvest.json.bak 再将其复制或重命名为 harvest.json 后重试')
  return raw
}
function readHarvestHistory(file) {
  const raw = readRaw(file)
  if (raw !== null) return parse(raw)
  const backup = readRaw(file + '.bak')
  return parse(backup === null ? readRaw(file) : backup)
}

// A hard link publishes fully written bytes without replacing a racing writer.
// Removable volumes may not support links. Copy exclusively there too.
function publish(from, to) {
  try { fs.linkSync(from, to) }
  catch (e) {
    if (!['EPERM','ENOTSUP','ENOSYS','EOPNOTSUPP'].includes(e.code)) throw e
    fs.copyFileSync(from, to, fs.constants.COPYFILE_EXCL)
  }
}

// Other instances using this module must hold the same exclusive lock.
// A stale lock after a crash deliberately stops writes until inspected.
function saveHarvestHistory(file, found) {
  validateHarvestHistory(found)
  if (!found.length) return readHarvestHistory(file)
  const lock = file + '.lock'
  const temp = file + '.' + randomUUID() + '.tmp'
  let fd
  try { fd = fs.openSync(lock,'wx') }
  catch (e) {
    if (e.code === 'EEXIST') {
      const err = Error('harvest.json.lock 已存在 (EEXIST)，已拒绝覆盖；请等待其他写入完成，若确认因异常中断或强杀残留，请按需核验并将缺失的 harvest.json 从 harvest.json.bak 备份复制或重命名恢复后，再删除 harvest.json.lock（及残留 .tmp）重试', {cause:e})
      err.code = e.code
      throw err
    }
    throw e
  }
  let owned = false
  try {
    const raw = sourceBytes(file)
    const existing = parse(raw)
    const merged = new Map(existing.map(row=>[row.sco.trim(),row]))
    for (const row of found) merged.set(row.sco.trim(),row)
    const history = [...merged.values()]
    const handle = fs.openSync(temp,'wx')
    owned = true
    try {
      fs.writeFileSync(handle,JSON.stringify(history,null,1))
      fs.fsyncSync(handle)
    } finally { fs.closeSync(handle) }
    const current = readRaw(file)
    if (raw === null ? current !== null : !current?.equals(raw))
      throw Error('harvest.json 已被其他程序修改，已拒绝覆盖')
    const backup = file + '.bak'
    // Move the actual previous file, including edits after the first comparison.
    // Never rename the new history over a path that another writer can recreate.
    if (raw !== null) fs.renameSync(file, backup)
    try {
      if (raw !== null && !readRaw(backup)?.equals(raw))
        throw Error('harvest.json 已被其他程序修改，已拒绝覆盖')
      publish(temp, file)
    } catch (e) {
      if (raw !== null && !fs.existsSync(file)) {
        try { fs.copyFileSync(backup, file, fs.constants.COPYFILE_EXCL) }
        catch (restore) {
          if (restore.code !== 'EEXIST') throw Error('恢复失败，请核验后手动将 harvest.json.bak 备份复制或重命名为 harvest.json', {cause:restore})
        }
      }
      if (e.code === 'EEXIST') throw Error('harvest.json 已被其他程序修改，已拒绝覆盖', {cause:e})
      throw e
    }
    return history
  } finally {
    if (owned) { try { fs.unlinkSync(temp) } catch {} }
    try { fs.closeSync(fd) } finally { fs.unlinkSync(lock) }
  }
}
module.exports = { readHarvestHistory, saveHarvestHistory }
