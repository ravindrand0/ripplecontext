import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runSelfTest } from '../src/service/selftest.js';
import { Q } from '../src/core/queries.js';

const okDeps = () => {
  const store = new Map();
  return {
    queries: Q, userAri: 'ari:cloud:identity::user/u1',
    jira: { myself: async () => ({ name: 'Ravindra' }) },
    confluence: { ping: async () => 1 },
    twg: { run: async () => ({ incomplete: false, errors: [] }), readAll: async () => ({ nodes: [{}, {}], incomplete: false, errors: [] }) },
    cache: { set: async (k, v) => void store.set(k, v), get: async (k) => store.get(k), delete: async (k) => void store.delete(k) },
    llm: { pickModel: async () => 'claude-haiku-test' },
  };
};

test('self-test passes when every dependency works', async () => {
  const r = await runSelfTest(okDeps());
  assert.equal(r.ok, true);
  assert.equal(r.checks.length, 6);
  assert.ok(r.checks.every((c) => c.ok));
});

test('self-test reports the failing check with a hint and keeps going', async () => {
  const deps = okDeps();
  deps.confluence.ping = async () => { throw new Error('Confluence 403'); };
  deps.twg.run = async () => ({ incomplete: true, errors: [{ message: 'PERMISSION_RATE_LIMITED' }] });
  const r = await runSelfTest(deps);
  assert.equal(r.ok, false);
  const failed = r.checks.filter((c) => !c.ok).map((c) => c.name);
  assert.deepEqual(failed, ['Confluence read access', 'Teamwork Graph reachable']);
  assert.ok(r.checks.filter((c) => !c.ok).every((c) => c.hint && c.detail));
  assert.ok(r.checks.find((c) => c.name === 'Hosted language model').ok);
});

test('self-test detects storage that does not round trip', async () => {
  const deps = okDeps();
  deps.cache.get = async () => null;
  const r = await runSelfTest(deps);
  assert.equal(r.checks.find((c) => c.name === 'App storage').ok, false);
});
