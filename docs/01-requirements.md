# 01. Requirements

## 1. Problem

AI coding agents and new team members both fail on the same thing: the context around a ticket
is incomplete, stale, or self-contradicting, and nobody knows who else the change touches.
Atlassian data already holds the context (Jira, Confluence, the Teamwork Graph), but nothing
checks whether it is good enough to act on.

## 2. Users

| User | Need |
|---|---|
| Engineer or tech lead | Know before starting work whether a ticket's context is complete, current, and consistent |
| Product or project manager | See which teams and people a change affects, with the reason for each |
| Coding agent (via MCP or Rovo) | Receive a trustworthy, bounded context pack instead of crawling Jira and Confluence |
| Site admin | Control what is exposed, and see that the app only reads what the invoking user can read |

## 3. Scope tiers

The deadline is about 6 days and the entry is solo. Scope is tiered so the cut line is explicit.

### P0 (must ship, the demo depends on it)
- Context pack builder for a Jira issue (Jira and Confluence only).
- Deterministic audit checks plus LLM contradiction check (Forge LLMs).
- Blast radius from the Teamwork Graph with evidence per entry.
- Readiness score and Agent-Ready label.
- Jira issue panel showing score, findings, blast radius, and an approve-fix action.
- Rovo agent with actions: get pack, get blast radius, check readiness.
- `rovo:mcp` module exposing the same actions as tools.
- Seeded sample data and written judge test steps.

### P1
- Write-back tool for agents (`report-progress`, posts a Jira comment, needs `confirm: true`). **Built.**
- Project-level "context health" page listing tickets by score. **Not built.**
- Notify or watch affected people from the blast radius panel. **Not built.**

### P2 (only if time remains)
- Bitbucket and pull request data (via Teamwork Graph external PR relationships).
- Teamwork Graph connector that writes "Agent-Ready" status into the graph.
- Marketplace listing (conflicts with install-link sharing, see doc 05).

## 4. Functional requirements

IDs are referenced by the plan and tests.

### 4.1 Context pack
- **FR-1** Given an issue key, the system returns a pack containing: the issue (summary, description, acceptance criteria, status, assignee, reporter), linked work items (blocks, is blocked by, related, plus items the Teamwork Graph adds), linked Confluence pages, and comment authors. *Not built: Atlassian goals and comment text (dropped for time).*
- **FR-2** Each pack item records its source (Teamwork Graph, Jira REST, Confluence REST), its last-updated timestamp, and the path by which it was discovered.
- **FR-3** The pack is bounded: at most 25 items per category, at most 2 graph hops, and total size under 1 MB (the Rovo action payload limit is 5 MB).
- **FR-4** Sources are either **gating** (Jira issue, spec pages, contradiction check) or **enrichment** (Teamwork Graph reads). If a gating source fails, the result is marked `incomplete`, the score is provisional, and the ticket cannot be Agent-Ready. If an enrichment source fails, it is listed as `degraded`, the impact score loses 6 points, a visible warning is shown, and the verdict is unaffected.

### 4.2 Context debt audit
- **FR-5** Deterministic checks, each producing a finding with severity, evidence, and a suggested fix:
  - missing acceptance criteria
  - no assignee or no owner on a linked item
  - linked Confluence page not updated since before the issue's last major change
  - linked page or work item that is archived, deleted, or inaccessible
  - issue marked done while a blocking item is open
  - linked page that is archived or trashed (finding `page-not-current`)
  - *Not built: conflicting status between parent and children.*
- **FR-6** Semantic check using Forge LLMs: compare the issue's acceptance criteria and description against each linked spec page and report contradictions as findings with quoted evidence from both sides.
- **FR-7** Every LLM finding must include verbatim quotes from the source texts. A finding whose quotes are not found in the source text is discarded (guards against hallucination).
- **FR-8** LLM results are cached by content hash so unchanged inputs are not re-analysed.

### 4.3 Blast radius
- **FR-9** Return the set of people, teams, linked work items, and Confluence pages affected by a change to the issue, using the Teamwork Graph as the primary source.
- **FR-10** Every entry includes a reason and the path, for example `PROJ-12 blocks PROJ-123, assigned to Team Payments`.
- **FR-11** Entries are ranked by relationship strength and the list is capped (default 15 people, 5 teams).
- **FR-12** Results contain only what the invoking user may see. The app never uses app-level credentials to read graph data.

### 4.4 Readiness score
- **FR-13** Score 0 to 100 computed deterministically from the findings and pack (formula in doc 02).
- **FR-14** The score response lists, per component, the points lost and the findings responsible.
- **FR-15** A score at or above the threshold (default 80) with no gating `incomplete` source and no high-severity finding gives status `Agent-Ready`. A score below 50 or any high finding gives `Not ready`. Everything else is `Needs work`.
- **FR-16** Applying the Agent-Ready status adds the Jira label `agent-ready`, only after a user approves and only when a fresh analysis returns Agent-Ready. *The entity property was dropped: the label is enough.*

### 4.5 Fix approval
- **FR-17** Every finding carries a suggested fix in text. The only write-backs are two approved buttons: post the findings as a Jira comment, and mark Agent-Ready. Nothing is changed until the user clicks. *Confluence footer comments and owner tagging were dropped.*
- **FR-18** Each applied write-back is recorded in an audit log in Forge storage (who, when, what, status and score) and the last five entries are shown in the panel. *Before and after values are not stored.*
- **FR-19** The app never edits Confluence page bodies in P0 or P1.

### 4.6 Rovo agent
- **FR-20** A Rovo agent answers: "Is PROJ-123 ready?", "Who does PROJ-123 affect?", "What is wrong with the context for PROJ-123?"
- **FR-21** The agent states when a result is incomplete and never invents graph data.

### 4.7 MCP tools
- **FR-22** The `rovo:mcp` module exposes four tools: `get-context-pack`, `get-blast-radius`, `check-readiness` and `report-progress`.
- **FR-23** Tool inputs are validated. The issue key is parsed and checked against a strict pattern. The calling user's identity comes from the invocation context, never from an input.
- **FR-24** Read tools use `actionVerb: GET`. The write tool (`report-progress`) uses `UPDATE` and refuses to post unless `confirm` is the boolean `true`. The agent prompt tells the model to set it only after the user approved the exact text.

### 4.8 Issue panel
- **FR-25** A Jira issue panel shows score, status, findings grouped by severity, blast radius with evidence, and fix buttons.
- **FR-26** The panel loads in under 5 seconds on a cached pack and under 20 seconds on a cold run for an issue with up to 25 linked items.

## 5. Non-functional requirements

| ID | Requirement |
|---|---|
| NFR-1 | Runs on Atlassian: Forge LLMs and Forge storage only, no external egress. |
| NFR-2 | Least privilege: declare only the scopes each query needs (one `read:graph:*` scope per object type). |
| NFR-3 | Every Teamwork Graph and Jira call runs as the user (`asUser`). |
| NFR-4 | Rate limits: the graph client pages at 25 rows, runs at most 2 calls at once, retries retryable errors with backoff, and reports an unreadable source as `degraded` or `incomplete`, never as empty. Queries the platform reports as not supported are noted and do not count as failures. |
| NFR-5 | Rovo actions finish within about 20 seconds. Slow work is precomputed and cached. |
| NFR-6 | No secrets in the repository. No personal data stored beyond account IDs and cached findings. |
| NFR-7 | Deterministic core (scoring, ranking, pack assembly) has unit tests that run offline. |
| NFR-8 | Works on a Forge demo site (enterprise Jira, Confluence, Rovo) with no manual configuration beyond install. A self-test on the Apps page checks Jira, Confluence, the Teamwork Graph, storage and the language model, and gives a fix hint for each failure. |

## 6. Acceptance criteria for the demo

1. On the seeded project, a ticket with a spec contradiction shows a score below 50 with at least two findings, each citing evidence.
2. After the user approves two fixes, the score rises to 80 or above and the label Agent-Ready is applied.
3. The blast radius lists at least three entries from at least two teams, each with a reason.
4. A Rovo chat question about the ticket returns the same score and findings as the panel.
5. An MCP client calls `get_context_pack` and receives the pack for the same ticket.
6. A user without access to a linked page does not see that page in any output.

## 7. Out of scope

- Editing Confluence page bodies automatically.
- Training or fine-tuning models.
- Multi-site or cross-org aggregation.
- Pull request review, code analysis, or CI integration (P2 at most).
