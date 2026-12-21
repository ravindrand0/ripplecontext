import ResolverImport from '@forge/resolver';
import { analyzeIssue } from '../service/analyze.js';
import { createForgeDeps, addComment, addLabel } from '../service/forge-deps.js';
import { buildCommentAdf } from '../service/comment.js';
import { parseIssueKey } from '../core/validate.js';
import { appendAudit, readAudit } from '../service/audit.js';
import { runSelfTest } from '../service/selftest.js';
import { Q, ARI } from '../core/queries.js';
import { probe } from './probe.js';

// Interop guard: a CommonJS default import can arrive wrapped in a namespace object.
const Resolver = ResolverImport.default ?? ResolverImport;
const resolver = new Resolver();

const READY_LABEL = 'agent-ready';

function target({ context, payload }) {
  const issueKey = parseIssueKey(payload?.issueKey) ?? parseIssueKey(context?.extension?.issue?.key);
  if (!issueKey) throw new Error('No valid issue key. Use a key like PROJ-123.');
  if (!context?.accountId) throw new Error('Cannot identify the current user.');
  return { issueKey, cloudId: context.cloudId, accountId: context.accountId };
}

resolver.define('analyze', async (req) => {
  const { issueKey, cloudId, accountId } = target(req);
  const deps = await createForgeDeps({ cloudId, accountId });
  const result = await analyzeIssue(issueKey, { ...deps, skipCache: Boolean(req.payload?.force) });
  return result.found ? { ...result, audit: await readAudit(cloudId, issueKey) } : result;
});

// Setup check for new sites. Needs no issue key.
resolver.define('selfTest', async ({ context }) => {
  if (!context?.accountId) throw new Error('Cannot identify the current user.');
  const deps = await createForgeDeps({ cloudId: context.cloudId, accountId: context.accountId });
  return runSelfTest({ ...deps, queries: Q, userAri: ARI.user(context.accountId) });
});

// Write-backs: content is never taken from the browser, the analysis is recomputed server side.
resolver.define('postFindings', async (req) => {
  const { issueKey, cloudId, accountId } = target(req);
  const deps = await createForgeDeps({ cloudId, accountId });
  const result = await analyzeIssue(issueKey, deps);
  if (!result.found) throw new Error(result.error);
  await addComment(issueKey, buildCommentAdf(result));
  await appendAudit(cloudId, issueKey, { by: accountId, action: 'post-findings', status: result.status, score: result.score });
  return { ok: true };
});

resolver.define('markReady', async (req) => {
  const { issueKey, cloudId, accountId } = target(req);
  const deps = await createForgeDeps({ cloudId, accountId });
  const result = await analyzeIssue(issueKey, { ...deps, skipCache: true });
  if (!result.found) throw new Error(result.error);
  if (result.status !== 'Agent-Ready') throw new Error(`Not ready: status is ${result.status} (${result.score}/100).`);
  await addLabel(issueKey, READY_LABEL);
  await appendAudit(cloudId, issueKey, { by: accountId, action: 'mark-ready', status: result.status, score: result.score });
  return { ok: true, label: READY_LABEL };
});

resolver.define('probe', probe);

export const handler = resolver.getDefinitions();
