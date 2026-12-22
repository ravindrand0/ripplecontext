# 03. Implementation plan (revised 21 Dec 2026)

The first version of this plan assumed about 6 days. The real clock on 21 Dec 2026 at 03:07 PST
showed about **33 hours** left. This version replaces it.

- Deadline: Tue 22 Dec 2026, 12:00 pm PST = Wed 23 Dec 2026, 01:30 IST.
- Internal **build freeze**: Tue 22 Dec, 02:00 PST (15:30 IST on 22 Dec).
- Internal **submit by**: Tue 22 Dec, 06:00 PST (19:30 IST on 22 Dec). Six hours of buffer.
- Times below are PST with IST in brackets.

## Critical path and blockers

| # | Blocker | Owner | Needed by | Status |
|---|---|---|---|---|
| B1 | Forge Developer Space exists and Developer Terms accepted | You | Dec 21, 05:00 PST | **Closed** 21 Dec (space `cosmos`, about 3 hours late) |
| B2 | Rovo chat available on the demo site | Demo site has Rovo, verified in chat | | Closed |
| B3 | Devpost registration | You | | Closed (reported by you) |
| B4 | Demo video recording and upload | You | Moved to Dec 22, 07:45 PST (see doc 08) | **Open** |
| B5 | Final Devpost form submission | You | Moved to Dec 22, 08:45 PST (see doc 08) | **Open** |
| B6 | Installation link for judges | You (Developer Console, Distribution, Sharing) | Dec 22, 06:35 PST | **Open** |
| B7 | Repo visibility and license decision | You | Dec 22, 08:45 PST | **Open** |

Everything that does not touch the Atlassian platform (core logic, tests, docs) proceeds in
parallel with B1 and is already in the repository.

## Schedule (original plan, with actual outcome)

| Window (PST) | IST | Work | Exit check | Outcome |
|---|---|---|---|---|
| Dec 21 03:00 to 05:00 | 16:30 to 18:30 | Offline core: scorer, graph client, validators, ranking, tests. Docs revised. **Unblock B1.** | `npm test` green, PR merged | **Done.** Core merged in PR #3. B1 cleared about 3 hours late. |
| Dec 21 05:00 to 08:00 | 18:30 to 21:30 | Phase 0 spike on the demo site (tasks 0.1 to 0.9) | Spike results written to doc 07 | **Done**, except the external MCP client connection. Finished about 08:00 to 10:00. |
| Dec 21 08:00 to 13:00 | 21:30 to 02:30 | Pack builder, deterministic audit, blast radius, issue panel | Panel shows a real score on a seeded issue | **Done.** MOBL-58 scored 61/100, MOBL-60 Agent-Ready, observed live. |
| Dec 21 13:00 to 17:00 | 02:30 to 06:30 | LLM contradiction check, fix approval, Rovo agent | Contradiction found with two quotes | **Done.** Observed live in the panel and in Rovo chat. |
| Dec 21 17:00 to 21:00 | 06:30 to 10:30 | MCP module, seed data, self-test action, production deploy and install link | Install on a second site works | **Partly done.** MCP module, seed, self-test, production deploy done. **Installation link not created. Second-site install not tested.** |
| Dec 21 21:00 to Dec 22 02:00 | 10:30 to 15:30 | Fix bugs found in end-to-end run, polish, README and judge steps | Build freeze at 02:00 | **Partly done.** Docs and README done. No end-to-end run on production happened, because the work waited for feedback. |
| Dec 22 02:00 to 04:00 | 15:30 to 17:30 | You record the video. Screenshots. Devpost text. | Video public on YouTube | **Not done.** Script and text are ready (doc 08). |
| Dec 22 04:00 to 06:00 | 17:30 to 19:30 | Final install-link test, Devpost submission | Submitted | **Not done.** |
| Dec 22 06:00 to 12:00 | 19:30 to 01:30 | Buffer only. No new features. | | **Now being used for the remaining work.** See doc 08. |

**Lesson recorded:** about 19 hours of the plan passed with no user-side verification of the production app. The remaining steps are all user-side and are listed with clock times in doc 08.

The original schedule assumed B1 was cleared by 05:00 PST on Dec 21. The final sprint, with new clock times, is in [doc 08](08-final-sprint-devpost-and-video.md).

## Completion audit (updated 22 Dec 2026, 06:20 PST)

| Item | Status |
|---|---|
| Phase 0 tasks | Done, except the external MCP client connection (admin step) |
| Core, pack builder, audit, blast radius, LLM check, fixes, panel, Rovo agent, MCP module | Done, tested (73 tests) |
| Seed data | Done (`seed/seed.mjs`: MOBL-58, MOBL-59, MOBL-60) |
| Self-test for judge setup | Done (Apps page, "Run self-test") |
| Audit log visible in the panel | Done |
| Archived or trashed spec page finding | Done |
| `report-progress` write tool with confirmation | Done |
| Timing logs for FR-26 and NFR-5 | Logging done. **No measurements yet** (the production app has not been used since the last deploy) |
| Production deploy | Done (2.1.0), installed on the demo site |
| Judge steps and README | Done (docs/05 and README) |
| Installation link | **Open (you)**: Developer Console, Distribution, Sharing |
| Install test on a second site | **Open (you)**, needs another Atlassian site |
| External MCP client test | **Open (you)**: admin enables the tools, then connect a client |
| Public repo and license | **Open (you)**: decision needed |
| Demo video, Devpost form | **Open (you)** |
| Not built, by decision | Goals in the pack, parent/child conflict check, Confluence comments, entity property, project health page, notifications |

## Phase 0: spike (tasks, in order)

| # | Task | Done when | Status |
|---|---|---|---|
| 0.1 | CLI installed, authenticated | `forge whoami` works | Done |
| 0.2 | Demo site provisioned | Site active | Done (`one-atlas-fzvz`, expires 2027-03-16) |
| 0.3 | Developer Space and terms | `forge developer-spaces list` shows a space | Done (`cosmos`) |
| 0.4 | `forge create` Jira issue panel app, deploy, install to demo site | Panel renders | Done (production and development) |
| 0.5 | TWG echo query from panel and backend | Echo returns | Done (backend) |
| 0.6 | Find curated queries for linked work items and linked pages | Names and scopes recorded in doc 07 | Done. No issue-to-page query exists |
| 0.7 | Rovo agent with one action, TWG call from the action | Works, else cache-from-panel design | Done. Works, with transient rate limits |
| 0.8 | `rovo:mcp` plus an MCP client call | Tool call returns | Module deployed. External client connection **open** (admin step) |
| 0.9 | Forge LLM call and storage round trip | JSON parsed, value stored | Done |

## Work packages after Phase 0

| Package | Requirements | Notes |
|---|---|---|
| Core (offline, done first) | FR-13 to FR-15, FR-23, FR-7, FR-11, NFR-4, NFR-7 | `src/core/*` with unit tests. Already in the repo. |
| Pack builder | FR-1 to FR-4 | Needs real query names from 0.6 |
| Deterministic audit | FR-5 | Fixture tests |
| Blast radius wiring | FR-9 to FR-12 | Uses `rankBlast` |
| LLM check | FR-6 to FR-8 | Uses `verifyFindings` |
| Fixes and audit log | FR-16 to FR-19 | |
| Panel | FR-25, FR-26 | |
| Rovo agent | FR-20, FR-21 | |
| MCP | FR-22 to FR-24 | |
| Seed data and self-test | NFR-8 | |

## Minimum viable entry (fallback if B1 clears after 08:00 PST)

Must have: issue panel with readiness score, deterministic findings, blast radius from the
Teamwork Graph with evidence, install link, video, judge steps.
Drop first: LLM check, fix approval write-backs, MCP.
Keep MCP only if Phase 0 task 0.8 passes without extra work, because the bonus prize needs it.

## Cut line during the build

Cut in this order if behind: P1 items, LLM check (use deterministic only), page entries in blast
radius, fix write-backs, MCP.
Never cut: seeded demo, score, evidence on every finding, working install link.

## Working agreements

- One branch per work package, small PRs, merge only after `npm test` passes.
- All graph calls go through `src/core/twg.js`.
- No new features without removing something of equal size.
- No scope changes after the production deploy, because a scope change forces admin re-consent.
