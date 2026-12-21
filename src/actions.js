// Rovo agent actions, also exposed as MCP tools through the rovo:mcp module.
// Rules: the user comes from the invocation context, never from model-supplied inputs.
// Output is compact JSON for the agent to explain.

import { analyzeIssue } from './service/analyze.js';
import { createForgeDeps } from './service/forge-deps.js';
import { parseIssueKey } from './core/validate.js';

async function run(payload, pick) {
  const issueKey = parseIssueKey(payload?.issueKey) ?? parseIssueKey(payload?.context?.jira?.issueKey);
  if (!issueKey) return { error: 'Provide a valid Jira issue key such as PROJ-123.' };
  const accountId = payload?.context?.accountId;
  const cloudId = payload?.context?.cloudId;
  if (!accountId || !cloudId) return { error: 'Cannot identify the current user or site for this request.' };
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

export const checkReadiness = (payload) => run(payload, brief);

export const getBlastRadius = (payload) =>
  run(payload, (r) => ({
    issueKey: r.issueKey,
    complete: r.final,
    incompleteSources: r.pack.incomplete,
    blastRadiusGaps: r.pack.degraded,
    affected: r.blast.slice(0, 20).map((b) => ({ type: b.type, name: b.name, why: b.reasons.slice(0, 2) })),
  }));

export const getContextPack = (payload) =>
  run(payload, (r) => ({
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
