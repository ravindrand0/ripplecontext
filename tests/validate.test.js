import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseIssueKey, quoteAppearsIn, verifyFindings, normaliseText } from '../src/core/validate.js';

test('parseIssueKey accepts valid keys and normalises case and whitespace', () => {
  assert.equal(parseIssueKey('PROJ-123'), 'PROJ-123');
  assert.equal(parseIssueKey('  proj-7 '), 'PROJ-7');
  assert.equal(parseIssueKey('AB_C1-99'), 'AB_C1-99');
});

test('parseIssueKey rejects malformed or non-string input', () => {
  for (const bad of ['', 'PROJ', '123-PROJ', 'PROJ-', 'PROJ-1; DROP', 'PROJ-1 OR 1=1', null, undefined, 42, {}, 'P-1']) {
    assert.equal(parseIssueKey(bad), null, String(bad));
  }
});

test('normaliseText unifies whitespace and curly quotes', () => {
  assert.equal(normaliseText('  It\u2019s   a\n\tTest '), "it's a test");
});

test('quoteAppearsIn needs a verbatim match after normalisation', () => {
  const text = 'Tokens expire after 30 days of inactivity.';
  assert.equal(quoteAppearsIn('expire after 30 days', text), true);
  assert.equal(quoteAppearsIn('EXPIRE   after 30\ndays', text), true);
  assert.equal(quoteAppearsIn('expire after 7 days', text), false);
});

test('quoteAppearsIn rejects very short quotes', () => {
  assert.equal(quoteAppearsIn('30 days', 'expire after 30 days'), false);
});

test('verifyFindings drops findings with invented quotes or bad severity', () => {
  const issue = 'Session tokens must expire after 7 days.';
  const page = 'Session tokens expire after 30 days of inactivity.';
  const good = { claimFromIssue: 'must expire after 7 days', claimFromPage: 'expire after 30 days of inactivity', severity: 'high' };
  const invented = { claimFromIssue: 'must expire after 3 hours', claimFromPage: 'expire after 30 days of inactivity', severity: 'high' };
  const badSeverity = { ...good, severity: 'critical' };
  const { kept, dropped } = verifyFindings([good, invented, badSeverity, null], issue, page);
  assert.deepEqual(kept, [good]);
  assert.equal(dropped.length, 3);
});

test('verifyFindings tolerates non-array input', () => {
  assert.deepEqual(verifyFindings(undefined, 'a', 'b'), { kept: [], dropped: [] });
});
