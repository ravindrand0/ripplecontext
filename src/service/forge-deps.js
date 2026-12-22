// Real platform adapters for analyzeIssue. Everything runs as the invoking user (asUser).

import * as forgeApi from '@forge/api';
import { kvs } from '@forge/kvs';
import { chat, list } from '@forge/llm';
import { createTwgClient } from '../core/twg.js';
import { adfToText, storageToText } from '../core/text.js';
import { parseIssueKey } from '../core/validate.js';

// Interop guard: a CommonJS default import can arrive wrapped depending on bundler settings.
export const api = forgeApi.default ?? forgeApi;
export const route = forgeApi.route ?? api.route;

const FIELDS = 'summary,description,status,assignee,reporter,updated,issuelinks,project,labels';
const person = (u) => (u?.accountId ? { accountId: u.accountId, name: u.displayName ?? u.accountId } : null);
const statusCat = (f) => f?.status?.statusCategory?.key;

async function jiraJson(path) {
  const r = await api.asUser().requestJira(path);
  if (r.status === 404 || r.status === 403 || r.status === 401) return null;
  if (!r.ok) throw new Error(`Jira ${r.status}`);
  return r.json();
}

function normaliseLinks(fields) {
  const out = [];
  for (const l of fields.issuelinks ?? []) {
    const isBlocks = l.type?.name === 'Blocks';
    const other = l.inwardIssue ?? l.outwardIssue;
    if (!other?.key) continue;
    const relation = isBlocks ? (l.inwardIssue ? 'blockedBy' : 'blocks') : 'related';
    out.push({ key: other.key, summary: other.fields?.summary, relation, statusCategory: statusCat(other.fields), assignee: null });
  }
  return out;
}

export async function createForgeDeps({ cloudId, accountId }) {
  const info = await jiraJson(route`/rest/api/3/serverInfo`);
  const siteHost = info?.baseUrl ? new URL(info.baseUrl).hostname : undefined;

  const jira = {
    async myself() {
      const j = await jiraJson(route`/rest/api/3/myself`);
      if (!j) throw new Error('Jira did not return the current user');
      return { accountId: j.accountId, name: j.displayName };
    },
    async getIssue(key) {
      const j = await jiraJson(route`/rest/api/3/issue/${key}?fields=${FIELDS}`);
      if (!j) return null;
      const f = j.fields ?? {};
      return {
        id: j.id, key: j.key, summary: f.summary ?? '', descriptionText: adfToText(f.description), statusCategory: statusCat(f),
        updatedAt: Date.parse(f.updated), assignee: person(f.assignee), reporter: person(f.reporter),
        projectId: f.project?.id, projectKey: f.project?.key, labels: f.labels ?? [], links: normaliseLinks(f),
      };
    },
    async getIssuesByKeys(keys) {
      const safe = keys.map(parseIssueKey).filter(Boolean);
      const out = new Map();
      if (safe.length === 0) return out;
      const r = await api.asUser().requestJira(route`/rest/api/3/search/jql`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ jql: `key in (${safe.join(',')})`, fields: ['summary', 'status', 'assignee', 'updated'], maxResults: 50 }),
      });
      if (!r.ok) return out;
      const j = await r.json();
      for (const i of j.issues ?? []) out.set(i.key, { summary: i.fields.summary, statusCategory: statusCat(i.fields), assignee: person(i.fields.assignee), updatedAt: Date.parse(i.fields.updated) });
      return out;
    },
    async getRemoteLinks(key) {
      const j = await jiraJson(route`/rest/api/3/issue/${key}/remotelink`);
      return (Array.isArray(j) ? j : []).map((x) => ({ url: x.object?.url, title: x.object?.title })).filter((x) => x.url);
    },
    async getCommentAuthors(key) {
      const j = await jiraJson(route`/rest/api/3/issue/${key}/comment?maxResults=50`);
      const seen = new Map();
      for (const c of j?.comments ?? []) { const p = person(c.author); if (p && !seen.has(p.accountId)) seen.set(p.accountId, p); }
      return [...seen.values()];
    },
  };

  const confluence = {
    async searchPages(issueKey, limit) {
      const key = parseIssueKey(issueKey);
      if (!key) return [];
      const cql = `text ~ "${key}" and type = page`;
      const r = await api.asUser().requestConfluence(route`/wiki/rest/api/search?cql=${cql}&limit=${limit}`);
      if (!r.ok) return [];
      const j = await r.json();
      return (j.results ?? []).map((x) => ({ id: x.content?.id, title: x.title ?? x.content?.title })).filter((x) => x.id);
    },
    async ping() {
      const r = await api.asUser().requestConfluence(route`/wiki/rest/api/search?cql=${'type = page'}&limit=1`);
      if (!r.ok) throw new Error(`Confluence ${r.status}`);
      return ((await r.json()).results ?? []).length;
    },
    async getPage(id) {
      if (!/^\d+$/.test(String(id))) return null;
      const r = await api.asUser().requestConfluence(route`/wiki/api/v2/pages/${id}?body-format=storage`);
      if (!r.ok) return null;
      const j = await r.json();
      return { id: String(j.id), title: j.title ?? `Page ${id}`, status: j.status, lastModifiedAt: Date.parse(j.version?.createdAt ?? j.createdAt), text: storageToText(j.body?.storage?.value) };
    },
  };

  const llm = {
    async pickModel() {
      const models = (await list()).models ?? [];
      const active = models.filter((m) => m.status === 'active');
      const haiku = active.filter((m) => m.class === 'haiku').sort((a, b) => a.model.localeCompare(b.model));
      const pick = haiku[0] ?? active[0];
      if (!pick) throw new Error('No active Forge LLM model available');
      return pick.model;
    },
    async compare(model, system, user) {
      const r = await chat({ model, messages: [{ role: 'system', content: system }, { role: 'user', content: user }], max_completion_tokens: 900 });
      console.log('RIPPLE_LLM_USAGE', JSON.stringify({ model, usage: r.usage }));
      return r.choices?.[0]?.message?.content;
    },
  };

  const twg = createTwgClient({
    prefix: 'ripplecontext',
    request: async (query, variables) => (await api.asUser().requestTeamworkGraph(query, variables)).json(),
  });

  const cache = {
    get: (k) => kvs.get(k),
    // ttl is { value, unit }. Every cache entry must expire so no display names are kept for long.
    set: (k, v, ttl) => kvs.set(k, v, ttl ? { ttl } : undefined),
    delete: (k) => kvs.delete(k),
  };

  return { cloudId, accountId, siteHost, jira, confluence, twg, llm, cache, now: Date.now };
}

/** Write helpers used by approved fixes. Both run as the user. */
export async function addComment(issueKey, adfBody) {
  const r = await api.asUser().requestJira(route`/rest/api/3/issue/${issueKey}/comment`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ body: adfBody }),
  });
  if (!r.ok) throw new Error(`Could not add comment (${r.status})`);
  return r.json();
}

export async function addLabel(issueKey, label) {
  const r = await api.asUser().requestJira(route`/rest/api/3/issue/${issueKey}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ update: { labels: [{ add: label }] } }),
  });
  if (!r.ok) throw new Error(`Could not add label (${r.status})`);
}
