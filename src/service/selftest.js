// Self-test used when setting up the app on a new site. Each check reports OK or FAIL with a hint.
// Dependencies are injected so the logic is testable offline.

export async function runSelfTest(deps) {
  const checks = [];
  const check = async (name, hint, fn) => {
    const t0 = Date.now();
    try {
      const detail = await fn();
      checks.push({ name, ok: true, ms: Date.now() - t0, detail: String(detail ?? '') });
    } catch (err) {
      checks.push({ name, ok: false, ms: Date.now() - t0, detail: String(err?.message ?? err).slice(0, 200), hint });
    }
  };

  await check('Jira read access', 'Reinstall the app and approve the Jira scopes.', async () => `signed in as ${(await deps.jira.myself()).name}`);
  await check('Confluence read access', 'Install the app on Confluence too (it is needed to read spec pages).', async () => `search returned ${await deps.confluence.ping()} result(s)`);
  await check('Teamwork Graph reachable', 'An org admin must approve the graph scopes at install. Transient errors can be retried.', async () => {
    const r = await deps.twg.run('selfTestEcho', 'query OP { echo(myString: "ok") }');
    if (r.incomplete) throw new Error(r.errors?.[0]?.message ?? 'graph call failed');
    return 'echo ok';
  });
  await check('Teamwork Graph returns teams', 'Empty is fine on a new site. Errors mean a scope is missing or the graph is throttled.', async () => {
    const r = await deps.twg.readAll('selfTestTeams', deps.queries.userTeams.text, { userId: deps.userAri }, deps.queries.userTeams.field, 1);
    if (r.incomplete) throw new Error(r.errors?.[0]?.message ?? 'graph call failed');
    return `${r.nodes.length} team(s) for the current user`;
  });
  await check('App storage', 'Forge storage should always work. Reinstall the app if it does not.', async () => {
    const k = `selftest:${Date.now()}`;
    await deps.cache.set(k, { ok: true }, { value: 1, unit: 'MINUTES' });
    const v = await deps.cache.get(k);
    await deps.cache.delete(k);
    if (!v?.ok) throw new Error('value did not round trip');
    return 'read and write ok';
  });
  await check('Hosted language model', 'Rovo and Forge LLMs must be enabled on the site.', async () => `model ${await deps.llm.pickModel()}`);

  return { ok: checks.every((c) => c.ok), checks };
}
