// Audit trail of write-backs, kept per issue in Forge storage. Last 20 entries.
import { kvs } from '@forge/kvs';

const key = (cloudId, issueKey) => `audit:${cloudId}:${issueKey}`;

export async function appendAudit(cloudId, issueKey, entry) {
  const log = (await kvs.get(key(cloudId, issueKey)).catch(() => null)) ?? [];
  log.push({ ...entry, at: Date.now() });
  await kvs.set(key(cloudId, issueKey), log.slice(-20));
}

export async function readAudit(cloudId, issueKey, limit = 5) {
  const log = (await kvs.get(key(cloudId, issueKey)).catch(() => null)) ?? [];
  return log.slice(-limit).reverse();
}
