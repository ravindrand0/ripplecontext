# RippleContext privacy and data handling

RippleContext is an Atlassian Forge app for Jira and Confluence, built and maintained by an individual developer (GitHub: ravindrand0). It was built for the Codegeist 2026 hackathon.

## What the app reads
When a signed-in user opens the app or asks the RippleContext agent about a Jira issue, the app reads, **as that user and with that user's permissions**:
- the Jira issue (summary, description, status, assignee, reporter, links, comment authors);
- Confluence pages linked to the issue;
- Teamwork Graph data for the issue (related work items, teams, page owners).

The app cannot read anything the signed-in user cannot already see.

## Where data goes
- **Nothing leaves Atlassian.** The app makes no calls to external services and declares no external network access.
- Analysis uses Atlassian-hosted language models (Forge LLMs). Atlassian's own terms and moderation apply to those requests.

## What the app stores
Data is kept only in the app's Forge hosted storage, inside Atlassian's infrastructure:
- **Analysis results:** kept for **15 minutes**, then expire automatically. They can contain display names that Jira returned.
- **Model verdicts** for a ticket and page pair: kept for **12 hours**, then expire automatically.
- **Audit trail:** when a user clicks a write action (post findings, mark Agent-Ready, post progress), the app records who (the Atlassian **account ID only**), when, what action, and the resulting status and score. The last 20 entries per issue are kept. The app does not store names, email addresses or avatars here.

## What the app writes
Only when a user explicitly clicks a button or confirms a request to the agent, and always as that user:
- a Jira comment (findings or a progress update);
- the `agent-ready` label on the issue.

The app never edits Confluence pages.

## Retention and deletion
Cached data expires on its own as described above. The audit trail is removed when the app is uninstalled from a site. To ask about data, open an issue at https://github.com/ravindrand0.

## Changes
This statement may be updated as the app changes. The latest version is published at the same address.
