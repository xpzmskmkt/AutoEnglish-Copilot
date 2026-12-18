"use strict";

const MAX_LEN = 300;
const CONTROL_RE = /[\u0000-\u001F\u007F-\u009F\u2028\u2029]/;
const MARKUP_RE =
  /<\/?[a-zA-Z][^<>]*>|<!--|<!\[CDATA\[|<!DOCTYPE\b|`|!?\[[^\]]*\]\([^)]*\)|(\*\*|__|~~).+?\1|(?:^|[\s(])\*[^\s*](?:[^*]*[^\s*])?\*(?=$|[\s).,!?;:])|^(?:#{1,6}|>)\s/i;
const URL_RE =
  /\b(?:[a-z][a-z0-9+.-]*:\/\/|(?:mailto|javascript|data|vbscript):|www\.[a-z0-9-]+(?:\.[a-z0-9-]+)+|(?:[a-z0-9][a-z0-9-]*\.)+(?:com|org|net|edu|gov|io|co|ai|dev|app|me|info|biz|xyz|uk|de|fr|jp|cn|ca|au|in|ru|br|nl|se|ch|es|it|kr|tv|gg|ly|to|cc)\b(?!-)|[a-z0-9-]+\.[a-z]{2,}\/)|(?:^|\s)\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+/i;

function parseReply(raw, options = []) {
  if (typeof raw !== "string" || !Array.isArray(options)) return null;

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;

  const keys = Object.keys(parsed);
  if (keys.length !== 1 || keys[0] !== "answer") return null;

  const answer = parsed.answer;
  if (typeof answer !== "string" || CONTROL_RE.test(answer)) return null;

  const text = answer.trim();
  if (!text || text.length > MAX_LEN || MARKUP_RE.test(text) || URL_RE.test(text)) {
    return null;
  }

  if (options.length === 0) return text;

  let match = null;
  let count = 0;
  for (const opt of options) {
    if (typeof opt === "string" && opt.trim() === text) {
      match = opt;
      count += 1;
      if (count > 1) return null;
    }
  }

  return count === 1 ? match : null;
}

module.exports = { parseReply };
