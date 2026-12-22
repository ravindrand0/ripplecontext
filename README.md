# RippleContext

Codegeist 2026 entry. A Forge app for Jira and Confluence that answers one question:
**Is this ticket safe to hand to an AI agent, and who is affected if we do?**

Theme: "Build with context. Ship with confidence."
Hackathon: https://codegeist2026.devpost.com/
Deadline: 23 Dec 2026, 01:30 IST (22 Dec 2026, 12:00 pm Pacific). Solo entry.

## Documents

| File | Contents |
|---|---|
| [docs/01-requirements.md](docs/01-requirements.md) | Problem, users, scope tiers, functional and non-functional requirements, acceptance criteria |
| [docs/02-architecture-design.md](docs/02-architecture-design.md) | Components, data flow, Forge manifest, Teamwork Graph usage, scoring model, security |
| [docs/03-implementation-plan.md](docs/03-implementation-plan.md) | Day-by-day plan to the deadline, task list, cut line |
| [docs/04-user-prerequisites.md](docs/04-user-prerequisites.md) | Accounts, tools, and decisions needed from you |
| [docs/05-submission-and-demo.md](docs/05-submission-and-demo.md) | Judging criteria mapping, demo script, Devpost submission checklist |
| [docs/06-sources-and-assumptions.md](docs/06-sources-and-assumptions.md) | What was verified from documentation and what is still an assumption |
| [docs/07-phase0-report.md](docs/07-phase0-report.md) | Phase 0 results and verified findings |
| [docs/08-final-sprint-devpost-and-video.md](docs/08-final-sprint-devpost-and-video.md) | Final sprint with clock times, Devpost text, video script |

## Try it

1. Install from the installation link on Jira and Confluence (link in the Devpost entry).
2. Jira, Apps, RippleContext, run the self-test, then analyse an issue key.
3. In Rovo chat pick the RippleContext agent. Optional: connect the MCP tools.

Full judge steps with expected results: [docs/05-submission-and-demo.md](docs/05-submission-and-demo.md), section 6.

Develop: `npm install`, `npm test` (73 tests, no network needed), `forge deploy`. Demo data: `node seed/seed.mjs`.

## One-paragraph pitch

RippleContext builds a verified "context pack" for every Jira issue by walking the Teamwork Graph
(linked work items, Confluence pages, people, teams, goals). It audits the pack for stale or
contradictory context, computes who is affected (blast radius) with evidence for each person
or team, and produces a readiness score. Tickets above the threshold are labelled Agent-Ready.
The same pack is exposed to coding agents through a Rovo agent and a `rovo:mcp` tool server.

## Name

**RippleContext** (decided 16 Dec 2026). Tagline: "Know if a ticket is ready for an AI agent, and who it affects."

Name checks run on 16 Dec 2026, all with limited search tooling:
- Atlassian Marketplace search for "ripple" and "context ripple": no app with this name.
- Web search for "RippleContext" and "ContextRipple": no results.
- Rejected: "Preflight" (two Codegeist 2026 Devpost entries and several Marketplace apps use it).
- Similar names exist elsewhere and were avoided by adding "Context": RippleGuard (Rovo and Teamwork Graph project) and enreap's "Change Ripple AI".
- Still to do by the owner: browse the Devpost project gallery for the name before submitting. No trademark search was done.

## Environment (set up 16 Dec 2026)

- Forge CLI 16.2.0 installed at `/projects/sandbox/.tools` (outside this folder, not for commit).
- Authenticated as the account owner using environment variables only. No token is stored in any file.
- Demo site: https://one-atlas-fzvz.atlassian.net (active, expires 2027-03-16, covers the judging window).

## Status

Built and deployed to the Forge production environment and installed on the demo site: Jira issue panel and Apps page, Rovo agent with three actions, MCP module, demo seed. 73 unit tests (`npm test`), a self-test, an audit trail, and a confirmed write tool.
Open: external MCP client check, judge installation link, demo video, Devpost submission (see docs/05 and docs/07).

## License

Apache License 2.0. See [LICENSE](LICENSE).
