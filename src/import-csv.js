// Parse records before handing anything to the bank. Reject ambiguous columns.
function parseCSV(text) {
  const rows = []
  let row = [], field = '', quoted = false, closed = false
  function endField() {
    row.push(field.trim())
    field = ''
    closed = false
  }
  function endRow() {
    endField()
    if (row.length > 1 || row[0]) rows.push(row)
    row = []
  }
  text = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c !== '"') field += c
      else if (text[i+1] === '"') { field += '"'; i++ }
      else { quoted = false; closed = true }
    } else if (c === ',') endField()
    else if (c === '\r' || c === '\n') {
      if (c === '\r' && text[i+1] === '\n') i++
      endRow()
    } else if (closed) {
      if (!/[ \t]/.test(c)) throw Error('CSV 引号后存在多余字符')
    } else if (c === '"') {
      if (field.trim()) throw Error('CSV 字段中的引号未转义')
      quoted = true
      field = ''
    } else field += c
  }
  if (quoted) throw Error('CSV 引号未闭合')
  endRow()
  if (rows.length < 2) throw Error('CSV 缺少表头或数据')
  const keys = rows.shift().map(k=>k.toLowerCase())
  if (!keys.includes('answer') || keys.includes('') || new Set(keys).size !== keys.length)
    throw Error('CSV 表头缺少 answer 或包含空列名、重复列名')
  return rows.map((values,i)=>{
    if (values.length !== keys.length) throw Error('CSV 第 ' + (i+2) + ' 条记录列数不符')
    const entry = Object.fromEntries(keys.map((k,j)=>[k, values[j]]))
    // Blank spreadsheet cells mean unspecified. Explicit JSON scopes remain intact.
    if (!entry.bookversion?.trim()) delete entry.bookversion
    return entry
  })
}
module.exports = { parseCSV }
