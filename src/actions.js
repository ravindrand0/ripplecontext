// Rovo agent actions, also exposed as MCP tools through the rovo:mcp module.
// Rules: the user comes from the invocation context, never from model-supplied inputs.
// Output is compact JSON for the agent to explain.

import { analyzeIssue } from './service/analyze.js';
import { createForgeDeps } from './service/forge-deps.js';
import { parseIssueKey, validateProgressReport } from './core/validate.js';
import { resolveIdentity, describeShape } from './core/identity.js';
import { addComment } from './service/forge-deps.js';
import { appendAudit } from './service/audit.js';

async function run(payload, ctx, pick) {
  const issueKey = parseIssueKey(payload?.issueKey) ?? parseIssueKey(payload?.context?.jira?.issueKey);
  if (!issueKey) return { error: 'Provide a valid Jira issue key such as PROJ-123.' };
  const { accountId, cloudId } = resolveIdentity(payload, ctx);
  if (!accountId || !cloudId) {
    console.log('RIPPLE_IDENTITY_MISSING', JSON.stringify(describeShape(payload, ctx)));
    return { error: 'Cannot identify the current user or site for this request.' };
  }
  try {
    const deps = await createForgeDeps({ cloudId, accountId });
    const result = await analyzeIssue(issueKey, deps);
    if (!result.found) return { issueKey, error: result.error };
    return pick(result);
  } catch (err) {
    console.error('RIPPLE_ACTION_ERROR', String(err?.message ?? err));
    return { issueKey, error: `Analysis failed: ${String(err?.message ?? err).slice(0, 200)}` };
  }
}

const brief = (result) => ({
  issueKey: result.issueKey,
  summary: result.summary,
  status: result.status,
  score: result.score,
  complete: result.final,
  incompleteSources: result.pack.incomplete,
  blastRadiusGaps: result.pack.degraded,
  pointsLost: Object.fromEntries(Object.entries(result.components).map(([k, c]) => [k, c.lost.map((l) => `${l.reason} (-${l.points})`)])),
  findings: result.findings.map((f) => ({ severity: f.severity, title: f.title, ticketSays: f.claimFromIssue, pageSays: f.claimFromPage, suggestedFix: f.suggestedFix })),
  notes: result.notes,
});

export const checkReadiness = (payload, ctx) => run(payload, ctx, brief);

export const getBlastRadius = (payload, ctx) =>
  run(payload, ctx, (r) => ({
    issueKey: r.issueKey,
    complete: r.final,
    incompleteSources: r.pack.incomplete,
    blastRadiusGaps: r.pack.degraded,
    affected: r.blast.slice(0, 20).map((b) => ({ type: b.type, name: b.name, why: b.reasons.slice(0, 2) })),
  }));

export const getContextPack = (payload, ctx) =>
  run(payload, ctx, (r) => ({
    issueKey: r.issueKey,
    summary: r.summary,
    status: r.status,
    score: r.score,
    complete: r.final,
    incompleteSources: r.pack.incomplete,
    linkedWorkItems: r.pack.linkedItems,
    specPages: r.pack.pages,
    findings: r.findings.map((f) => ({ severity: f.severity, title: f.title })),
  }));

// Write tool. Posts a comment as the invoking user. Requires confirm === true (see validateProgressReport).
export async function reportProgress(payload, ctx) {
  const v = validateProgressReport({ ...payload, issueKey: payload?.issueKey ?? payload?.context?.jira?.issueKey });
  if (!v.ok) return { posted: false, error: v.error };
  const { accountId, cloudId } = resolveIdentity(payload, ctx);
  if (!accountId || !cloudId) {
    console.log('RIPPLE_IDENTITY_MISSING', JSON.stringify(describeShape(payload, ctx)));
    return { posted: false, error: 'Cannot identify the current user or site for this request.' };
  }
  try {
    await addComment(v.issueKey, { version: 1, type: 'doc', content: [
      { type: 'paragraph', content: [{ type: 'text', text: 'Progress update', marks: [{ type: 'strong' }] }] },
      { type: 'paragraph', content: [{ type: 'text', text: v.summary }] },
      { type: 'paragraph', content: [{ type: 'text', text: 'Posted through a RippleContext tool after the user approved this text.', marks: [{ type: 'em' }] }] },
    ] });
    await appendAudit(cloudId, v.issueKey, { by: accountId, action: 'report-progress' });
    return { posted: true, issueKey: v.issueKey };
  } catch (err) {
    return { posted: false, error: `Could not post the comment: ${String(err?.message ?? err).slice(0, 160)}` };
  }
}
