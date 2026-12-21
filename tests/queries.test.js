import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildSchema, parse, validate } from 'graphql';
import { Q } from '../src/core/queries.js';

const sdl = readFileSync(new URL('../schema/twg.graphql', import.meta.url), 'utf8');
const schema = buildSchema(sdl, { assumeValidSDL: true });

for (const [name, q] of Object.entries(Q)) {
  test(`query "${name}" is valid against the Teamwork Graph schema`, () => {
    const text = q.text.replace(/query\s+OP\b/, `query ripplecontext_${name}Check`);
    const errors = validate(schema, parse(text));
    assert.deepEqual(errors.map((e) => e.message), []);
    assert.match(text, new RegExp(q.field));
  });
}

test('control: the validator rejects the field that failed on the live site (JiraWorkItem.title)', () => {
  const bad = 'query ripplecontext_badCheck($id: ID!) { jiraWorkItemHierarchy(id: $id) { edges { node { ... on JiraWorkItem { title } } } } }';
  const errors = validate(schema, parse(bad)).map((e) => e.message);
  assert.ok(errors.some((m) => /title/.test(m)), errors.join('; '));
});
