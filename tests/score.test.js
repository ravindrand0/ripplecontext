import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeScore } from '../src/core/score.js';

const DAY = 24 * 60 * 60 * 1000;
const now = Date.UTC(2026, 11, 21);

const cleanPack = () => ({
  issue: { hasAcceptanceCriteria: true, hasAssignee: true, descriptionLength: 400, updatedAt: now - 2 * DAY },
  linkedPages: [{ id: 'p1', title: 'Spec', lastModifiedAt: now - 5 * DAY }],
  blockers: [],
  incomplete: [],
});

test('a clean ticket scores 100 and is Agent-Ready', () => {
  const r = computeScore({ pack: cleanPack(), now });
  assert.equal(r.score, 100);
  assert.equal(r.status, 'Agent-Ready');
  assert.equal(r.final, true);
});

test('missing acceptance criteria, assignee, short description and no page each cost points', () => {
  const pack = cleanPack();
  pack.issue = { hasAcceptanceCriteria: false, hasAssignee: false, descriptionLength: 10, updatedAt: now };
  pack.linkedPages = [];
  const r = computeScore({ pack, now });
  assert.equal(r.components.completeness.score, 0); // 30 - 12 - 6 - 6 - 6
  assert.equal(r.score, 70);
  assert.equal(r.status, 'Needs work');
});

test('a high finding forces Not ready even when the numeric score is high', () => {
  const r = computeScore({ pack: cleanPack(), findings: [{ severity: 'high', title: 'expiry mismatch' }], now });
  assert.equal(r.components.consistency.score, 15);
  assert.equal(r.score, 85);
  assert.equal(r.status, 'Not ready');
});

test('consistency never goes below zero', () => {
  const findings = Array.from({ length: 5 }, () => ({ severity: 'high' }));
  const r = computeScore({ pack: cleanPack(), findings, now });
  assert.equal(r.components.consistency.score, 0);
});

test('a page much older than the issue costs freshness points, capped at 15', () => {
  const pack = cleanPack();
  pack.issue.updatedAt = now;
  pack.linkedPages = Array.from({ length: 6 }, (_, i) => ({ id: `p${i}`, title: `P${i}`, lastModifiedAt: now - 120 * DAY }));
  const r = computeScore({ pack, now });
  const stalePoints = r.components.freshness.lost.filter((l) => /older than the issue/.test(l.reason)).reduce((a, l) => a + l.points, 0);
  assert.equal(stalePoints, 15);
});

test('all linked pages untouched for 180 days costs 5 once', () => {
  const pack = cleanPack();
  pack.issue.updatedAt = now - 200 * DAY;
  pack.linkedPages = [{ id: 'p', title: 'Old', lastModifiedAt: now - 190 * DAY }];
  const r = computeScore({ pack, now });
  assert.equal(r.components.freshness.score, 20);
});

test('a stale open blocker costs 5', () => {
  const pack = cleanPack();
  pack.blockers = [{ key: 'A-1', open: true, updatedAt: now - 40 * DAY }];
  assert.equal(computeScore({ pack, now }).components.freshness.score, 20);
  pack.blockers = [{ key: 'A-1', open: false, updatedAt: now - 40 * DAY }];
  assert.equal(computeScore({ pack, now }).components.freshness.score, 25);
});

test('unowned blast entries cost 3 each up to 9', () => {
  const blast = Array.from({ length: 5 }, () => ({ owned: false }));
  const r = computeScore({ pack: cleanPack(), blast, now });
  assert.equal(r.components.impact.score, 6);
});

test('an incomplete source blocks Agent-Ready and marks the result not final', () => {
  const pack = cleanPack();
  pack.incomplete = ['teamwork-graph'];
  const r = computeScore({ pack, now });
  assert.equal(r.final, false);
  assert.equal(r.components.impact.score, 9);
  assert.equal(r.status, 'Needs work');
});

test('score below 50 is Not ready', () => {
  const pack = cleanPack();
  pack.issue = { hasAcceptanceCriteria: false, hasAssignee: false, descriptionLength: 0, updatedAt: now };
  pack.linkedPages = [];
  const findings = [{ severity: 'medium' }, { severity: 'medium' }, { severity: 'medium' }, { severity: 'medium' }];
  const r = computeScore({ pack, findings, blast: [{ owned: false }, { owned: false }, { owned: false }], now });
  assert.ok(r.score < 50, `score ${r.score}`);
  assert.equal(r.status, 'Not ready');
});

test('scoring is deterministic', () => {
  const args = { pack: cleanPack(), findings: [{ severity: 'low' }], now };
  assert.deepEqual(computeScore(args), computeScore(args));
});

test('degraded graph data costs impact points but does not block Agent-Ready', () => {
  const pack = cleanPack();
  pack.degraded = ['teamwork-graph:hierarchy'];
  const r = computeScore({ pack, now });
  assert.equal(r.final, true);
  assert.equal(r.components.impact.score, 9);
  assert.equal(r.status, 'Agent-Ready');
});

test('the unowned-entry reason uses correct grammar', () => {
  const one = computeScore({ pack: cleanPack(), blast: [{ owned: false }], now });
  assert.match(one.components.impact.lost[0].reason, /1 affected entry has no owner/);
});
