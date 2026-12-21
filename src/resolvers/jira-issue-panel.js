import ResolverImport from '@forge/resolver';
import * as forgeApi from '@forge/api';
import { kvs } from '@forge/kvs';
import { chat, list } from '@forge/llm';
import { createTwgClient } from '../core/twg.js';

// Interop guard: depending on the bundler's module handling, a CommonJS default import can arrive
// wrapped in a namespace object. Unwrap it so `new Resolver()` and `api.asUser()` always work.
const Resolver = ResolverImport.default ?? ResolverImport;
const api = forgeApi.default ?? forgeApi;
const route = forgeApi.route ?? api.route;

const resolver = new Resolver();

// ---- helpers -------------------------------------------------------------

/** Transport used by the core graph client: runs as the invoking user. */
const twgRequest = async (query, variables) => {
  const res = await api.asUser().requestTeamworkGraph(query, variables);
  return res.json();
};

const short = (v, n = 1500) => {
  const s = typeof v === 'string' ? v : JSON.stringify(v);
  return s.length > n ? `${s.slice(0, n)}...(truncated)` : s;
};

async function step(results, name, fn) {
  const t0 = Date.now();
  try {
    const out = await fn();
    results.push({ name, ok: true, ms: Date.now() - t0, out });
  } catch (err) {
    results.push({ name, ok: false, ms: Date.now() - t0, error: short(String(err?.message ?? err), 600) });
  }
}

// ---- Phase 0 spike: one probe per platform assumption --------------------

resolver.define('probe', async ({ context, payload }) => {
  const cloudId = context.cloudId;
  const issue = context.extension?.issue ?? {};
  const requested = typeof payload?.issueKey === 'string' ? payload.issueKey.trim().toUpperCase() : undefined;
  const issueKey = requested && /^[A-Z][A-Z0-9_]+-\d+$/.test(requested) ? requested : issue.key;
  if (!issueKey) return { issueKey: null, results: [{ name: 'input', ok: false, ms: 0, error: 'No valid issue key supplied' }] };
  const results = [];
  const twg = createTwgClient({ request: twgRequest, prefix: 'ripplecontext' });
  let issueAri;
  let projectAri;
  let accountAri = context.accountId ? `ari:cloud:identity::user/${context.accountId}` : null;

  await step(results, 'context', async () => ({ cloudId, issueKey, issueId: issue.id, projectId: issue.projectId, accountId: context.accountId }));

  await step(results, 'jira-issue-rest', async () => {
    const r = await api.asUser().requestJira(route`/rest/api/3/issue/${issueKey}?fields=summary,status,assignee,reporter,project,issuelinks,updated,description,labels`);
    const j = await r.json();
    issueAri = `ari:cloud:jira:${cloudId}:issue/${j.id}`;
    projectAri = `ari:cloud:jira:${cloudId}:project/${j.fields?.project?.id}`;
    return { status: r.status, key: j.key, id: j.id, summary: j.fields?.summary, links: (j.fields?.issuelinks ?? []).length, projectId: j.fields?.project?.id };
  });

  await step(results, 'twg-echo', async () => {
    const r = await twg.run('echoProbe', 'query OP { echo(myString: "ripple") }');
    return { data: r.data, incomplete: r.incomplete, errors: r.errors };
  });

  await step(results, 'twg-hierarchy', async () => {
    const q = `query OP($id: ID!, $first: Int, $after: String) {
      jiraWorkItemHierarchy(id: $id, first: $first, after: $after) {
        edges { node { __typename ... on JiraWorkItem { id title } } }
        pageInfo { hasNextPage endCursor }
      }
    }`;
    const r = await twg.readAll('hierarchy', q, { id: issueAri }, 'jiraWorkItemHierarchy', 1);
    return { count: r.nodes.length, sample: r.nodes.slice(0, 3), incomplete: r.incomplete, errors: r.errors };
  });

  await step(results, 'twg-comments', async () => {
    const q = `query OP($id: ID!, $first: Int, $after: String) {
      jiraWorkItemComments(id: $id, since: "P365D", first: $first, after: $after) {
        edges { node { __typename ... on JiraWorkItemComment { id createdAt } } }
        pageInfo { hasNextPage endCursor }
      }
    }`;
    const r = await twg.readAll('comments', q, { id: issueAri }, 'jiraWorkItemComments', 1);
    return { count: r.nodes.length, sample: r.nodes.slice(0, 2), incomplete: r.incomplete, errors: r.errors };
  });

  await step(results, 'twg-teams-by-space', async () => {
    const q = `query OP($id: ID!, $first: Int, $after: String) {
      atlassianTeamsBySpace(spaceAri: $id, first: $first, after: $after) {
        edges { node { __typename ... on AtlassianTeam { id displayName } } }
        pageInfo { hasNextPage endCursor }
      }
    }`;
    const r = await twg.readAll('teamsBySpace', q, { id: projectAri }, 'atlassianTeamsBySpace', 1);
    return { count: r.nodes.length, sample: r.nodes.slice(0, 3), incomplete: r.incomplete, errors: r.errors };
  });

  await step(results, 'twg-user-teams', async () => {
    const q = `query OP($userId: ID!, $first: Int, $after: String) {
      atlassianUserInTeams(userId: $userId, first: $first, after: $after) {
        edges { node { __typename ... on AtlassianTeam { id displayName } } }
        pageInfo { hasNextPage endCursor }
      }
    }`;
    const r = await twg.readAll('userTeams', q, { userId: accountAri }, 'atlassianUserInTeams', 1);
    return { count: r.nodes.length, sample: r.nodes.slice(0, 3), incomplete: r.incomplete, errors: r.errors };
  });

  await step(results, 'jira-remote-links', async () => {
    const r = await api.asUser().requestJira(route`/rest/api/3/issue/${issueKey}/remotelink`);
    const j = await r.json();
    return { status: r.status, count: Array.isArray(j) ? j.length : 0, urls: (Array.isArray(j) ? j : []).slice(0, 5).map((x) => x.object?.url) };
  });

  await step(results, 'confluence-search', async () => {
    const cql = `text ~ "${issueKey}" and type = page`;
    const r = await api.asUser().requestConfluence(route`/wiki/rest/api/search?cql=${cql}&limit=5`);
    const j = await r.json();
    return { status: r.status, count: j.results?.length ?? 0, titles: (j.results ?? []).map((x) => x.title ?? x.content?.title), message: j.message };
  });

  await step(results, 'kvs-roundtrip', async () => {
    const key = `probe:${Date.now()}`;
    await kvs.set(key, { hello: 'ripple', at: Date.now() });
    const got = await kvs.get(key);
    await kvs.delete(key);
    return { got };
  });

  await step(results, 'llm-models', async () => {
    const m = await list();
    return { models: (m.models ?? []).map((x) => `${x.model}:${x.status}:${x.class}`) };
  });

  await step(results, 'llm-chat', async () => {
    const models = (await list()).models ?? [];
    const pick = models.find((x) => x.status === 'active' && x.class === 'haiku') ?? models.find((x) => x.status === 'active');
    if (!pick) throw new Error('no active model');
    const r = await chat({ model: pick.model, messages: [{ role: 'user', content: 'Reply with only this JSON: {"ok":true}' }], max_completion_tokens: 30 });
    return { model: pick.model, content: short(r.choices?.[0]?.message?.content, 200), usage: r.usage };
  });

  console.log('RIPPLE_PROBE_RESULT', JSON.stringify(results));
  return { issueKey, results: results.map((r) => ({ name: r.name, ok: r.ok, ms: r.ms, out: r.out && short(r.out, 400), error: r.error })) };
});

export const handler = resolver.getDefinitions();
