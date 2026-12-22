# 03. Judge guide

How to install, run and evaluate RippleContext.

## How to test RippleContext

**Requirements:** a Jira and Confluence site where you are admin, with Rovo and the Forge language models enabled. A Forge demo site (`forge site provision`) has all of this.

1. Open the installation link and install on **Jira**, then run the link again and install on **Confluence** (the app reads spec pages from Confluence). Approve the requested permissions. They are read-only except `write:jira-work`, which is used only when you click a button.
2. In Jira open **Apps, then RippleContext**. Press **Run self-test**. All six checks should pass. If one fails, the page shows a fix hint.
3. **Create demo data (optional, 1 minute).** Either use any issue you have, or run the seed script from the repository: `FORGE_EMAIL=... FORGE_API_TOKEN=... SITE=your-site.atlassian.net PROJECT=KEY SPACE_ID=123 node seed/seed.mjs`. It creates a messy ticket that contradicts a policy page, an open blocker, and a clean ticket.
4. On the Apps page, enter the messy ticket key and press **Analyse**. Expect **Not ready**, a finding that quotes the ticket and the page side by side, the points lost, and a blast radius of people, teams, linked items and the page, each with a reason.
5. Fix the ticket (change the value so it matches the page, add acceptance criteria, assign an owner) and press **Re-run analysis**. The score rises and the status becomes **Agent-Ready**. Press **Mark Agent-Ready** to add the `agent-ready` label. Press **Post findings as comment** on a not-ready ticket to post the report.
6. **Rovo chat:** choose the **RippleContext** agent in the agent picker (not the default agent) and ask: "Is PROJ-123 ready, and who does it affect?"
7. **MCP (optional):** in Atlassian Administration, go to Apps, Sites, your site, Connected apps, RippleContext, and turn on the tools. Add `https://mcp.atlassian.com/forge/ae7b431a-9caf-4abb-b166-f6803ba65819` to an MCP client (Claude Code: `claude mcp add --transport http ripplecontext <url>`), approve the consent screen, and call `check-readiness`.

**Notes for judges**
- Everything runs on Atlassian: no data leaves the site, there is no external service, and the language model is Atlassian-hosted.
- Every read and write runs as the person using the app, so people only see what they already have access to.
- If the Teamwork Graph is briefly unavailable (the platform sometimes answers "permission checks temporarily unavailable"), the app shows a notice that the blast radius may be incomplete. The readiness verdict does not depend on it. Click **Re-run analysis** to retry.
- Write actions: the `agent-ready` label, a findings comment, and (through the agent or MCP) a progress comment that needs explicit confirmation. Nothing else is written, and Confluence pages are never edited.

## Demo data

`seed/seed.mjs` creates three tickets and one Confluence page in the project and space you choose:

| Ticket | What it shows | Expected result |
|---|---|---|
| Messy ticket | Says tokens expire after 7 days. The linked policy page says 30 days. No acceptance criteria, no assignee, blocked by the next ticket. | **Not ready**, about 61/100, one high finding quoting both sentences |
| Blocker | An open ticket that blocks the messy one | Appears in the blast radius as a linked work item |
| Clean ticket | Consistent with the page, has acceptance criteria and an assignee | **Agent-Ready** |

The script is idempotent. `DRY_RUN=1` checks the lookups without creating anything.

## How the score works

Four areas add up to 100: completeness (30), freshness (25), consistency (30) and impact clarity (15). Every point lost is listed with its reason in the panel. Agent-Ready needs a score of 80 or more, no high-severity finding, and no unreadable gating source. See [the design document](02-architecture-design.md), section 5.
