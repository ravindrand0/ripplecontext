// Seeds demo data for RippleContext on a Jira and Confluence site.
// Usage: FORGE_EMAIL=you@example.com FORGE_API_TOKEN=... SITE=your-site.atlassian.net node seed/seed.mjs
// Idempotent: does nothing if demo issues already exist (label "ripplecontext-demo").
// Set DRY_RUN=1 to check lookups (issue type, people) without creating anything.
// Credentials come from the environment only and are never written anywhere.

const { FORGE_EMAIL, FORGE_API_TOKEN, SITE = 'one-atlas-fzvz.atlassian.net', PROJECT = 'MOBL', SPACE_ID = '1703939' } = process.env;
if (!FORGE_EMAIL || !FORGE_API_TOKEN) throw new Error('Set FORGE_EMAIL and FORGE_API_TOKEN');

const base = `https://${SITE}`;
const headers = { Authorization: `Basic ${Buffer.from(`${FORGE_EMAIL}:${FORGE_API_TOKEN}`).toString('base64')}`, 'Content-Type': 'application/json', Accept: 'application/json' };

async function call(method, path, body) {
  const r = await fetch(base + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await r.text();
  if (!r.ok) throw new Error(`${method} ${path} -> ${r.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}

const p = (...parts) => ({ type: 'paragraph', content: parts.map((t) => (typeof t === 'string' ? { type: 'text', text: t } : t)) });
const link = (url) => ({ type: 'text', text: url, marks: [{ type: 'link', attrs: { href: url } }] });
const doc = (...content) => ({ version: 1, type: 'doc', content });

const existing = await call('POST', '/rest/api/3/search/jql', { jql: `project = ${PROJECT} AND labels = ripplecontext-demo ORDER BY created ASC`, fields: ['summary'], maxResults: 20 });
if (existing.issues.length > 0) {
  console.log('Demo data already exists:');
  for (const i of existing.issues) console.log(`  ${i.key}  ${i.fields.summary}  ${base}/browse/${i.key}`);
  process.exit(0);
}

// Portable: use any two people the site has, falling back to the current user.
const me = (await call('GET', '/rest/api/3/myself')).accountId;
const people = (await call('GET', '/rest/api/3/user/search?query=a&maxResults=10')).filter((u) => u.accountType === 'atlassian' && u.active).map((u) => u.accountId);
const mitch = people[0] ?? me;
const alana = people[1] ?? me;

// Pick the Task issue type of the target project instead of assuming an id.
const types = await call('GET', `/rest/api/3/issue/createmeta/${PROJECT}/issuetypes`);
const taskType = (types.issueTypes ?? types.values ?? []).find((t) => t.name === 'Task') ?? (types.issueTypes ?? types.values ?? []).find((t) => !t.subtask);
if (!taskType) throw new Error(`No usable issue type in project ${PROJECT}`);

if (process.env.DRY_RUN) {
  console.log(`Dry run OK: project ${PROJECT}, issue type "${taskType.name}" (${taskType.id}), people found: ${people.length}, current user: ${me}. Nothing was created.`);
  process.exit(0);
}

const page = await call('POST', '/wiki/api/v2/pages', {
  spaceId: SPACE_ID,
  status: 'current',
  title: 'Session token policy (RippleContext demo)',
  body: {
    representation: 'storage',
    value: '<h1>Session token policy</h1><p>Session tokens expire after 30 days of inactivity.</p><p>Refresh tokens rotate on every use and expire after 14 days.</p><p>Users are signed out on all devices when a token is revoked.</p>',
  },
});
const pageUrl = `${base}/wiki/pages/viewpage.action?pageId=${page.id}`;
console.log('Created page', pageUrl);

const create = async (summary, description, assignee) => {
  const r = await call('POST', '/rest/api/3/issue', {
    fields: { project: { key: PROJECT }, issuetype: { id: taskType.id }, summary, description, labels: ['ripplecontext-demo'], ...(assignee ? { assignee: { accountId: assignee } } : {}) },
  });
  return r.key;
};

const messy = await create(
  'DEMO: Implement session token expiry',
  doc(p('Session tokens must expire after 7 days of inactivity.'), p('Policy: ', link(pageUrl))),
);
const blocker = await create('DEMO: Token revocation API', doc(p('Add an API to revoke a session token for all devices.'), p('Needed before expiry can be enforced.')), mitch);
const clean = await create(
  'DEMO: Refresh token rotation',
  doc(
    p('Refresh tokens rotate on every use and expire after 14 days, as described in the session token policy: ', link(pageUrl)),
    p('Acceptance criteria: Given a valid refresh token, when it is used, then a new refresh token is issued and the previous one is rejected. Given a refresh token older than 14 days, when it is used, then the request fails with 401 and the user must sign in again.'),
    p('Rotation applies to all clients. Revoked tokens must not be accepted even if they have not expired. Add tests for rotation, reuse detection and expiry.'),
  ),
  alana,
);

// Jira reads this as "inwardIssue blocks outwardIssue", so the blocker is the inward issue.
await call('POST', '/rest/api/3/issueLink', { type: { name: 'Blocks' }, inwardIssue: { key: blocker }, outwardIssue: { key: messy } });
// The project auto-assigns new issues, so unassign the messy ticket explicitly.
await call('PUT', `/rest/api/3/issue/${messy}/assignee`, { accountId: null });
for (const key of [messy, clean]) {
  await call('POST', `/rest/api/3/issue/${key}/remotelink`, { object: { url: pageUrl, title: 'Session token policy (RippleContext demo)' } });
}
await call('POST', `/rest/api/3/issue/${messy}/comment`, { body: doc(p('Can we confirm the expiry value before starting?')) });

console.log('\nSeeded:');
console.log(`  ${messy}  messy: contradicts the policy page, no acceptance criteria, no assignee, blocked by ${blocker}`);
console.log(`  ${blocker}  open blocker`);
console.log(`  ${clean}  clean: consistent with the policy, has acceptance criteria and an assignee`);
for (const k of [messy, blocker, clean]) console.log(`  ${base}/browse/${k}`);
