# 02. Architecture and design

## 1. Overview

One Forge app, installed on Jira and Confluence. A shared **core library** does all the real work.
Four thin entry points call it: Jira issue panel, Rovo agent actions, MCP tools, and (P1) a project page.

```
                +---------------------------+
                |  Jira issue panel (UI)    |  requestTeamworkGraph (as user)
                +-------------+-------------+
                              |
 Rovo chat -> rovo:agent -> actions --+        +--> Teamwork Graph (curated queries)
                                      |        |
 MCP client -> rovo:mcp tools --------+--> CORE +--> Jira REST (asUser)
                                      |        |
                (P1) project page ----+        +--> Confluence REST (asUser)
                                               |
                                               +--> Forge LLMs (Atlassian-hosted)
                                               +--> Forge storage (cache, audit log)
```

Design rule: **deterministic first, LLM last.** Pack assembly, ranking, and scoring are plain code
with unit tests. The LLM is used only for the semantic contradiction check, and its output is
validated against the source text.

## 2. Components

| Component | Path (planned) | Responsibility |
|---|---|---|
| Graph client | `src/core/twg.js` | Named, paged, retried curated queries. Detects errors returned with HTTP 200. Flags incomplete results. |
| Pack builder | `src/core/pack.js` | Collects issue, links, pages, goals, comments. Bounds size and depth. Records provenance. |
| Auditor | `src/core/audit.js` | Deterministic checks (FR-5) and LLM check (FR-6, FR-7). Returns findings. |
| LLM wrapper | `src/core/llm.js` | Prompt, JSON-schema output, quote verification, content-hash cache. |
| Blast radius | `src/core/blast.js` | Graph traversal, ranking, evidence paths (FR-9 to FR-12). |
| Scorer | `src/core/score.js` | Score formula and Agent-Ready decision (FR-13 to FR-15). |
| Fixes | `src/core/fixes.js` | Proposed fixes and approved write-backs, audit log (FR-17, FR-18). |
| Storage | `src/core/store.js` | Cache and audit log on Forge storage. |
| Actions | `src/actions/*.js` | Rovo and MCP handlers. Validate input, call core, return compact JSON. |
| Panel | `src/frontend/` | Issue panel UI. |
| Resolver | `src/resolvers/` | Backend functions for the panel. |

## 3. Data flow: "check readiness" for PROJ-123

1. Entry point resolves the issue key and the calling user's `accountId` from the invocation context.
2. Pack builder reads the issue via Jira REST (`asUser`). A 404 means the user cannot see it, and the flow stops.
3. In parallel (bounded concurrency of 4):
   - Graph: linked work items, goals, comments, linked pages (if a curated query exists, see doc 06).
   - Jira REST: issue links and remote links (fallback for Confluence page discovery).
   - Confluence REST: for each linked page, title, version, last modified, author, body in storage format (truncated).
4. Auditor runs the deterministic checks, then the LLM contradiction check for each (issue, page) pair, capped at 5 pairs.
5. Blast radius traverses users, teams, items, and pages up to 2 hops and ranks them.
6. Scorer combines pack, findings, and blast radius into a score and status.
7. Result is cached under the key `(cloudId, issueKey, contentHash)` and returned.

## 4. Teamwork Graph usage

- Calls use `requestTeamworkGraph` from `@forge/bridge` in the panel, and `api.asUser().requestTeamworkGraph` in backend code. Calls always run as the user, the app cannot call the graph as itself.
- Queries are **curated** (typed root fields). Raw Cypher is refused for new apps. Persisted Cypher is a fallback only if a needed traversal has no curated query.
- Every operation has a name of the form `company_operation`, prefix at least 3 characters and suffix at least 4 (for example `ripplecontext_workItemLinks`). An unnamed operation returns HTTP 200 with an error in the body, so the client always inspects `errors`.
- Curated connections return at most 25 rows. The client pages with `first` and `after`, with a maximum page count per query.
- Rate limiting can return zero rows. The client retries with backoff and marks the source `incomplete` rather than reporting "none found".
- One scope per object type read, including intermediate types. A missing scope returns an empty result with no error, so scopes are asserted in a startup self-test (see doc 03, Phase 0).

Planned graph reads (curated query names to be confirmed in the Phase 0 spike):

| Purpose | Known or candidate query |
|---|---|
| Comments on an issue (authors, mentions) | `jiraWorkItemComments(id, since)` (confirmed in a published tutorial) |
| Goals linked to an issue | `jiraWorkItemGoals(id)` (confirmed) |
| Work assigned to a user or team member | `atlassianUserAssignedJiraWorkItems(userId)` (confirmed) |
| User teams and team members | `userTeams`, `teamMembers` style queries (confirmed in the tutorial) |
| Linked work items | `jiraWorkItemHierarchy(id)`, used unfiltered because the `kinds` filter returned `OperationNotSupported` on the demo site. Relations come from Jira issue links |
| Linked Confluence pages | No curated query exists. Jira remote links, URLs in the description and Confluence CQL search are used. Page owners and contributors come from `confluencePageOwners` and `confluencePageContributors` |
| Blocks and child relationships | relationships `Jira work item blocks`, `has child` exist, query names to confirm |

Likely scopes (from the documented pattern): `read:graph:user:atlassian`, `read:graph:team:atlassian`,
`read:graph:issue:jira`, `read:graph:page:confluence`, plus `read:jira-work`, `read:jira-user`,
`read:confluence-content.summary`, `search:confluence`, `read:chat:rovo` if the agent needs it.
Final list is fixed in Phase 0.

### 4a. Reliability rules for graph reads (verified on the demo site)

- Calls run at most two at a time. The platform answers bursts with `PERMISSION_RATE_LIMITED` (HTTP 503, `retryable: true`).
- Retries use gaps of 0.4, 1.2 and 2.5 seconds. Any error flagged `retryable` is retried.
- `OperationNotSupported` is not retried. It is reported as a note and does not count as a failed read.
- Graph reads are **enrichment**. Their failure degrades the blast radius and shows a warning. It does not block the verdict.
- Every query is validated against the committed schema (`schema/twg.graphql`) in `tests/queries.test.js`.
- Results are cached for 15 minutes per user, under a key that includes `RESULT_VERSION`.

## 5. Readiness score model

Total 100 points. Each component starts full and loses points for findings.

| Component | Points | Loses points when |
|---|---|---|
| Completeness | 30 | no acceptance criteria (-12), no assignee (-6), description under 200 chars (-6), no linked spec page (-6) |
| Freshness | 25 | each linked page older than the issue's last substantive change by 90 days (-5, max -15), no linked page edited in 180 days (-5, applied once), stale blocker, meaning open and not updated for 30 days (-5) |
| Consistency | 30 | each high finding (-15), medium (-8), low (-3), floor 0 |
| Impact clarity | 15 | an affected entry with a known absence of owner (-3 each, max -9), any unavailable source, gating or graph (-6). An unknown owner is not penalised |

Status:
- `Agent-Ready`: score >= 80, no high finding, no `incomplete` source.
- `Needs work`: score 50 to 79, or any `incomplete` source.
- `Not ready`: score < 50 or any unresolved high finding.

All weights live in one config file so they can be tuned against the seeded data. The score is
reproducible: the same pack and findings always give the same score.

## 6. Contradiction check (LLM)

- Model: Forge LLMs (Atlassian-hosted). Requires the `llm` module in the manifest. Adding it triggers a major version and an admin approval on existing installs, so add it on day 1.
- Input: acceptance criteria and description (issue side), plus the page text split into at most 6 chunks of about 1,500 characters ranked by keyword overlap with the issue.
- Output: JSON array of `{claimFromIssue, claimFromPage, severity, explanation}`.
- Validation: both quotes must appear verbatim (after whitespace normalisation) in the inputs. Otherwise the finding is dropped. This is the main hallucination control.
- Caching: key is a hash of both texts and the prompt version. Cache hit skips the call.
- Budget: at most 5 pairs per run, at most one retry. Token usage is logged from the API response.
- Moderation: Forge LLM requests are moderated by Atlassian. A blocked call degrades to deterministic findings only and marks the semantic check `skipped`.

## 7. Rovo agent and MCP

### Actions (shared by agent and MCP)

| Action key | Verb | Inputs | Returns |
|---|---|---|---|
| `get-context-pack` | GET | `issueKey` | pack summary with provenance and `incomplete` flags |
| `get-blast-radius` | GET | `issueKey` | ranked affected people, teams, items, pages with reasons |
| `check-readiness` | GET | `issueKey` | score, status, components, findings, required fixes |
| `report-progress` (P1) | UPDATE | `issueKey`, `summary`, `confirm` | posts a Jira comment as the user |

Rules:
- Inputs are parsed and validated. `issueKey` must match `^[A-Z][A-Z0-9_]+-\d+$`. Inputs written by the model are never used for authorisation. The user is taken from the context.
- Output is compact JSON well under the 5 MB limit. Large page bodies are truncated and flagged.
- Actions call the cached result first. A cold run is bounded to about 15 seconds. If the budget is exceeded the action returns partial results with `incomplete: true` and starts no further work.

### Agent
- `rovo:agent` named RippleContext, with a short prompt: always call `check-readiness` before claiming a ticket is ready, always quote the evidence paths, state when results are incomplete, never publish or edit pages.

### MCP
- One `rovo:mcp` module listing the action keys as tools.
- External MCP exposure is off by default. A site or org admin enables it per install under Atlassian Administration, then clients connect to `https://mcp.atlassian.com/forge/<appId>` using OAuth 2.1. Judge steps and the demo must cover this.
- From 5 Jan 2027 an app with `rovo:mcp` must also define `app.rovo` metadata. Add it now.

Known risk: a published forum report shows `requestTeamworkGraph` failing inside a Rovo action with
"User is not permitted to query this organization". An Atlassian staff reply could not reproduce it
reliably. Mitigation: the panel resolver (which works) precomputes and caches the result, and actions
read the cache and fall back to a live call. Phase 0 tests this on the demo site first.

## 8. Storage

Forge key-value storage (package and API confirmed in Phase 0).

| Key | Value | TTL |
|---|---|---|
| `pack:{cloudId}:{issueKey}` | pack + contentHash + computedAt | 15 min |
| `llm:{hash}` | validated findings | 7 days |
| `result:{cloudId}:{issueKey}` | score, status, findings | 15 min |
| `audit:{cloudId}:{n}` | applied-fix log entry | none |
| `config:{cloudId}` | threshold, weights override | none |

No page bodies are stored, only hashes and short excerpts used as evidence.

## 9. Security and privacy

- All reads and writes run as the invoking user. If the user cannot see an item, it is absent from every output.
- The graph is permission filtered by the platform, and the app adds no app-level reads.
- Write-backs (label, comment, Confluence footer comment) require explicit approval, are recorded in the audit log, and use the user's identity.
- No external network calls. The manifest declares no `external.fetch` permissions.
- Untrusted text (issue bodies, page bodies, comments) is data, not instructions. The LLM prompt delimits it and tells the model to ignore any instructions inside it. Quote validation limits the impact of injected text.
- Logs contain issue keys and counts, never page bodies or tokens.

## 10. Manifest sketch

Illustrative only. Exact syntax is confirmed against the docs in Phase 0.

```yaml
app:
  runtime: { name: nodejs22.x }
  # app.rovo metadata required for rovo:mcp from 5 Jan 2027
modules:
  jira:issuePanel:        # panel with score, findings, blast radius
  rovo:agent:             # RippleContext agent
  action:                 # get-context-pack, get-blast-radius, check-readiness
  rovo:mcp:               # tools: the three actions above
  function:               # handlers
llm:                      # Forge LLMs module
permissions:
  scopes: [ ...see section 4... ]
```

## 11. Testing

- Unit tests (offline, Node test runner) for: score formula, ranking, quote verification, key validation, pagination and retry logic with a mocked client.
- Fixture-based tests for the auditor using saved pack JSON.
- Manual end-to-end on the demo site using `forge tunnel`, then on the production deployment through the installation link.
- A self-test action reports which scopes and graph queries work on the current site, used for the judge setup check.

## 12. Key trade-offs

| Decision | Chosen | Alternative | Reason |
|---|---|---|---|
| LLM | Forge LLMs | External model API | Keeps the app Runs on Atlassian, no key handling, no egress questions |
| Graph access | Curated queries | Persisted Cypher | No registration step, works in the panel and actions |
| Fixes | Comments and labels | Edit page bodies | Reversible, safer to demo, less to build |
| Cache | Short TTL in Forge storage | Always live | Protects rate limits and Rovo action time budget |
| Sharing | Install link, one app | Marketplace listing | Marketplace-submitted apps cannot be shared by install link |
