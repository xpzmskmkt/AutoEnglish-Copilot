const test = require('node:test');
const assert = require('node:assert/strict');
const pkg = require('../package.json');
const html = require('../src/ui-html');

test('release version matches package.json and HTML', () => {
  assert.equal(typeof html, 'string');
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
  assert.ok(html.includes(pkg.version), `HTML missing ${pkg.version}`);
});

test('no remote scripts, styles, frames, or auto refresh', () => {
  assert.doesNotMatch(html, /<script\b[^>]*\bsrc\s*=\s*["'`]?\s*(?:https?:)?\/\//i);
  assert.doesNotMatch(html, /<link\b[^>]*\bhref\s*=\s*["'`]?\s*(?:https?:)?\/\//i);
  assert.doesNotMatch(html, /<i?frame\b[^>]*\bsrc\s*=\s*["'`]?\s*(?:https?:)?\/\//i);
  assert.doesNotMatch(html, /@import\s+(?:url\(\s*)?["'`]?\s*(?:https?:)?\/\//i);
  assert.doesNotMatch(html, /<meta\b[^>]*\bhttp-equiv\s*=\s*["'`]?refresh\b/i);
  for (const m of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
    assert.doesNotMatch(m[1], /url\(\s*["'`]?\s*(?:https?:)?\/\//i);
  }
});

test('github anchor has safe target and rel', () => {
  const anchors = html.match(/<a\b[^>]*\bhref\s*=\s*["'][^"']*github\.com[^"']*["'][^>]*>/gi) || [];
  assert.ok(anchors.length > 0, 'missing github anchor');
  for (const tag of anchors) {
    assert.match(tag, /\btarget\s*=\s*["']_blank["']/i);
    const rel = ((tag.match(/\brel\s*=\s*["']([^"']+)["']/i) || [])[1] || '').toLowerCase().split(/\s+/);
    assert.ok(rel.includes('noopener') && rel.includes('noreferrer'), `unsafe rel: ${tag}`);
  }
});

test('no native code script placeholders', () => {
  assert.doesNotMatch(html, /\[native code\]/i);
});
