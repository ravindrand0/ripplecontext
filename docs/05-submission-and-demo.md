# 05. Submission, judging, and demo

## 1. How entries are judged

Source: a secondary write-up of the rules (see doc 06). Confirm on the Devpost rules page.

- **Stage 1, pass or fail:** fits the theme and is a Forge app that integrates with at least one of Jira, Confluence, Jira Service Management, Bitbucket, Teamwork Graph, or Rovo.
- **Stage 2, five criteria at 20% each:** Technological Implementation, Design, Potential Impact, Innovation/Idea, Presentation.
- Design is described as a complete product, not a proof of concept.
- Judges are not required to watch past 5 minutes of video.

## 2. Mapping to the criteria

| Criterion | What RippleContext shows |
|---|---|
| Technological Implementation | Teamwork Graph curated queries with paging and retry, Forge LLMs with quote validation, Rovo agent, `rovo:mcp`, Runs on Atlassian, user-scoped permissions, deterministic and tested core |
| Design | Single issue panel with score, evidence, and fix approval. Clear empty, loading, incomplete, and error states. Consistent Atlassian design components |
| Potential Impact | Applies to every team adopting AI coding agents. Quantified: contradictions found, fixes accepted, teams surfaced per ticket |
| Innovation/Idea | Readiness as a measurable gate for agents, context debt as a concept, blast radius with evidence paths, one pack served to humans and agents |
| Presentation | Under 5 minutes, result visible in the first 30 seconds, one continuous story on seeded data |

## 3. Prize strategy

- Main track: pick the category that fits software teams. Category names must be confirmed on the Devpost page (one secondary source mentions "Apps for Software Teams").
- Prizes per category: $15,000 first, $8,000 second, $5,000 third.
- Bonus prizes ($1,500 each, six winners each): Best Agents, Best app with Atlassian MCP, Best apps with Teamwork Graph integration, Best Marketplace published app.
- **One submission can win at most one grand prize and one bonus prize.** An earlier suggestion that the entry could win several bonus categories was wrong. Tick every eligible bonus on the form (if allowed), but plan around winning one.
- Marketplace bonus: skip. A Marketplace-submitted app cannot be shared by installation link, and the rules require an installation link. Doing both needs two apps, which is not worth it for a solo entry.

## 4. Demo video script (target 4:00)

| Time | Scene | Message |
|---|---|---|
| 0:00 to 0:25 | MOBL-58 in RippleContext: Not ready, 61/100 | Hook: this ticket looks fine, but an agent would build the wrong thing |
| 0:25 to 1:10 | Findings list: spec says 30-day expiry, ticket says 7 days. Click a finding to see both quotes | Context debt, with evidence |
| 1:10 to 1:50 | Edit the ticket live: fix the expiry to 30 days, add acceptance criteria, assign an owner. Re-run: Agent-Ready, then click Mark Agent-Ready (label added) | The score moves because the context moved |
| 1:50 to 2:35 | Blast radius: 3 teams, 7 people, 2 pages, each with a reason path | Who is affected, and why, from the Teamwork Graph |
| 2:35 to 3:10 | Rovo chat: "Is PROJ-123 ready? Who does it affect?" Same answer as the panel | One source of truth |
| 3:10 to 3:50 | Coding agent calls the MCP tool, receives the pack, opens a PR (or posts progress to the ticket) | Agents get verified context |
| 3:50 to 4:00 | Numbers on the seeded project and the install link | Close |

Rules for the video: public on YouTube, no secrets on screen, captions on, no music that hides narration.

## 5. Seeded demo data (built, `seed/seed.mjs`)

Tickets on the demo site: **MOBL-58** (messy, Not ready, 61/100), **MOBL-59** (blocker), **MOBL-60** (clean, Agent-Ready). See doc 07.
The original design notes follow.


A demo project with about 12 issues and 4 Confluence pages across at least 3 teams.
- One issue with a deliberate spec contradiction (expiry 30 days vs 7 days).
- One issue with a stale spec page.
- One issue with no acceptance criteria.
- One issue with a blocker still open.
- One clean issue that scores Agent-Ready without fixes (shows the baseline).
- Teams and users created on the demo site so the blast radius spans at least 3 teams.

A seed script or a documented manual checklist goes in `seed/`. Judges install on their own demo
sites, so the app must either create sample data on request or the instructions must explain how
to point the app at any existing issue.

## 6. Judge test instructions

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

## 7. Devpost form checklist

- [ ] Project name, tagline, category, bonus prizes selected
- [ ] Text description covering problem, solution, how it is built, challenges, what is next
- [ ] Explanation of how it meets the main technology requirement (Forge, Teamwork Graph, Rovo, MCP)
- [ ] Demo video link (public YouTube, under 5 minutes)
- [ ] Installation link (production deploy, Distribution set to Sharing, not "within organization")
- [ ] Judge test instructions
- [ ] Public repo link and license
- [ ] Screenshots (panel, blast radius, chat, MCP)
- [ ] Verified: link installs on a clean site, video plays logged out
- [ ] Submitted at least 12 hours before the deadline

## 8. Deployment checklist

1. `forge deploy -e production`
2. Developer console, the app, Distribution, Edit distribution controls, choose Sharing, fill details, save.
3. Copy the installation link and test it on a second site or account.
4. Tag the commit `v-submission`. Make no further deploys that add scopes, because a scope change is a major version that needs admin re-consent.
