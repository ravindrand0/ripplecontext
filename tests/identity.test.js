import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveIdentity, describeShape } from '../src/core/identity.js';

const SITE = '817f0443-7b19-4d19-bbf5-32b1ace12cf3';

test('Rovo agent calls: identity comes from payload.context', () => {
  assert.deepEqual(resolveIdentity({ context: { accountId: 'u1', cloudId: SITE } }, {}), { accountId: 'u1', cloudId: SITE });
});

test('MCP calls: identity comes from the function context', () => {
  const ctx = { principal: { accountId: 'u2' }, installContext: `ari:cloud:jira::site/${SITE}` };
  assert.deepEqual(resolveIdentity({ issueKey: 'MOBL-58' }, ctx), { accountId: 'u2', cloudId: SITE });
});

test('payload.context wins over the function context', () => {
  const r = resolveIdentity({ context: { accountId: 'a', cloudId: 'c1' } }, { principal: { accountId: 'b' }, cloudId: 'c2' });
  assert.deepEqual(r, { accountId: 'a', cloudId: 'c1' });
});

test('cloud id can come from installation contexts', () => {
  const r = resolveIdentity({}, { principal: { accountId: 'u3' }, installation: { contexts: [{ cloudId: SITE }] } });
  assert.deepEqual(r, { accountId: 'u3', cloudId: SITE });
});

test('model-supplied inputs are never used as identity', () => {
  const r = resolveIdentity({ accountId: 'attacker', cloudId: 'evil', issueKey: 'MOBL-1' }, {});
  assert.equal(r.accountId, undefined);
  assert.equal(r.cloudId, undefined);
});

test('describeShape reports key names only, never values', () => {
  const shape = describeShape({ issueKey: 'SECRET-1', context: { accountId: 'private-id' } }, { principal: { accountId: 'private-id' } });
  assert.ok(!JSON.stringify(shape).includes('private-id'));
  assert.ok(!JSON.stringify(shape).includes('SECRET-1'));
  assert.deepEqual(shape.payloadContext, ['accountId']);
});
