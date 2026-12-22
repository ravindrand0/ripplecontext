// Finds the invoking user and site for a Forge action. Rovo agent calls put them in payload.context.
// Calls arriving through MCP may carry them only in the function context (principal, installContext).
// Pure function so it can be tested. Never trusts model-supplied inputs: only context objects are read.

const UUID = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i;

export function resolveIdentity(payload, ctx) {
  const pc = payload?.context ?? {};
  const accountId = pc.accountId ?? ctx?.principal?.accountId ?? ctx?.accountId ?? undefined;
  let cloudId = pc.cloudId ?? ctx?.cloudId ?? undefined;
  if (!cloudId && typeof ctx?.installContext === 'string') cloudId = ctx.installContext.match(UUID)?.[1];
  if (!cloudId && typeof ctx?.installation?.contexts?.[0]?.cloudId === 'string') cloudId = ctx.installation.contexts[0].cloudId;
  return { accountId, cloudId };
}

/** Key names only (never values) so a failure can be diagnosed from logs without leaking data. */
export function describeShape(payload, ctx) {
  const keys = (o) => (o && typeof o === 'object' ? Object.keys(o).sort() : []);
  return {
    payload: keys(payload),
    payloadContext: keys(payload?.context),
    ctx: keys(ctx),
    principal: keys(ctx?.principal),
    installContextType: typeof ctx?.installContext,
    installContext: typeof ctx?.installContext === 'string' ? ctx.installContext.slice(0, 80) : undefined,
  };
}
