# 05. Platform findings

## Result

These are the results of testing each platform assumption on a Forge demo site, and the design changes they caused.
The external MCP client connection needs a site admin to enable the tools and is not covered here.

## Verified on the demo site

Probe run on a Forge demo site from a signed-in user.

| Check | Result |
|---|---|
| Jira REST as the user | OK |
| Teamwork Graph echo and curated queries from a backend function | OK (`atlassianUserInTeams` returned 20 teams) |
| Teamwork Graph from API token | **Not supported**: the endpoint rejects API tokens. Only the schema file can be fetched with a token. |
| `jiraWorkItemHierarchy` | The field `title` does not exist on `JiraWorkItem`. Use `key` and `summary`. With a `kinds` filter the platform answered "operation not implemented" (`OperationNotSupported`). The unfiltered call works. |
| Issue to Confluence page link in the graph | **No curated query exists.** Pages are found through Jira remote links, URLs in the description, and Confluence CQL search. |
| Page owners and contributors from the graph | Work, subject to transient errors (below) |
| Forge storage (KVS) round trip | OK |
| Forge LLM list and chat | OK. Active models include haiku, sonnet and opus classes. Replies arrive as an array of content parts, often inside a code fence, so the parser unwraps both. |
| Rovo agent with actions in Rovo chat | OK. The agent calls the actions and returns score, findings and quotes. The agent must be selected in the agent picker, otherwise Rovo's default agent answers. |
| Graph calls from inside a Rovo action | OK. Same transient errors as the panel. |
| Production deploy and install on Jira and Confluence | OK. The app is eligible for Runs on Atlassian. |

## Findings that changed the design

| Finding | Change |
|---|---|
| `PERMISSION_RATE_LIMITED` ("Permission checks are temporarily unavailable", HTTP 503, `retryable: true`) appears intermittently on graph reads that return permission-checked objects, and bursts of parallel calls make it worse | Graph calls run at most 2 at a time, with retry gaps of 0.4, 1.2 and 2.5 seconds, and any error marked `retryable` is retried |
| The graph can be down while Jira and Confluence are fine | Sources are split. **Gating**: Jira issue, spec pages, contradiction check. **Enrichment**: graph reads. A graph outage costs 6 impact points and shows a visible warning but does not block Agent-Ready |
| An unknown owner is not the same as no owner | When the owner read fails, the page's ownership is unknown and is not penalised |
| A stale cached result hid a deploy | The result cache key carries a version (`RESULT_VERSION`), bumped when logic changes |
| A guessed field name cost one deploy cycle | The Teamwork Graph schema is committed in `schema/twg.graphql` and every query is validated against it in tests, with a control test for the field that failed |
| `"type": "module"` in `package.json` broke the Forge bundler (`out_namespaceObject is not a constructor`) | Removed. Tests run as ESM through Node's syntax detection |
| Seed data was wrong in two places (link direction, auto-assigned owner), found by Rovo's own answer | Fixed in `seed/seed.mjs` |

## Seeded demo data

Run `node seed/seed.mjs` with `FORGE_EMAIL`, `FORGE_API_TOKEN` and `SITE` in the environment. It is idempotent.

| Ticket | Purpose | Expected |
|---|---|---|
| MOBL-58 | Says 7 days, policy page says 30 days. No acceptance criteria, no assignee, short description. Blocked by MOBL-59. | Not ready, 61/100, one high finding |
| MOBL-59 | Open blocker, assigned | linked item |
| MOBL-60 | Consistent with the page, acceptance criteria, assignee | Agent-Ready |

Observed: the clean ticket is Agent-Ready. The messy ticket scores 61/100 with all graph reads complete,
three teams and two people in the blast radius.

## Not covered

| Item | Needs |
|---|---|
| External MCP client connection | Not tested. An admin turns on the tools in Atlassian Administration, Apps, Sites, Connected apps. Endpoint: `https://mcp.atlassian.com/forge/ae7b431a-9caf-4abb-b166-f6803ba65819` |
| `app.rovo` manifest field | Linter warns it will be required for deployments from 5 Jan 2027. The published schema does not accept it yet, so it is not added. Do not redeploy after 5 Jan without it. |
