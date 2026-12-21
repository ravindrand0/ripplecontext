// Teamwork Graph client wrapper. The actual transport is injected so the same code runs
// in the panel (requestTeamworkGraph from @forge/bridge) and in backend functions
// (api.asUser().requestTeamworkGraph), and so it can be tested offline.
//
// Rules from the platform documentation and field reports:
// - Every operation needs a name "prefix_operation" (prefix >= 3 chars, operation >= 4).
//   An unnamed operation returns HTTP 200 with an error in the body, so errors are always inspected.
// - Curated connections return at most 25 rows per page.
// - A rate-limited call can return zero rows. That must be reported as incomplete, never as empty.

export const PAGE_SIZE = 25;

const defaultSleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function operationName(prefix, operation) {
  if (!/^[A-Za-z][A-Za-z0-9]{2,}$/.test(prefix ?? '')) throw new Error('operation prefix must be at least 3 alphanumeric characters');
  if (!/^[A-Za-z][A-Za-z0-9]{3,}$/.test(operation ?? '')) throw new Error('operation name must be at least 4 alphanumeric characters');
  return `${prefix}_${operation}`;
}

/** True when the platform says the call can be retried (rate limits, temporary permission-check outages). */
export function isRateLimited(errors) {
  return (errors ?? []).some((e) => {
    const text = `${e?.message ?? ''} ${e?.extensions?.classification ?? ''} ${e?.extensions?.code ?? ''}`;
    return /rate.?limit/i.test(text) || e?.extensions?.retryable === true;
  });
}

/** True when the platform reports the operation as not implemented. Retrying cannot help. */
export function isUnsupported(errors) {
  return (errors ?? []).some((e) => e?.extensions?.classification === 'OperationNotSupported');
}

/** Tiny semaphore so bursts of parallel graph calls do not trip the permission-check rate limit. */
function createLimiter(max) {
  let active = 0;
  const waiting = [];
  const next = () => {
    if (active >= max || waiting.length === 0) return;
    active++;
    const { fn, resolve, reject } = waiting.shift();
    fn().then(resolve, reject).finally(() => { active--; next(); });
  };
  return (fn) => new Promise((resolve, reject) => { waiting.push({ fn, resolve, reject }); next(); });
}

/**
 * @param {object} deps
 * @param {(query:string, variables:object) => Promise<{data?:object,errors?:Array}>} deps.request
 * @param {string} deps.prefix            operation name prefix, for example "ripplecontext"
 * @param {(ms:number)=>Promise<void>} [deps.sleep]
 * @param {number} [deps.maxRetries]
 */
export function createTwgClient({ request, prefix, sleep = defaultSleep, maxRetries = 3, concurrency = 2, backoffMs = [400, 1200, 2500] }) {
  const limit = createLimiter(concurrency);
  /** Run one named query. Never throws on API errors, returns { data, errors, incomplete }. */
  async function run(operation, queryTemplate, variables = {}) {
    const name = operationName(prefix, operation);
    const query = queryTemplate.replace(/query\s+OP\b/, `query ${name}`);
    let last;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        last = await limit(() => request(query, variables));
      } catch (err) {
        last = { data: null, errors: [{ message: String(err?.message ?? err) }] };
      }
      const errors = last?.errors ?? [];
      if (errors.length === 0) return { data: last?.data ?? null, errors: [], incomplete: false, unsupported: false };
      if (isUnsupported(errors)) return { data: null, errors, incomplete: true, unsupported: true };
      if (!isRateLimited(errors) || attempt === maxRetries) break;
      await sleep(backoffMs[Math.min(attempt, backoffMs.length - 1)]);
    }
    return { data: last?.data ?? null, errors: last?.errors ?? [], incomplete: true, unsupported: false };
  }

  /**
   * Read a curated connection page by page.
   * @param {string} field  root field name, for example "jiraWorkItemComments"
   * @returns {{nodes:Array, incomplete:boolean, errors:Array}}
   */
  async function readAll(operation, queryTemplate, variables, field, maxPages = 4) {
    const nodes = [];
    let after = null;
    for (let page = 0; page < maxPages; page++) {
      const r = await run(operation, queryTemplate, { ...variables, first: PAGE_SIZE, after });
      if (r.unsupported) return { nodes: [], incomplete: false, unsupported: true, errors: r.errors };
      if (r.incomplete) return { nodes, incomplete: true, unsupported: false, errors: r.errors };
      const conn = r.data?.[field];
      for (const edge of conn?.edges ?? []) if (edge?.node) nodes.push(edge.node);
      if (!conn?.pageInfo?.hasNextPage) return { nodes, incomplete: false, unsupported: false, errors: [] };
      after = conn.pageInfo.endCursor;
    }
    // More pages exist than we are willing to read: say so rather than pretending it is complete.
    return { nodes, incomplete: true, unsupported: false, errors: [{ message: `truncated after ${maxPages} pages` }] };
  }

  return { run, readAll };
}
