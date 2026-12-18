const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function fail(msg) {
  throw new Error(msg);
}

function isPlainObject(v) {
  if (v === null || typeof v !== 'object' || Array.isArray(v)) return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

function isNonEmptyString(v) {
  return typeof v === 'string' && v.trim().length > 0;
}

function isNonNegInt(v) {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0;
}

function isPosInt(v) {
  return typeof v === 'number' && Number.isInteger(v) && v > 0;
}

function hasKey(obj, k) {
  return Object.prototype.hasOwnProperty.call(obj, k);
}

function isLocator(v) {
  return isNonEmptyString(v) || (typeof v === 'number' && Number.isFinite(v) && v >= 0);
}

function assertSafe(v, seen = new Set()) {
  if (v === null || typeof v !== 'object') return;
  if (seen.has(v)) return;
  seen.add(v);
  if (Array.isArray(v)) {
    for (const k of BAD_KEYS) {
      if (hasKey(v, k)) fail(`Disallowed key: ${k}`);
    }
    for (let i = 0; i < v.length; i++) assertSafe(v[i], seen);
    return;
  }
  if (!isPlainObject(v)) fail('Expected plain object');
  for (const k of Object.getOwnPropertyNames(v)) {
    if (BAD_KEYS.has(k)) fail(`Disallowed key: ${k}`);
    assertSafe(v[k], seen);
  }
}

function validateAnswerEntries(entries, label) {
  if (!Array.isArray(entries)) fail(`${label}: entries must be an array`);
  for (let i = 0; i < entries.length; i++) {
    const item = entries[i];
    if (!isPlainObject(item)) fail(`${label}[${i}]: must be an object`);
    if (!hasKey(item, 'answer') || !isNonEmptyString(item.answer)) {
      fail(`${label}[${i}]: answer must be a non-empty string`);
    }
    const hasPrompt = hasKey(item, 'prompt') && isNonEmptyString(item.prompt);
    const hasPos =
      hasKey(item, 'unit') && isLocator(item.unit) &&
      hasKey(item, 'section') && isLocator(item.section) &&
      hasKey(item, 'idx') && isLocator(item.idx);
    if (!hasPrompt && !hasPos) {
      fail(`${label}[${i}]: requires prompt or unit/section/idx`);
    }
  }
}

function validate(name,value) {
  if (!isNonEmptyString(name)) fail('Invalid filename');
  assertSafe(value);
  switch (name) {
    case 'answers.json':
      if (!isPlainObject(value) || !hasKey(value, 'entries')) fail('answers.json: must be object with entries');
      validateAnswerEntries(value.entries, name);
      return value;
    case 'answers-manual.json':
      if (Array.isArray(value)) {
        validateAnswerEntries(value, name);
        return value;
      }
      if (isPlainObject(value) && hasKey(value, 'entries')) {
        validateAnswerEntries(value.entries, name);
        return value;
      }
      fail('answers-manual.json: must be array or object with entries');
    case 'done.json':
      if (!isPlainObject(value)) fail('done.json: must be an object');
      for (const k of Object.keys(value)) {
        if (!isNonEmptyString(k) || !isPlainObject(value[k])) fail(`done.json[${k}]: must be a status object`);
      }
      return value;
    case 'pending.json':
      if (!Array.isArray(value)) fail('pending.json: must be an array');
      for (let i = 0; i < value.length; i++) {
        if (!isPlainObject(value[i])) fail(`pending.json[${i}]: must be an object`);
      }
      return value;
    case 'harvest.json': {
      if (!Array.isArray(value)) fail('harvest.json: must be an array');
      const seenSco = new Set();
      for (let i = 0; i < value.length; i++) {
        const page = value[i];
        if (!isPlainObject(page)) fail(`harvest.json[${i}]: must be an object`);
        if (!hasKey(page, 'sco') || !isNonEmptyString(page.sco)) fail(`harvest.json[${i}]: invalid sco`);
        if (seenSco.has(page.sco)) fail(`harvest.json[${i}]: duplicate sco`);
        seenSco.add(page.sco);
        if (!hasKey(page, 'entries') || !Array.isArray(page.entries)) fail(`harvest.json[${i}]: entries must be an array`);
        for (let j = 0; j < page.entries.length; j++) {
          if (!isPlainObject(page.entries[j])) fail(`harvest.json[${i}].entries[${j}]: must be an object`);
        }
      }
      return value;
    }
    case 'status-rows.json': {
      if (!Array.isArray(value)) fail('status-rows.json: must be an array');
      const seenSco = new Set();
      for (let i = 0; i < value.length; i++) {
        const row = value[i];
        if (!isPlainObject(row)) fail(`status-rows.json[${i}]: must be an object`);
        if (!hasKey(row, 'unit') || !isPosInt(row.unit)) fail(`status-rows.json[${i}]: unit must be positive integer`);
        if (!hasKey(row, 'sco') || !isNonEmptyString(row.sco)) fail(`status-rows.json[${i}]: invalid sco`);
        if (seenSco.has(row.sco)) fail(`status-rows.json[${i}]: duplicate sco`);
        seenSco.add(row.sco);
      }
      return value;
    }
    case 'day-tally.json':
      if (!isPlainObject(value)) fail('day-tally.json: must be an object');
      if (!hasKey(value, 'date') || !isNonEmptyString(value.date)) fail('day-tally.json: invalid date');
      if (!hasKey(value, 'count') || !isNonNegInt(value.count)) fail('day-tally.json: count must be non-negative integer');
      return value;
    case 'legacy-bank-course.json':
      if (!isPlainObject(value)) fail('legacy-bank-course.json: must be an object');
      if (!hasKey(value, 'courseId') || (!isNonEmptyString(value.courseId) && !isPosInt(value.courseId))) {
        fail('legacy-bank-course.json: invalid courseId');
      }
      return value;
    default:
      fail(`Unsupported file: ${name}`);
  }
}
module.exports={validate}
