import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adfToText, storageToText, keywords, relevantExcerpt, extractJsonArray, confluencePageIdFromUrl } from '../src/core/text.js';

test('adfToText flattens paragraphs, lists and links', () => {
  const adf = { type: 'doc', content: [
    { type: 'paragraph', content: [{ type: 'text', text: 'Tokens expire after 7 days.' }] },
    { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'AC: must log out' }] }] }] },
    { type: 'paragraph', content: [{ type: 'inlineCard', attrs: { url: 'https://x.atlassian.net/wiki/pages/123' } }] },
  ] };
  const t = adfToText(adf);
  assert.match(t, /Tokens expire after 7 days\./);
  assert.match(t, /AC: must log out/);
  assert.match(t, /pages\/123/);
  assert.equal(adfToText(null), '');
  assert.equal(adfToText('plain'), 'plain');
});

test('storageToText strips tags, decodes entities and drops code macros', () => {
  const html = '<h1>Policy</h1><p>Tokens &amp; sessions expire after <strong>30 days</strong>.</p><ac:structured-macro ac:name="code"><ac:plain-text-body>secret()</ac:plain-text-body></ac:structured-macro>';
  const t = storageToText(html);
  assert.match(t, /Tokens & sessions expire after 30 days\./);
  assert.doesNotMatch(t, /secret|<|>/);
});

test('keywords ranks by frequency and ignores short words', () => {
  const k = keywords('session session session token token expiry cat dog');
  assert.deepEqual(k.slice(0, 3), ['session', 'token', 'expiry']);
  assert.ok(!k.includes('cat'));
});

test('relevantExcerpt keeps relevant paragraphs within the limit and original order', () => {
  const text = ['intro filler text here', 'token expiry is 30 days', 'unrelated paragraph about lunch', 'session policy details'].join('\n');
  const out = relevantExcerpt(text, ['token', 'expiry', 'session'], 60);
  assert.ok(out.length <= 60);
  assert.ok(out.indexOf('token expiry') < out.indexOf('session policy'));
  assert.doesNotMatch(out, /lunch/);
  assert.equal(relevantExcerpt('short', ['a'], 100), 'short');
});

test('extractJsonArray handles fences, content parts and junk', () => {
  assert.deepEqual(extractJsonArray('```json\n[{"a":1}]\n```'), [{ a: 1 }]);
  assert.deepEqual(extractJsonArray([{ type: 'text', text: 'Here: [{"a":2}] done' }]), [{ a: 2 }]);
  assert.deepEqual(extractJsonArray([{ type: 'text', text: '```json\n[]\n```' }]), []);
  assert.deepEqual(extractJsonArray('not json'), []);
  assert.deepEqual(extractJsonArray('[broken'), []);
  assert.deepEqual(extractJsonArray(undefined), []);
});

test('confluencePageIdFromUrl accepts only the given host', () => {
  const host = 'one-atlas-fzvz.atlassian.net';
  assert.equal(confluencePageIdFromUrl('https://one-atlas-fzvz.atlassian.net/wiki/pages/viewpage.action?pageId=555', host), '555');
  assert.equal(confluencePageIdFromUrl('https://one-atlas-fzvz.atlassian.net/wiki/spaces/ENGS/pages/777/Title', host), '777');
  assert.equal(confluencePageIdFromUrl('https://other.atlassian.net/wiki/pages/viewpage.action?pageId=555', host), null);
  assert.equal(confluencePageIdFromUrl('not a url', host), null);
});
