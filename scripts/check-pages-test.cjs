// node:test fixtures
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const checkPagesMod = require('./check-pages.cjs');

const checkPages =
  typeof checkPagesMod === 'function' ? checkPagesMod : checkPagesMod.checkPages;

function makeHtml({
  includeLibraryId = true,
  includeAboutId = true,
  script = 'function installLibrary() { return true; }\nthrow new Error("must not execute");',
  includeScript = true,
} = {}) {
  const libraryEl = includeLibraryId ? '<section id="library"></section>' : '';
  const aboutEl = includeAboutId ? '<section id="about"></section>' : '';
  const scriptEl = includeScript ? `<script>${script}</script>` : '';
  return `<!doctype html><html><body>${libraryEl}${aboutEl}${scriptEl}</body></html>`;
}

test('passes for valid packaged HTML without executing inline script', () => {
  assert.doesNotThrow(() => checkPages(makeHtml()));
});

test('fails when inline script is missing', () => {
  assert.throws(
    () => checkPages(makeHtml({ includeScript: false })),
    { name: 'AssertionError' }
  );
  const externalOnly =
    '<!doctype html><html><body><section id="library"></section><section id="about"></section><script src="app.js"></script></body></html>';
  assert.throws(() => checkPages(externalOnly), { name: 'AssertionError' });
});

test('fails when inline script contains Function.toString native code', () => {
  const nativeFn = (() => {}).bind(null).toString();
  const html = makeHtml({
    script: `function installLibrary() {}\nconst leaked = ${nativeFn};`,
  });
  assert.throws(() => checkPages(html), {
    name: 'AssertionError',
    message: /\[native code\]/,
  });
});

test('fails when inline script has invalid syntax', () => {
  const html = makeHtml({
    script: 'function installLibrary( { return 1; }',
  });
  assert.throws(() => checkPages(html), SyntaxError);
});

test('fails when required id is missing', () => {
  assert.throws(
    () => checkPages(makeHtml({ includeLibraryId: false })),
    { name: 'AssertionError', message: /library/ }
  );
  assert.throws(
    () => checkPages(makeHtml({ includeAboutId: false })),
    { name: 'AssertionError', message: /about/ }
  );
});

test('fails when installLibrary is missing from inline script', () => {
  const html = makeHtml({
    script: 'function somethingElse() { return 1; }',
  });
  assert.throws(() => checkPages(html), {
    name: 'AssertionError',
    message: /installLibrary/,
  });
});
