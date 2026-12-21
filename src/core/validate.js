// Input validation and LLM output verification. No platform dependencies.

const ISSUE_KEY_RE = /^[A-Z][A-Z0-9_]+-\d+$/;
const MIN_QUOTE_LENGTH = 12;

/**
 * Parse an issue key supplied by a user or a model.
 * Returns the normalised key, or null when the value is not a valid Jira issue key.
 * Model-supplied values are never trusted for authorisation (the caller still reads
 * the issue as the invoking user), this only guards the format.
 */
export function parseIssueKey(input) {
  if (typeof input !== 'string') return null;
  const key = input.trim().toUpperCase();
  return ISSUE_KEY_RE.test(key) ? key : null;
}

/** Collapse whitespace and unify quote characters so quotes compare reliably. */
export function normaliseText(text) {
  if (typeof text !== 'string') return '';
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/** True when `quote` appears verbatim (after normalisation) in `text`. */
export function quoteAppearsIn(quote, text) {
  const q = normaliseText(quote);
  if (q.length < MIN_QUOTE_LENGTH) return false;
  return normaliseText(text).includes(q);
}

/**
 * Keep only findings whose two quotes are verbatim in the supplied source texts.
 * A finding the model made up cannot pass this check. Returns { kept, dropped }.
 */
export function verifyFindings(findings, issueText, pageText) {
  const kept = [];
  const dropped = [];
  for (const f of Array.isArray(findings) ? findings : []) {
    const ok =
      f &&
      quoteAppearsIn(f.claimFromIssue, issueText) &&
      quoteAppearsIn(f.claimFromPage, pageText) &&
      ['high', 'medium', 'low'].includes(f.severity);
    (ok ? kept : dropped).push(f);
  }
  return { kept, dropped };
}

/**
 * Validate the input of the write-back "report progress" tool. A write only happens when the caller
 * passes confirm === true, which the agent is instructed to set only after the user approved the text.
 */
export function validateProgressReport(input) {
  const issueKey = parseIssueKey(input?.issueKey);
  if (!issueKey) return { ok: false, error: 'Provide a valid Jira issue key such as PROJ-123.' };
  if (input?.confirm !== true) return { ok: false, error: 'Nothing was posted. Set confirm to true only after the user has approved this exact comment.' };
  const summary = typeof input?.summary === 'string' ? input.summary.trim() : '';
  if (summary.length < 5 || summary.length > 2000) return { ok: false, error: 'summary must be between 5 and 2000 characters.' };
  return { ok: true, issueKey, summary };
}
