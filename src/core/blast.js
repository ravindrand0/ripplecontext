// Blast radius ranking. Takes raw affected-entry candidates and returns a bounded,
// deterministic, explained list. Graph reading lives elsewhere.

/** Relation strength, higher means more directly affected. */
export const RELATION_WEIGHT = Object.freeze({
  assignee: 100,
  blocks: 90,
  blockedBy: 85,
  teamAssigned: 80,
  parent: 70,
  child: 70,
  linkedPageOwner: 60,
  mentioned: 45,
  commenter: 35,
  reporter: 30,
  related: 25,
});

/** Human wording for the reason shown next to each entry. */
export const RELATION_LABEL = Object.freeze({
  assignee: 'Assigned', blocks: 'Blocks', blockedBy: 'Blocked by', teamAssigned: 'Team', parent: 'Parent', child: 'Child',
  linkedPageOwner: 'Page owner', mentioned: 'Page contributor', commenter: 'Commenter', reporter: 'Reporter', related: 'Related',
});

const LIMITS = Object.freeze({ person: 15, team: 5, item: 10, page: 5 });

/**
 * @param {Array<{type:'person'|'team'|'item'|'page', id:string, name:string, relation:string,
 *                path:string[], hops:number, owned?:boolean}>} candidates
 * @returns ranked entries, each with `reasons` (all distinct explanations) and a numeric `rank`.
 */
export function rankBlast(candidates, limits = LIMITS) {
  const byKey = new Map();
  for (const c of candidates ?? []) {
    if (!c || !c.id || !c.type) continue;
    const base = RELATION_WEIGHT[c.relation] ?? 10;
    const rank = base / Math.max(1, c.hops ?? 1);
    const key = `${c.type}:${c.id}`;
    const reason = `${RELATION_LABEL[c.relation] ?? c.relation}: ${(c.path ?? []).join(' > ') || c.name}`;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, { type: c.type, id: c.id, name: c.name, rank, owned: c.owned, reasons: [reason] });
    } else {
      if (!existing.reasons.includes(reason)) existing.reasons.push(reason);
      existing.rank = Math.max(existing.rank, rank) + 1; // a second independent route adds a little weight
      if (existing.owned === undefined) existing.owned = c.owned;
    }
  }
  const grouped = {};
  for (const e of byKey.values()) (grouped[e.type] ??= []).push(e);
  const out = [];
  for (const [type, list] of Object.entries(grouped)) {
    list.sort((a, b) => b.rank - a.rank || a.id.localeCompare(b.id));
    out.push(...list.slice(0, limits[type] ?? 10));
  }
  return out.sort((a, b) => b.rank - a.rank || a.type.localeCompare(b.type) || a.id.localeCompare(b.id));
}
