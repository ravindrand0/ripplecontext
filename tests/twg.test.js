import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTwgClient, operationName, isRateLimited } from '../src/core/twg.js';

const noSleep = async () => {};
const page = (ids, next) => ({
  data: { jiraWorkItemComments: { edges: ids.map((id) => ({ node: { id } })), pageInfo: { hasNextPage: !!next, endCursor: next ?? null } } },
});

test('operationName enforces the documented length rules', () => {
  assert.equal(operationName('ripplecontext', 'comments'), 'ripplecontext_comments');
  assert.throws(() => operationName('ab', 'comments'));
  assert.throws(() => operationName('ripplecontext', 'get'));
  assert.throws(() => operationName('ripple context', 'comments'));
});

test('run substitutes the operation name into the query', async () => {
  let seen;
  const c = createTwgClient({ prefix: 'ripplecontext', sleep: noSleep, request: async (q) => ((seen = q), { data: { ok: 1 } }) });
  const r = await c.run('comments', 'query OP($id: ID!) { x }', { id: 'a' });
  assert.match(seen, /^query ripplecontext_comments\(/);
  assert.equal(r.incomplete, false);
});

test('errors returned alongside a 200 are treated as failure', async () => {
  const c = createTwgClient({ prefix: 'ripplecontext', sleep: noSleep, request: async () => ({ data: null, errors: [{ message: 'DataFetchingException' }] }) });
  const r = await c.run('comments', 'query OP { x }');
  assert.equal(r.incomplete, true);
  assert.equal(r.errors.length, 1);
});

test('rate limits are retried with backoff and then succeed', async () => {
  let calls = 0;
  const waits = [];
  const c = createTwgClient({
    prefix: 'ripplecontext',
    sleep: async (ms) => waits.push(ms),
    request: async () => (++calls < 3 ? { errors: [{ message: 'RATE_LIMIT_EXCEEDED' }] } : { data: { ok: 1 } }),
  });
  const r = await c.run('comments', 'query OP { x }');
  assert.equal(r.incomplete, false);
  assert.equal(calls, 3);
  assert.deepEqual(waits, [250, 500]);
});

test('persistent rate limiting is reported incomplete, never as empty', async () => {
  const c = createTwgClient({
    prefix: 'ripplecontext',
    sleep: noSleep,
    maxRetries: 2,
    request: async () => ({ data: { jiraWorkItemComments: { edges: [], pageInfo: { hasNextPage: false } } }, errors: [{ message: 'rate limit exceeded' }] }),
  });
  const r = await c.readAll('comments', 'query OP { x }', {}, 'jiraWorkItemComments');
  assert.equal(r.incomplete, true);
  assert.equal(r.nodes.length, 0);
});

test('a thrown transport error becomes an incomplete result', async () => {
  const c = createTwgClient({ prefix: 'ripplecontext', sleep: noSleep, request: async () => { throw new Error('network down'); } });
  const r = await c.run('comments', 'query OP { x }');
  assert.equal(r.incomplete, true);
  assert.match(r.errors[0].message, /network down/);
});

test('readAll follows pagination with first=25 and the end cursor', async () => {
  const seen = [];
  const pages = [page(['a', 'b'], 'c1'), page(['c'], null)];
  const c = createTwgClient({ prefix: 'ripplecontext', sleep: noSleep, request: async (_q, v) => (seen.push(v), pages.shift()) });
  const r = await c.readAll('comments', 'query OP { x }', { id: 'i' }, 'jiraWorkItemComments');
  assert.deepEqual(r.nodes.map((n) => n.id), ['a', 'b', 'c']);
  assert.equal(r.incomplete, false);
  assert.deepEqual(seen.map((v) => [v.first, v.after]), [[25, null], [25, 'c1']]);
});

test('readAll reports incomplete when more pages exist than the cap', async () => {
  const c = createTwgClient({ prefix: 'ripplecontext', sleep: noSleep, request: async () => page(['x'], 'more') });
  const r = await c.readAll('comments', 'query OP { x }', {}, 'jiraWorkItemComments', 2);
  assert.equal(r.nodes.length, 2);
  assert.equal(r.incomplete, true);
});

test('isRateLimited detects the variants seen in the field', () => {
  assert.equal(isRateLimited([{ message: 'RATE_LIMIT_EXCEEDED' }]), true);
  assert.equal(isRateLimited([{ extensions: { classification: 'RateLimit' } }]), true);
  assert.equal(isRateLimited([{ message: 'other' }]), false);
  assert.equal(isRateLimited(undefined), false);
});
