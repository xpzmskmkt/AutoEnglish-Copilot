// packaged HTML assertion
'use strict';

const assert = require('node:assert/strict');
const { Script } = require('node:vm');

const SCRIPT_RE = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
const SRC_ATTR_RE = /(?:^|\s)src\s*=/i;
const REQUIRED_IDS = ['library', 'about'];

function checkPages(html) {
  assert.equal(typeof html, 'string', 'HTML input must be a string');

  for (const id of REQUIRED_IDS) {
    const idRe = new RegExp(`(?:^|\\s)[iI][dD]\\s*=\\s*["']${id}["']`);
    assert.ok(idRe.test(html), `Missing required id="${id}" in HTML`);
  }

  const scripts = [];
  for (const match of html.matchAll(SCRIPT_RE)) {
    if (!SRC_ATTR_RE.test(match[1])) {
      scripts.push(match[2]);
    }
  }

  assert.ok(scripts.length > 0, 'Expected at least one inline <script> block');

  let hasInstallLibrary = false;
  for (let i = 0; i < scripts.length; i += 1) {
    const code = scripts[i];
    assert.ok(
      !code.includes('[native code]'),
      `Inline script #${i + 1} must not contain "[native code]"`
    );
    new Script(code, { filename: `inline-script-${i + 1}.js` });
    if (/\binstallLibrary\b/.test(code)) {
      hasInstallLibrary = true;
    }
  }

  assert.ok(hasInstallLibrary, 'Expected "installLibrary" in inline script');
}

checkPages.checkPages = checkPages;
module.exports = checkPages;
