"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { parseReply } = require("../src/validator");

test("accepts valid trimmed single-line answers up to 300 chars", () => {
  assert.equal(parseReply('{"answer":"  hello world  "}'), "hello world");
  assert.equal(
    parseReply('{"answer":"C# and C++: 2 * 3 = 6 (foo_bar)"}'),
    "C# and C++: 2 * 3 = 6 (foo_bar)"
  );
  const max = "a".repeat(300);
  assert.equal(parseReply(JSON.stringify({ answer: max })), max);
  assert.equal(parseReply(JSON.stringify({ answer: `  ${max}  ` })), max);
  assert.equal(parseReply(JSON.stringify({ answer: "a".repeat(301) })), null);
});

test("rejects nonstrings, malformed JSON, wrong shapes, and empty values without throwing", () => {
  for (const bad of [
    null,
    undefined,
    123,
    true,
    {},
    [],
    "",
    "   ",
    "{bad",
    '{"answer":"unterminated"',
    "null",
    "[]",
    '"hello"',
    "42",
    "{}",
    '{"answer":"ok","extra":1}',
    '{"__proto__":{},"answer":"ok"}',
    '{"answer":123}',
    '{"answer":null}',
    '{"answer":true}',
    '{"answer":[]}',
    '{"answer":{}}',
    '{"answer":""}',
    '{"answer":"   "}'
  ]) {
    assert.equal(parseReply(bad), null);
  }
});

test("rejects multiline and control characters", () => {
  for (const val of [
    "a\nb",
    "a\rb",
    "a\r\nb",
    "hello\n",
    "a\tb",
    "a\u0000b",
    "a\u001b[31mred",
    "a\u007fb",
    "a\u0085b",
    "a\u2028b",
    "a\u2029b"
  ]) {
    assert.equal(parseReply(JSON.stringify({ answer: val })), null);
  }
});

test("rejects HTML and Markdown markup", () => {
  for (const val of [
    "<b>bold</b>",
    "<script>alert(1)</script>",
    "line<br/>break",
    "<!-- comment -->",
    "**bold**",
    "__bold__",
    "~~strike~~",
    "*italic*",
    "`code`",
    "# Heading",
    "> Quote",
    "[link](dest)",
    "![img](pic)"
  ]) {
    assert.equal(parseReply(JSON.stringify({ answer: val })), null);
  }
});

test("rejects URLs", () => {
  for (const val of [
    "https://example.com",
    "http://localhost:3000/test",
    "ftp://files.local/a",
    "www.example.com",
    "visit example.com now",
    "see foo.bar/baz",
    "mailto:a@b.com",
    "javascript:alert(1)",
    "data:text/plain,hi",
    "//cdn.example.net/a"
  ]) {
    assert.equal(parseReply(JSON.stringify({ answer: val })), null);
  }
});

test("enforces unique exact option match after trim and returns original option", () => {
  assert.equal(parseReply('{"answer":"Alpha"}', ["  Alpha  ", "Beta"]), "  Alpha  ");
  assert.equal(parseReply('{"answer":"  Beta  "}', ["Alpha", "Beta"]), "Beta");
  assert.equal(parseReply('{"answer":"alpha"}', ["Alpha", "Beta"]), null);
  assert.equal(parseReply('{"answer":"Gamma"}', ["Alpha", "Beta"]), null);
  assert.equal(parseReply('{"answer":"Alpha"}', ["Alpha", " Alpha "]), null);
  assert.equal(parseReply('{"answer":"Alpha"}', ["Alpha", "Alpha"]), null);
  assert.equal(parseReply('{"answer":"Alpha"}', []), "Alpha");
  assert.equal(parseReply('{"answer":"Alpha"}', [123, null, "  Alpha  "]), "  Alpha  ");
  assert.equal(parseReply('{"answer":"Alpha"}', null), null);
  assert.equal(parseReply('{"answer":"Alpha"}', "Alpha"), null);
});
