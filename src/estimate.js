const MAX_WAIT = 86400
const TIME_RE = /\d+(?::\d+)+/g
const LEFT_BAD = /[0-9A-Za-z_:+./\\@~#$%-]/
const RIGHT_BAD = /[0-9A-Za-z_:+/\\@~%-]/
const DATE_BEFORE = /(?:^|[^\dA-Za-z_])(?:\d{4}[-/.](?:0?[1-9]|1[0-2])[-/.](?:0?[1-9]|[12]\d|3[01])|(?:0?[1-9]|1[0-2])[-/.](?:0?[1-9]|[12]\d|3[01])[-/.](?:\d{4}|\d{2})|(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])|(?:0?[1-9]|1[0-2])\/(?:0?[1-9]|[12]\d|3[01])|\d{4}年\d{1,2}月(?:\d{1,2}[日号]?)?|\d{1,2}月\d{1,2}[日号]|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{2,4})?)\s*[,，]?\s*$/i
const DATE_AFTER = /^\s*(?:(?:[,，]|\b(?:on|of)\b)\s*)?(?:\d{4}[-/.](?:0?[1-9]|1[0-2])[-/.](?:0?[1-9]|[12]\d|3[01])|(?:0?[1-9]|1[0-2])[-/.](?:0?[1-9]|[12]\d|3[01])[-/.](?:\d{4}|\d{2})|(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])|(?:0?[1-9]|1[0-2])\/(?:0?[1-9]|[12]\d|3[01])|\d{4}年\d{1,2}月(?:\d{1,2}[日号]?)?|\d{1,2}月\d{1,2}[日号]|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{2,4})?)(?=$|[^\dA-Za-z_])/i
const CLOCK_BEFORE = /(?:(?:^|[\s([（【,，;；])(?:at|by|since|until|before|after|am|pm|a\.m\.|p\.m\.|(?:utc|gmt)(?:[+-]\d{1,2})?|cst|est|pst|mst|jst|cet|bst|mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?|@|[于在])|(?:上午|下午|早上|早晨|清晨|中午|午间|傍晚|晚上|晚间|夜晚|夜间|凌晨|半夜|午夜|今早|今晚|明早|明晚|今天|明天|昨天|后天|前天|今日|明日|昨日|周[一二三四五六日天末]|星期[一二三四五六日天]|礼拜[一二三四五六日天]|北京时间|东八区|发布于|更新于|开始于|截止于|截止至|截至|开播于|将于|定于|定时|闹钟|时刻)\s*[:：]?)\s*$/i
const CLOCK_AFTER = /^\s*(?:(?:am|pm|a\.m\.|p\.m\.|(?:utc|gmt)(?:[+-]\d{1,2})?|cst|est|pst|mst|jst|cet|bst|z)(?![0-9A-Za-z_])|[+-]\d{2}:?\d{2}|(?:点(?:整|刻)?|时(?:整|刻)?|整)(?=$|[\s,，。;；!！?？])|准时|开播|开会|开始|结束|截止|上线|发布|更新|直播|出发|到达|打卡|签到|提醒|响铃)/i

function normWait(v) {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= MAX_WAIT ? (v === 0 ? 0 : v) : 0
}

function parseDurationText(text) {
  if (typeof text !== 'string') return null
  const matches = [...text.matchAll(TIME_RE)]
  if (matches.length !== 1) return null
  const m = matches[0]
  const token = m[0]
  const start = m.index
  const end = start + token.length
  const prev = start > 0 ? text[start - 1] : ''
  const next = end < text.length ? text[end] : ''
  if (prev && LEFT_BAD.test(prev)) return null
  if (next && (RIGHT_BAD.test(next) || (next === '.' && /[0-9A-Za-z]/.test(text[end + 1] || '')))) return null
  const before = text.slice(0, start)
  const after = text.slice(end)
  if (DATE_BEFORE.test(before) || DATE_AFTER.test(after) || CLOCK_BEFORE.test(before) || CLOCK_AFTER.test(after)) return null
  const parts = token.split(':')
  if (parts.length === 2) {
    if (!/^\d{1,2}$/.test(parts[0]) || !/^[0-5]\d$/.test(parts[1])) return null
    return Number(parts[0]) * 60 + Number(parts[1])
  }
  if (parts.length === 3) {
    if (!/^\d{1,2}$/.test(parts[0]) || !/^[0-5]\d$/.test(parts[1]) || !/^[0-5]\d$/.test(parts[2])) return null
    return Number(parts[0]) * 3600 + Number(parts[1]) * 60 + Number(parts[2])
  }
  return null
}

function estimate(items, minSec, maxSec) {
  const list = Array.isArray(items) ? items : []
  let lo = normWait(minSec)
  let hi = normWait(maxSec)
  if (lo > hi) [lo, hi] = [hi, lo]
  let unknown = 0
  let mediaSec = 0
  for (const item of list) {
    let sec = null
    if (item && typeof item === 'object') {
      if (item.durationSec != null) {
        if (typeof item.durationSec === 'number' && Number.isInteger(item.durationSec) && item.durationSec >= 0) {
          sec = item.durationSec === 0 ? 0 : item.durationSec
        }
      } else {
        sec = parseDurationText(item.text)
      }
    }
    if (sec === null) unknown++
    else mediaSec += sec
  }
  const count = list.length
  return {
    count,
    unknown,
    mediaSec,
    minSec: mediaSec + count * lo,
    maxSec: mediaSec + count * hi
  }
}
module.exports = {estimate}
