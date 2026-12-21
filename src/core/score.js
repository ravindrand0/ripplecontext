// Readiness score. Pure and deterministic: the same input always gives the same output.
// Model and weights are documented in docs/02-architecture-design.md section 5.

export const DEFAULT_CONFIG = Object.freeze({
  threshold: 80,
  notReadyBelow: 50,
  maxPoints: { completeness: 30, freshness: 25, consistency: 30, impact: 15 },
  completeness: { noAcceptanceCriteria: 12, noAssignee: 6, shortDescription: 6, noLinkedPage: 6, minDescriptionLength: 200 },
  freshness: { pageBehindIssueDays: 90, perStalePage: 5, maxStalePages: 15, pageUntouchedDays: 180, untouched: 5, staleBlockerDays: 30, staleBlocker: 5 },
  consistency: { high: 15, medium: 8, low: 3 },
  impact: { perUnownedEntry: 3, maxUnowned: 9, incompleteGraph: 6 },
});

const DAY_MS = 24 * 60 * 60 * 1000;
const days = (from, to) => (to - from) / DAY_MS;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

/**
 * @param {object} input
 * @param {object} input.pack      { issue:{hasAcceptanceCriteria,hasAssignee,descriptionLength,updatedAt},
 *                                   linkedPages:[{id,title,lastModifiedAt}],
 *                                   blockers:[{key,open,updatedAt}], incomplete:[string] }
 * @param {Array}  input.findings  [{severity:'high'|'medium'|'low', ...}]
 * @param {Array}  input.blast     [{owned:boolean, ...}]
 * @param {number} input.now       epoch ms (passed in so the function stays pure)
 * @param {object} [input.config]
 */
export function computeScore({ pack, findings = [], blast = [], now, config = DEFAULT_CONFIG }) {
  const c = config;
  const lost = { completeness: [], freshness: [], consistency: [], impact: [] };
  const take = (area, points, reason) => lost[area].push({ points, reason });

  const issue = pack.issue ?? {};
  if (!issue.hasAcceptanceCriteria) take('completeness', c.completeness.noAcceptanceCriteria, 'No acceptance criteria');
  if (!issue.hasAssignee) take('completeness', c.completeness.noAssignee, 'No assignee');
  if ((issue.descriptionLength ?? 0) < c.completeness.minDescriptionLength) take('completeness', c.completeness.shortDescription, 'Description is short');
  const pages = pack.linkedPages ?? [];
  if (pages.length === 0) take('completeness', c.completeness.noLinkedPage, 'No linked spec page');

  const f = c.freshness;
  let staleTotal = 0;
  for (const p of pages) {
    if (days(p.lastModifiedAt, issue.updatedAt ?? now) > f.pageBehindIssueDays && staleTotal < f.maxStalePages) {
      const pts = Math.min(f.perStalePage, f.maxStalePages - staleTotal);
      staleTotal += pts;
      take('freshness', pts, `Page "${p.title}" is older than the issue by more than ${f.pageBehindIssueDays} days`);
    }
  }
  if (pages.length > 0 && pages.every((p) => days(p.lastModifiedAt, now) > f.pageUntouchedDays)) {
    take('freshness', f.untouched, `No linked page edited in ${f.pageUntouchedDays} days`);
  }
  if ((pack.blockers ?? []).some((b) => b.open && days(b.updatedAt, now) > f.staleBlockerDays)) {
    take('freshness', f.staleBlocker, `A blocker has not moved in ${f.staleBlockerDays} days`);
  }

  for (const x of findings) {
    const pts = c.consistency[x.severity];
    if (pts) take('consistency', pts, `${x.severity} finding: ${x.title ?? x.code ?? 'unspecified'}`);
  }

  const unowned = blast.filter((b) => b.owned === false).length;
  if (unowned > 0) take('impact', Math.min(unowned * c.impact.perUnownedEntry, c.impact.maxUnowned), `${unowned} affected ${unowned === 1 ? 'entry has' : 'entries have'} no owner`);
  const incomplete = pack.incomplete ?? [];
  const degraded = pack.degraded ?? [];
  // Gating gaps block Agent-Ready. Enrichment gaps (graph data) only cost impact points and show a warning.
  if (incomplete.length + degraded.length > 0) take('impact', c.impact.incompleteGraph, `Unavailable sources: ${[...incomplete, ...degraded].join(', ')}`);

  const components = {};
  let score = 0;
  for (const area of Object.keys(lost)) {
    const max = c.maxPoints[area];
    const sum = lost[area].reduce((a, l) => a + l.points, 0);
    const got = clamp(max - sum, 0, max);
    components[area] = { max, score: got, lost: lost[area] };
    score += got;
  }

  const hasHigh = findings.some((x) => x.severity === 'high');
  let status;
  if (score < c.notReadyBelow || hasHigh) status = 'Not ready';
  else if (score >= c.threshold && incomplete.length === 0) status = 'Agent-Ready';
  else status = 'Needs work';

  return { score, status, final: incomplete.length === 0, components };
}
