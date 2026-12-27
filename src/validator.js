"use strict";

const MAX_LEN = 300;
const CONTROL_RE = /[\u0000-\u001F\u007F-\u009F\u2028\u2029]/;
const MARKUP_RE =
  /<\/?[a-zA-Z][^<>]*>|<!--|<!\[CDATA\[|<!DOCTYPE\b|`|!?\[[^\]]*\]\([^)]*\)|(\*\*|__|~~).+?\1|(?:^|[\s(])\*[^\s*](?:[^*]*[^\s*])?\*(?=$|[\s).,!?;:])|^(?:#{1,6}|>)\s/i;
const URL_RE =
  /\b(?:[a-z][a-z0-9+.-]*:\/\/|(?:mailto|javascript|data|vbscript):|www\.[a-z0-9-]+(?:\.[a-z0-9-]+)+|(?:[a-z0-9][a-z0-9-]*\.)+(?:com|org|net|edu|gov|io|co|ai|dev|app|me|info|biz|xyz|uk|de|fr|jp|cn|ca|au|in|ru|br|nl|se|ch|es|it|kr|tv|gg|ly|to|cc)\b(?!-)|[a-z0-9-]+\.[a-z]{2,}\/)|(?:^|\s)\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+/i;

function parseReply(raw, options = []) {
  return checkReply(raw,options).answer
}
function checkReply(raw, options = []) {
  const reject=reason=>({answer:null,reason})
  const accept=answer=>({answer,reason:''})
  if (typeof raw !== "string" || !Array.isArray(options)) return reject('返回数据类型异常');

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return reject('返回内容不是有效 JSON');
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return reject('返回格式不是答案对象');

  const keys = Object.keys(parsed);
  if (keys.length !== 1 || keys[0] !== "answer") return reject('答案字段不符合约定');

  const answer = parsed.answer;
  if (answer===null) return reject('模型返回空答案，可能缺少材料')
  if (typeof answer !== 'string') return reject('答案不是文本')
  if (CONTROL_RE.test(answer)) return reject('答案含换行或控制字符')

  const text = answer.trim();
  if (!text) return reject('模型返回空文本')
  if (text.length>MAX_LEN) return reject('答案超过 300 字符')
  if (MARKUP_RE.test(text)||URL_RE.test(text)) return reject('答案包含标记或链接')

  if (options.length === 0) return accept(text);

  let match = null;
  let count = 0;
  for (const opt of options) {
    if (typeof opt === "string" && opt.trim() === text) {
      match = opt;
      count += 1;
      if (count > 1) return reject('选项不唯一');
    }
  }

  return count === 1 ? accept(match) : reject('答案与选项不一致');
}

module.exports = { parseReply, checkReply };
