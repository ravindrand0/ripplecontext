# 08. Final sprint, Devpost text and video script

Written Tue 22 Dec 2026, 06:15 PST. Deadline: **12:00 PST** (23 Dec 01:30 IST). Build is frozen.

## 1. Final sprint (clock times in PST, IST in brackets)

| By | What | Owner | Done when |
|---|---|---|---|
| 06:30 [19:50] | Run **self-test** on the production app. Send the result. | You | All six checks OK, or I fix what fails |
| 06:35 [19:55] | **Installation link**: Developer Console, Distribution, Sharing (not "within organization"). Send the link. | You | Link received |
| 06:45 [20:05] | One rehearsal pass: analyse MOBL-58, then MOBL-60, in the production app | You | Numbers match section 4 |
| 07:00 [20:30] | **Record the video** (section 4). Keep it under 4:30. | You | File recorded |
| 07:45 [21:15] | Upload to YouTube as **Public**. Copy the link. | You | Link plays when logged out |
| 08:00 [21:30] | Fill the Devpost form from section 2 and 3. Paste the installation link, video link and repo link. | You | Draft saved |
| 08:45 [22:15] | Decide repo visibility (public recommended) and license, then press **Submit** | You | Submission confirmation |
| 09:00 to 12:00 | Buffer. Fix only anything broken. No new features. | Both | |

If anything slips, drop in this order: external MCP client demo, second-site install test, polishing. **Never drop:** installation link, video, submission.

## 2. Devpost text (paste-ready)

**Project name:** RippleContext

**Tagline:** Know whether a Jira ticket is ready for an AI agent, and who it affects.

**Inspiration**
AI coding agents fail on the same thing new teammates do: the context around a ticket is incomplete, stale, or contradicts itself. A ticket says tokens expire after 7 days, the linked spec says 30, and nobody notices until the wrong thing is built. The context lives in Atlassian already. Nothing checks whether it is good enough to act on.

**What it does**
RippleContext reads a Jira ticket, its linked work items, and the Confluence pages it points to, then answers two questions.
1. *Is this ticket ready?* A 0 to 100 readiness score with a clear status (Agent-Ready, Needs work, Not ready), the points lost in each area, and findings where the ticket contradicts its spec page. Each finding quotes both sides word for word.
2. *Who does it affect?* A blast radius of people, teams, linked work items and pages from the Teamwork Graph, with the reason each one is included, for example "Mitch Davis > is in team > Team Pulse".

You use it three ways: a Jira issue panel and an Apps page with a setup self-test, a Rovo agent you can ask in chat, and MCP tools so coding agents can fetch the same verified context. Write actions happen only on approval: post the findings as a comment, add an `agent-ready` label, or (through the agent or MCP) post a progress comment after the user confirms the exact text.

**How we built it**
- Forge app on Jira and Confluence. Runs on Atlassian: no external services and no outbound calls. The language model is Atlassian-hosted (Forge LLMs).
- Teamwork Graph curated queries for linked work items, page owners and contributors, and team membership. Every query is checked in tests against the committed Teamwork Graph schema.
- Contradiction check: the hosted model compares the ticket with each spec page and returns quoted claims. **A finding is kept only if both quotes appear word for word in the source text**, so an invented finding is dropped.
- A deterministic scorer with documented weights, so the same input always gives the same score.
- Rovo agent with four actions, and a `rovo:mcp` module exposing the same tools.
- Everything runs as the signed-in user, so people only see what they already have access to.
- 73 unit tests, including end-to-end analysis scenarios with fakes.

**Challenges**
- The Teamwork Graph sometimes answers "permission checks temporarily unavailable". We run graph calls two at a time with backoff, and we split the sources: Jira, Confluence and the contradiction check decide the verdict, while graph reads only enrich the blast radius. A graph outage shows a notice and never silently changes the verdict.
- A hierarchy filter was reported as not implemented on our site, so we read it unfiltered and use Jira's own links for direction.
- No graph query links a ticket to its Confluence page, so we combine Jira remote links, URLs in the description and Confluence search.
- Our own seed data had two mistakes that Rovo pointed out in its answer, which is the product working as intended.

**Accomplishments**
A ticket that looks fine gets a Not ready verdict with the exact conflicting sentences, and the same answer is available in the panel, in chat and to coding agents.

**What we learned**
Agents are only as good as the context they are given, and a score is only trustworthy if it can say what it could not read.

**What's next**
A project-level context health view, goals in the context pack, notifying affected people, and a Teamwork Graph connector that publishes readiness back into the graph.

**Built with:** Atlassian Forge, Forge LLMs, Teamwork Graph API, Rovo agents, Rovo MCP, Forge storage, Jira and Confluence REST APIs, React (UI Kit), Node.js.

**Bonus prizes to select:** Best apps with Teamwork Graph integration, and Best app with Atlassian MCP. (One submission can win one bonus prize. Select both if the form allows, and expect to win at most one.)

**How it meets the main technology requirement:** it is a Forge app integrating Jira, Confluence, the Teamwork Graph and Rovo (agent and MCP).

**Honest limits to state if asked**
- External MCP clients need a site admin to turn on the tools under Connected apps. The MCP module and tools are deployed. (Update this line to "tested with <client>" only if the test is done.)
- Goals, parent and child conflict checks and a project health page are not built.

**Testing instructions for judges:** copy section 6 of `docs/05-submission-and-demo.md`.

## 3. Items to paste into the form

| Field | Value |
|---|---|
| Installation link | from the Developer Console (send it to me to double-check the format) |
| Demo video | public YouTube link |
| Repository | https://github.com/ravindrand0/ripplecontext (must be public if the rules require it) |
| Test instructions | docs/05 section 6 |

## 4. Video script (target 4:00, hard limit under 5:00)

Record on the production install, `one-atlas-fzvz.atlassian.net`. Do one rehearsal first so the numbers below are confirmed on screen.

| Time | On screen | Say |
|---|---|---|
| 0:00 to 0:20 | MOBL-58 in Jira, description visible | "This ticket looks fine. An AI agent would build the wrong thing. Let's see why." |
| 0:20 to 0:50 | Apps, RippleContext, enter `MOBL-58`, Analyse. Result: **Not ready, 61 / 100** | "RippleContext reads the ticket, its links, and the spec page, and says: Not ready, 61 out of 100." |
| 0:50 to 1:35 | The high finding: ticket says "7 days", page says "30 days". Then the score breakdown | "The ticket says seven days of inactivity. The linked policy page says thirty. Both quotes are word for word from the sources, and the model's answer is discarded if it cannot quote them. It also lost points for no acceptance criteria and no owner." |
| 1:35 to 2:15 | Blast radius: Mitch Davis, three teams, MOBL-59, the page, each with a reason | "From the Teamwork Graph: who and which teams this touches, and why. Each line is an evidence path, not a guess." |
| 2:15 to 3:00 | Edit MOBL-58: set "30 days", paste the acceptance criteria, assign an owner. Back to RippleContext, **Re-run analysis**. Status becomes **Agent-Ready**. Click **Mark Agent-Ready**, label appears | "Fix the ticket and the score moves, because the context moved. Now it is Agent-Ready, and approving adds a label." |
| 3:00 to 3:35 | Rovo chat, pick **RippleContext** in the agent picker: "Is MOBL-58 ready, and who does it affect?" | "Same answer in chat, from the same service." |
| 3:35 to 4:00 | MCP client calling `check-readiness` (only if the test passed), or the Apps page self-test. Close on the installation link | "And the same tools are exposed over MCP, so a coding agent gets verified context. It runs entirely on Atlassian, as the signed-in user. Install link in the description." |

**Text to paste into MOBL-58's description for the live fix** (keep the policy link paragraph that is already there):

> Session tokens must expire after 30 days of inactivity, as defined in the session token policy. Acceptance criteria: Given a session token that has been inactive for 30 days, when it is used, then the request fails with 401 and the user must sign in again. Given an active token, when it is used, then its inactivity timer resets. Add tests for expiry and reset.

Then assign the ticket to anyone. Expected result after re-run: all four score areas full or near full, status Agent-Ready. If the score is in the 90s rather than 100, say "the score rose from 61 to <number>". **Rehearse this once**: this expected result has not yet been observed live.

**Fallback if the live edit misbehaves:** show MOBL-60 (verified Agent-Ready) as the "after" and say MOBL-58 is the "before".

Video rules: public on YouTube, no tokens or secrets on screen, no music over the narration, captions on if possible.
