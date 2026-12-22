import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeIssue, RESULT_TTL, LLM_TTL } from '../src/service/analyze.js';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 21);
const alice = { accountId: 'u-alice', name: 'Alice' };
const bob = { accountId: 'u-bob', name: 'Bob' };

const ISSUE_TEXT = 'Session tokens must expire after 7 days. Acceptance criteria: user is logged out when the token expires. '.repeat(3);

function makeDeps(over = {}) {
  const store = new Map();
  const ttls = [];
  const calls = { llm: 0, graph: [] };
  const base = {
    cloudId: 'cloud-1',
    siteHost: 'site.atlassian.net',
    accountId: 'u-viewer',
    now: () => NOW,
    jira: {
      getIssue: async (key) => ({
        id: '100', key, summary: 'Session expiry', descriptionText: ISSUE_TEXT, statusCategory: 'indeterminate', updatedAt: NOW - 2 * DAY,
        assignee: alice, reporter: bob, projectId: '10', projectKey: 'MOB', links: [],
      }),
      getIssuesByKeys: async () => new Map(),
      getRemoteLinks: async () => [{ url: 'https://site.atlassian.net/wiki/pages/viewpage.action?pageId=555', title: 'Spec' }],
      getCommentAuthors: async () => [],
    },
    confluence: {
      searchPages: async () => [],
      getPage: async (id) => ({ id, title: 'Session policy', lastModifiedAt: NOW - 3 * DAY, text: 'Session tokens expire after 30 days of inactivity. Refresh is allowed.' }),
    },
    twg: {
      readAll: async (label, _text, vars, field) => {
        calls.graph.push(field);
        if (field === 'atlassianUserInTeams') return { nodes: [{ id: `team-${vars.userId}`, displayName: vars.userId.includes('alice') ? 'Team Echo' : 'Team Pulse' }], incomplete: false, errors: [] };
        if (field === 'confluencePageOwners') return { nodes: [bob], incomplete: false, errors: [] };
        return { nodes: [], incomplete: false, errors: [] };
      },
    },
    llm: {
      pickModel: async () => 'claude-haiku-test',
      compare: async () => {
        calls.llm++;
        return [{ type: 'text', text: '```json\n[{"claimFromIssue":"must expire after 7 days","claimFromPage":"expire after 30 days of inactivity","severity":"high","explanation":"Different expiry"}]\n```' }];
      },
    },
    cache: { get: async (k) => store.get(k) ?? null, set: async (k, v, ttl) => { store.set(k, v); ttls.push({ key: k, ttl }); } },
  };
  const deps = { ...base, ...over };
  return { deps, calls, store, ttls };
}

test('contradiction between ticket and page is found, verified and drives Not ready', async () => {
  const { deps } = makeDeps();
  const r = await analyzeIssue('MOB-1', deps);
  assert.equal(r.found, true);
  const f = r.findings.find((x) => x.code === 'contradiction');
  assert.ok(f, 'expected a contradiction finding');
  assert.equal(f.severity, 'high');
  assert.equal(f.page.title, 'Session policy');
  assert.equal(r.status, 'Not ready');
  assert.equal(r.final, true);
});

test('blast radius lists people, teams and the page with reasons', async () => {
  const { deps } = makeDeps();
  const r = await analyzeIssue('MOB-1', deps);
  const types = new Set(r.blast.map((b) => b.type));
  assert.deepEqual([...types].sort(), ['page', 'person', 'team']);
  assert.ok(r.blast.every((b) => b.reasons.length > 0));
  assert.ok(r.blast.some((b) => b.type === 'team' && b.name === 'Team Echo'));
  assert.ok(r.blast.find((b) => b.id === 'u-bob').reasons.length >= 2, 'bob is reporter and page owner');
});

test('a model finding with invented quotes is discarded and noted', async () => {
  const { deps } = makeDeps({
    llm: { pickModel: async () => 'm', compare: async () => '[{"claimFromIssue":"must expire after 3 hours exactly","claimFromPage":"expire after 30 days of inactivity","severity":"high","explanation":"x"}]' },
  });
  const r = await analyzeIssue('MOB-1', deps);
  assert.equal(r.findings.filter((f) => f.code === 'contradiction').length, 0);
  assert.ok(r.notes.some((n) => /discarded/.test(n)));
});

test('a clean ticket with a consistent page is Agent-Ready', async () => {
  const { deps } = makeDeps({
    llm: { pickModel: async () => 'm', compare: async () => '[]' },
  });
  const r = await analyzeIssue('MOB-1', deps);
  assert.equal(r.status, 'Agent-Ready');
  assert.ok(r.score >= 80);
  assert.equal(r.final, true);
});

test('a failing graph read is reported as degraded, lowers impact points, and does not block the verdict', async () => {
  const { deps } = makeDeps({
    llm: { pickModel: async () => 'm', compare: async () => '[]' },
    twg: { readAll: async () => ({ nodes: [], incomplete: true, errors: [{ message: 'rate limited' }] }) },
  });
  const r = await analyzeIssue('MOB-1', deps);
  assert.equal(r.final, true);
  assert.ok(r.pack.degraded.some((s) => s.startsWith('teamwork-graph')));
  assert.equal(r.pack.incomplete.length, 0);
  assert.equal(r.components.impact.score, 9);
  assert.equal(r.status, 'Agent-Ready');
});

test('an LLM failure is reported, never silently treated as no contradictions', async () => {
  const { deps } = makeDeps({
    llm: { pickModel: async () => 'm', compare: async () => { throw new Error('moderation blocked'); } },
  });
  const r = await analyzeIssue('MOB-1', deps);
  assert.ok(r.pack.incomplete.includes('semantic-check'));
  assert.equal(r.final, false);
  assert.notEqual(r.status, 'Agent-Ready');
});

test('an issue the user cannot see returns found:false', async () => {
  const { deps } = makeDeps();
  deps.jira.getIssue = async () => null;
  const r = await analyzeIssue('MOB-9', deps);
  assert.equal(r.found, false);
});

test('results are cached per user and the model is not called again', async () => {
  const { deps, calls } = makeDeps();
  await analyzeIssue('MOB-1', deps);
  const before = calls.llm;
  const again = await analyzeIssue('MOB-1', deps);
  assert.equal(again.cached, true);
  assert.equal(calls.llm, before);
  const other = await analyzeIssue('MOB-1', { ...deps, accountId: 'someone-else' });
  assert.equal(other.cached, false, 'cache must not be shared across viewers');
});

test('the LLM verdict is cached by content so a forced re-run does not call the model again', async () => {
  const { deps, calls } = makeDeps();
  await analyzeIssue('MOB-1', deps);
  const before = calls.llm;
  await analyzeIssue('MOB-1', { ...deps, skipCache: true });
  assert.equal(calls.llm, before);
});

test('an issue that is done but blocked by open work raises a high finding', async () => {
  const { deps } = makeDeps({ llm: { pickModel: async () => 'm', compare: async () => '[]' } });
  deps.jira.getIssue = async (key) => ({
    id: '100', key, summary: 's', descriptionText: ISSUE_TEXT, statusCategory: 'done', updatedAt: NOW, assignee: alice, reporter: bob, projectId: '10', projectKey: 'MOB',
    links: [{ key: 'MOB-2', summary: 'Blocker', relation: 'blockedBy', statusCategory: 'indeterminate', assignee: null }],
  });
  const r = await analyzeIssue('MOB-1', deps);
  assert.ok(r.findings.some((f) => f.code === 'done-with-open-blocker'));
  assert.equal(r.status, 'Not ready');
});

test('a ticket with no acceptance criteria and no page loses completeness points', async () => {
  const { deps } = makeDeps();
  deps.jira.getRemoteLinks = async () => [];
  deps.jira.getIssue = async (key) => ({ id: '1', key, summary: 'Do the thing', descriptionText: 'short', statusCategory: 'new', updatedAt: NOW, assignee: null, reporter: bob, projectId: '10', projectKey: 'MOB', links: [] });
  const r = await analyzeIssue('MOB-3', deps);
  assert.equal(r.components.completeness.score, 0);
  assert.notEqual(r.status, 'Agent-Ready');
});

test('an unsupported graph query is noted but does not make the result incomplete', async () => {
  const { deps } = makeDeps({
    llm: { pickModel: async () => 'm', compare: async () => '[]' },
    twg: { readAll: async (label) => (label === 'hierarchy' ? { nodes: [], incomplete: false, unsupported: true, errors: [] } : { nodes: [], incomplete: false, errors: [] }) },
  });
  const r = await analyzeIssue('MOB-1', deps);
  assert.equal(r.final, true);
  assert.ok(r.notes.some((n) => /does not support the "hierarchy" query/.test(n)));
});

test('graph hierarchy items not present in Jira links are added as related, with provenance', async () => {
  const { deps } = makeDeps({
    llm: { pickModel: async () => 'm', compare: async () => '[]' },
    twg: { readAll: async (label) => (label === 'hierarchy' ? { nodes: [{ key: 'MOB-77', summary: 'Graph only', status: { statusCategory: { key: 'new' } }, assignee: null }], incomplete: false, errors: [] } : { nodes: [], incomplete: false, errors: [] }) },
  });
  const r = await analyzeIssue('MOB-1', deps);
  const item = r.pack.linkedItems.find((i) => i.key === 'MOB-77');
  assert.equal(item.source, 'teamwork-graph');
  assert.equal(item.relation, 'related');
});

test('an archived or trashed spec page raises a finding so a stale spec is not trusted silently', async () => {
  const { deps } = makeDeps({ llm: { pickModel: async () => 'm', compare: async () => '[]' } });
  deps.confluence.getPage = async (id) => ({ id, title: 'Old policy', status: 'archived', lastModifiedAt: NOW - DAY, text: 'Session tokens expire after 7 days.' });
  const r = await analyzeIssue('MOB-1', deps);
  const f = r.findings.find((x) => x.code === 'page-not-current');
  assert.ok(f);
  assert.equal(f.severity, 'medium');
  assert.match(f.title, /archived/);
});

test('current and draft pages do not raise the not-current finding', async () => {
  for (const status of ['current', 'draft', undefined]) {
    const { deps } = makeDeps({ llm: { pickModel: async () => 'm', compare: async () => '[]' } });
    deps.confluence.getPage = async (id) => ({ id, title: 'P', status, lastModifiedAt: NOW - DAY, text: 'Session tokens expire after 7 days.' });
    const r = await analyzeIssue('MOB-1', deps);
    assert.equal(r.findings.some((x) => x.code === 'page-not-current'), false, String(status));
  }
});

test('every cache write carries an expiry of at most 24 hours (results hold display names)', async () => {
  const { deps, ttls } = makeDeps();
  await analyzeIssue('MOB-1', deps);
  assert.ok(ttls.length >= 2, 'expected a result write and a model write');
  const hours = (t) => (t.unit === 'HOURS' ? t.value : t.unit === 'MINUTES' ? t.value / 60 : t.unit === 'SECONDS' ? t.value / 3600 : Infinity);
  for (const w of ttls) {
    assert.ok(w.ttl, `no ttl on ${w.key}`);
    assert.ok(hours(w.ttl) <= 24, `${w.key} lives longer than 24h`);
  }
  assert.deepEqual(ttls.find((w) => w.key.startsWith('result:')).ttl, RESULT_TTL);
  assert.deepEqual(ttls.find((w) => w.key.startsWith('llm:')).ttl, LLM_TTL);
});
