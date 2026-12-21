# 03. Implementation plan

Today is Wed 16 Dec 2026. The deadline is Wed 23 Dec 2026, 01:30 IST. That is about 6.5 days.
Dec 22 (IST) is reserved for submission only. Treat Dec 21 night IST as the real deadline.

## Phase 0: Spike and de-risk (Dec 16 to 17)

Goal: prove each external dependency works on a real demo site before building on it.

| # | Task | Done when |
|---|---|---|
| 0.1 | Install Forge CLI, `forge login`, `forge site provision` | demo site URL works, Rovo visible |
| 0.2 | `forge create` hello-world Jira issue panel, deploy, install with `forge install --demo-site` | panel renders on an issue |
| 0.3 | `requestTeamworkGraph` echo query from panel and from a backend resolver | echo returns |
| 0.4 | Find curated queries for linked work items and linked Confluence pages in the query builder (`teamwork-graph.atlassian.com/query-builder`) | list of working queries and scopes written into doc 06 |
| 0.5 | Rovo agent with one GET action, called from Rovo chat | agent answers using the action |
| 0.6 | Call `requestTeamworkGraph` from that action | works, or fall back to cache-from-panel design |
| 0.7 | `rovo:mcp` exposing that action, enable in admin, connect one MCP client | tool call returns data |
| 0.8 | Forge LLMs call with the `llm` module | JSON response parsed |
| 0.9 | Forge storage read and write | round trip works |

Decision gate at end of 0.x: if 0.6 fails, actions serve cached results only. If 0.7 fails, keep
the Rovo agent and drop the MCP claim from the pitch only after trying a second client.

## Phase 1: Core library (Dec 17 to 18)

| # | Task | Requirements |
|---|---|---|
| 1.1 | Graph client with naming, paging, retry, `incomplete` flag | NFR-4 |
| 1.2 | Pack builder with bounds and provenance | FR-1 to FR-4 |
| 1.3 | Scorer and config, unit tests | FR-13 to FR-15 |
| 1.4 | Deterministic auditor, fixture tests | FR-5 |
| 1.5 | Blast radius with evidence paths and ranking | FR-9 to FR-12 |

## Phase 2: Semantic check and fixes (Dec 18 to 19)

| # | Task | Requirements |
|---|---|---|
| 2.1 | LLM contradiction check, quote validation, cache | FR-6 to FR-8 |
| 2.2 | Proposed fixes and approved write-backs, audit log | FR-16 to FR-19 |
| 2.3 | Seed sample data on the demo site (script or documented manual steps) | acceptance criteria 1 to 3 |

## Phase 3: Surfaces (Dec 19 to 20)

| # | Task | Requirements |
|---|---|---|
| 3.1 | Issue panel UI: score, findings, blast radius, approve fix | FR-25, FR-26 |
| 3.2 | Rovo agent prompt and conversation starters | FR-20, FR-21 |
| 3.3 | MCP module, validation, `app.rovo` metadata | FR-22 to FR-24 |
| 3.4 | Self-test action for judge setup | NFR-8 |

## Phase 4: Package and submit (Dec 21 to 22)

| # | Task |
|---|---|
| 4.1 | `forge deploy -e production`, Distribution set to Sharing, copy installation link, test install on a clean site |
| 4.2 | Record demo video (under 5 minutes, public on YouTube) |
| 4.3 | Write judge test instructions and Devpost description (doc 05) |
| 4.4 | Public repo, license, README with setup steps |
| 4.5 | Submit on Devpost at least 12 hours before the deadline, then verify the link works |

## Cut line

If behind schedule at the end of Dec 19, cut in this order:
1. P1 items (project page, write-back tool, notifications).
2. LLM check reduced to one linked page per issue.
3. Blast radius limited to people and teams (drop pages).
4. MCP dropped, keep Rovo agent (only after trying a second client).

Never cut: seeded demo, readiness score, evidence on every finding, working install link.

## Working agreements

- Commit small and often. One branch, tagged `v-submission` at the final deploy.
- Unit tests for deterministic code. No automated tests for UI beyond a manual checklist.
- Every external call goes through one client so rate limits and errors are handled once.
- Do not add features not listed in doc 01 without removing something of equal size.
