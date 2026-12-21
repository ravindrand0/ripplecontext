import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rankBlast } from '../src/core/blast.js';

const person = (id, relation, hops = 1, path = []) => ({ type: 'person', id, name: id, relation, hops, path, owned: true });

test('direct relations outrank distant ones', () => {
  const r = rankBlast([person('u1', 'commenter', 1), person('u2', 'assignee', 1), person('u3', 'assignee', 2)]);
  assert.deepEqual(r.map((e) => e.id), ['u2', 'u3', 'u1']);
});

test('duplicates merge, keep every reason and gain a little weight', () => {
  const r = rankBlast([person('u1', 'mentioned', 1, ['A-1']), person('u1', 'commenter', 1, ['A-2'])]);
  assert.equal(r.length, 1);
  assert.equal(r[0].reasons.length, 2);
  assert.ok(r[0].rank > 45);
});

test('every entry carries a reason with its path', () => {
  const [e] = rankBlast([person('u1', 'blocks', 2, ['A-1', 'blocks', 'A-2'])]);
  assert.equal(e.reasons[0], 'blocks: A-1 -> blocks -> A-2');
});

test('per-type limits are enforced', () => {
  const many = Array.from({ length: 30 }, (_, i) => person(`u${String(i).padStart(2, '0')}`, 'commenter'));
  const teams = Array.from({ length: 9 }, (_, i) => ({ type: 'team', id: `t${i}`, name: `T${i}`, relation: 'teamAssigned', hops: 1, path: [] }));
  const r = rankBlast([...many, ...teams]);
  assert.equal(r.filter((e) => e.type === 'person').length, 15);
  assert.equal(r.filter((e) => e.type === 'team').length, 5);
});

test('ordering is deterministic with ties broken by id', () => {
  const input = [person('b', 'commenter'), person('a', 'commenter'), person('c', 'commenter')];
  assert.deepEqual(rankBlast(input).map((e) => e.id), ['a', 'b', 'c']);
  assert.deepEqual(rankBlast([...input].reverse()).map((e) => e.id), ['a', 'b', 'c']);
});

test('invalid candidates are ignored', () => {
  assert.deepEqual(rankBlast([null, {}, { type: 'person' }, undefined]), []);
  assert.deepEqual(rankBlast(undefined), []);
});

test('unknown relations still rank, with a low weight', () => {
  const r = rankBlast([person('u1', 'somethingNew'), person('u2', 'related')]);
  assert.deepEqual(r.map((e) => e.id), ['u2', 'u1']);
});
