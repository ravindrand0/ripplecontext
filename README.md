# RippleContext

A Forge app for Jira and Confluence that answers one question:
**is this ticket safe to hand to an AI agent, and who is affected if we do?**

Built for Codegeist 2026 ("Build with context. Ship with confidence."). Runs entirely on Atlassian.

## What it does

RippleContext reads a Jira ticket, its linked work items and the Confluence pages it points to, then reports:

- **Readiness score, 0 to 100,** with a status (Agent-Ready, Needs work, Not ready) and every point lost explained.
- **Contradictions** between the ticket and its spec pages. Each finding quotes both sides word for word. The model's finding is discarded if the quotes are not verbatim in the sources.
- **Blast radius:** people, teams, linked work items and pages, from the Teamwork Graph, each with the reason it is included.

Use it in three ways:

- a **Jira issue panel and Apps page** (with a setup self-test),
- a **Rovo agent** you can ask in chat,
- **MCP tools** (`check-readiness`, `get-blast-radius`, `get-context-pack`, `report-progress`) so coding agents can fetch the same verified context.

Writes happen only on approval, always as the signed-in user: post the findings as a comment, add an `agent-ready` label, or post a progress comment after explicit confirmation. Confluence pages are never edited.

## Try it

1. Install from the installation link given in the project submission, on **Jira and Confluence**.
2. In Jira open **Apps, then RippleContext**, run the self-test, then analyse an issue key.
3. In Rovo chat pick the **RippleContext** agent.

Step by step with expected results: [docs/03-judge-guide.md](docs/03-judge-guide.md).

## How it works

- **Atlassian Forge** (Jira and Confluence), UI Kit front end, Node.js.
- **Teamwork Graph** curated queries for linked work items, page owners and contributors, and team membership. Every query is validated against the committed schema (`schema/twg.graphql`) in the tests.
- **Forge LLMs** (Atlassian-hosted) for the contradiction check. No external services, no outbound calls.
- A **deterministic scorer**: the same input always gives the same score.
- **Reliability:** graph calls run two at a time with backoff. Graph data only enriches the blast radius, so a graph outage shows a notice and never changes the readiness verdict.
- **Privacy:** reads and writes run as the signed-in user. Cached results expire in 15 minutes, model verdicts in 12 hours. See [docs/PRIVACY.md](docs/PRIVACY.md).

## Documentation

| File | Contents |
|---|---|
| [docs/01-requirements.md](docs/01-requirements.md) | Requirements, scope, and what is not built |
| [docs/02-architecture-design.md](docs/02-architecture-design.md) | Components, data flow, Teamwork Graph usage, scoring model, security |
| [docs/03-judge-guide.md](docs/03-judge-guide.md) | How to install, run and evaluate |
| [docs/04-sources-and-assumptions.md](docs/04-sources-and-assumptions.md) | Sources, and which assumptions were verified |
| [docs/05-platform-findings.md](docs/05-platform-findings.md) | What testing on a real site revealed, and how the design changed |
| [docs/PRIVACY.md](docs/PRIVACY.md) | Data handling |

## Develop

```
npm install
npm test          # 74 tests, no network needed
forge deploy      # needs the Forge CLI and your own developer space
node seed/seed.mjs   # demo data, see docs/03-judge-guide.md
```

## Known limits

Not built: Atlassian goals in the context pack, a parent/child status check, Confluence comments, a project-level health page and notifications. The external MCP client connection needs a site admin to turn the tools on under Connected apps.

## License

Apache License 2.0. See [LICENSE](LICENSE).
