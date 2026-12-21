# 06. Sources, verified facts, and assumptions

Research date: 16 Dec 2026. The Devpost pages (`codegeist2026.devpost.com` and `/rules`) returned
HTTP 403 to automated fetches, so contest details come from secondary sources and must be checked
against the official rules.

## Verified from documentation

| Fact | Source |
|---|---|
| Teamwork Graph calls run as the current user. Forge apps cannot call it as the app. | [requestTeamworkGraph](https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/requestTeamworkGraph/) |
| Backend calls use `api.asUser().requestTeamworkGraph`. | [Call the Teamwork Graph API](https://developer.atlassian.com/platform/teamwork-graph/call-the-teamwork-graph-api/) |
| Missing graph scopes return empty results with no error. Scopes are per object type. | same |
| Raw Cypher is unavailable to new apps. Use curated or persisted queries. | [Relationship types overview](https://developer.atlassian.com/platform/teamwork-graph/api-reference/relationship-types/overview/) |
| `rovo:mcp` exposes actions as tools. At most one per app, at most 50 actions. External access needs admin enablement. Endpoint `https://mcp.atlassian.com/forge/<appId>`. `app.rovo` metadata required from 5 Jan 2027. | [Rovo MCP](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp/) |
| Rovo actions: verbs GET/CREATE/UPDATE/DELETE/TRIGGER, input types string/integer/number/boolean, 5 MB data limit, never trust model-supplied inputs for authorisation. | [Action module](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-action/) |
| Forge LLMs are Atlassian-hosted, need the `llm` module, qualify for Runs on Atlassian, requests are moderated. | [Forge LLMs API](https://developer.atlassian.com/platform/forge/runtime-reference/forge-llms-api/) |
| Demo sites: enterprise Jira, Confluence, JSM, Rovo, 90 days, one per developer, `forge site provision`, `forge install --demo-site`. | [Provision a demo site](https://developer.atlassian.com/platform/forge/provision-a-demo-development-site/) |
| Judges use the same demo sites, which include Rovo, and Forge LLM works on them. | [Atlassian staff reply](https://community.developer.atlassian.com/t/codegeist-2026-will-judges-test-sites-have-rovo-enabled-and-is-the-forge-llm-module-available-on-them/103823) |
| Relationship types exist for Jira work item links, blocks, has child, links Confluence whiteboard, user assigned, mentioned, reported, team assigned work item. | [Relationship type pages](https://developer.atlassian.com/platform/teamwork-graph/api-reference/relationship-types/jira-work-item-links-jira-work-item/) |

## From a secondary source (confirm on Devpost)

Source: [Codegeist 2026 Teamwork Graph tutorial on dev.to](https://dev.to/mihai_leanzero/atlassian-teamwork-graph-api-forge-rovo-agent-3mcc)

- Submission closes 22 Dec 2026, 12:00 pm Pacific (matches your 23 Dec 01:30 IST).
- Grand prizes per category: $15,000, $8,000, $5,000. Four bonus prizes of $1,500 each, six winners each.
- One submission can win one grand prize and one bonus prize.
- Two judging stages. Stage 2 has five criteria at 20% each.
- Video under 5 minutes, public on YouTube.
- Curated queries: operation names must look like `company_operation`, 25 rows per page, rate limits of about 128 calls in 20 seconds, a rate-limited call can return zero rows.
- Actions should finish in about 20 seconds.
- Judging window 5 Jan to 3 Feb 2027. Winners about 15 Feb 2027.
- Marketplace-submitted apps cannot be shared by installation link.

## Known issue from the developer forum

- `requestTeamworkGraph` failed with "User is not permitted to query this organization" inside a Rovo action while working from a UI resolver. Staff could not reproduce it reliably. See the [thread](https://community.developer.atlassian.com/t/requestteamworkgraph-works-from-a-ui-resolver-but-returns-user-is-not-permitted-to-query-this-organization-inside-a-rovo-action/104086). Phase 0 task 0.6 tests this.

## Assumptions, resolved in Phase 0 (21 Dec 2026)

| # | Assumption | Outcome |
|---|---|---|
| A1 | A curated query exists for linked Jira work items. | Partly. `jiraWorkItemHierarchy` exists but the `kinds` filter is not implemented on the demo site. Used unfiltered, with Jira issue links as the primary source |
| A2 | A curated query exists for Confluence pages linked to a work item. | **No.** Jira remote links, description URLs and CQL search are used |
| A3 | Team membership readable with the planned scopes. | Yes (`atlassianUserInTeams`, `atlassianTeamsBySpace`) |
| A4 | Forge storage package and API. | Yes: `@forge/kvs` with `kvs.get` and `kvs.set` |
| A5 | `llm` module syntax and models. | Yes: `llm` module with `model: [claude]`, `chat` and `list` from `@forge/llm`. Output is an array of parts |
| A6 | An external MCP client can connect. | **Not yet verified.** Needs an admin action |
| A7 | Node 24 works with the Forge CLI. | Yes (CLI 16.2.0). The app runtime is `nodejs26.x` |
| A8 | Categories and bonus selection on Devpost. | Not verified (Devpost blocks automated fetches) |

## Not verified at all

- The exact judging criteria text from Devpost itself.
- Whether the repo must be public.
- Category names (one source mentions "Apps for Software Teams").
- Whether several bonus prizes can be ticked on the form.
