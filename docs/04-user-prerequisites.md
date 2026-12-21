# 04. What is needed from you

## Summary

The code can be written and unit-tested in this sandbox (it has network access and Node).
Anything that needs your Atlassian identity (login, deploy, install, admin consent, Devpost,
YouTube) needs you, or needs a credential from you.

## A. Accounts and registrations

| # | What | Why | Cost |
|---|---|---|---|
| 1 | **Devpost account**, registered for Codegeist 2026 at https://codegeist2026.devpost.com/ | Required to submit. Accept the rules. | Free |
| 2 | **Atlassian account** (your own email) | Forge login and the demo site | Free |
| 3 | **Atlassian API token** (https://id.atlassian.com/manage-profile/security/api-tokens) | Non-interactive `forge login` | Free |
| 3a | **Forge Developer Space** (done: `cosmos`) with Developer Terms accepted (https://developer.atlassian.com/console, or `forge developer-spaces create`) | `forge create` and `forge register` fail without it. Makes you its admin and billing admin. | Free |
| 4 | **Forge demo site** from `forge site provision` | Enterprise Jira, Confluence, Rovo, 90 days, one per developer. Judges use the same kind of site, with Rovo and Forge LLMs. | Free |
| 5 | **GitHub account** and a public repo | Source for judges. Check the rules page for whether a public repo is required. | Free |
| 6 | **YouTube account** | The demo video must be public and under 5 minutes | Free |
| 7 | An **MCP client** you can run (Claude Desktop, Cursor, or VS Code with MCP) | To demo and test the MCP tools | Free tier is enough |

Not needed: any LLM API key (Forge LLMs is hosted by Atlassian), any cloud hosting, any database.

## B. Local tools (only if you run commands yourself)

- Node.js (a version supported by the Forge CLI and `nodejs22.x` runtime, check `forge --help` output after install)
- `npm install -g @forge/cli@latest`
- Git

## C. Decisions I need from you

1. **Where do deploy and install steps run?** Pick one:
   - **Option 1 (fastest):** I run them in this sandbox. You provide `FORGE_EMAIL` and `FORGE_API_TOKEN` as sandbox environment secrets. Do not paste the token into chat. I then run `forge deploy`, `forge install`, and the self-test myself.
   - **Option 2:** You run `forge deploy` and `forge install` on your machine from the repo I prepare, and paste back any error output. Slower, more round trips, no credential sharing.
2. **Bonus prize focus.** One entry can win one grand prize and one bonus prize. Candidates: Best apps with Teamwork Graph integration, Best Agents, Best app with Atlassian MCP. I recommend Teamwork Graph first, since blast radius is the strongest graph story. You choose, and the form may let you tick several.
3. **Product name.** Decided: RippleContext. Remaining check for you: browse the Devpost gallery for the name before submitting.
4. **Repo visibility and license.** Default proposal: public, MIT.
5. **Approval for write-backs in the demo.** The app adds a Jira label and comments on the seeded project only.

## D. Things only you can do

- Complete Devpost registration and the final submission form.
- Click through admin consent when installing with Teamwork Graph scopes (you are admin on your demo site).
- Enable the MCP tools under Atlassian Administration > Apps > Sites > your site > Connected apps, so an external client can connect.
- Sign in to your MCP client and approve the OAuth consent.
- Record and upload the demo video (I will write the script).
- Confirm the exact deadline and rules text on Devpost, since I could not open the page directly (it returned HTTP 403 to my tools).

## E. Things I will do

- Write all code, manifest, tests, and seed-data scripts.
- Run unit tests in the sandbox.
- If you choose Option 1, deploy, install, and run the self-test against your demo site.
- Write the judge instructions, Devpost description, and video script.
- Commit to a branch of your repository and, if asked, open a pull request.

## F. Known environment constraints

- Rovo chat is not available on free developer sites. The Forge demo site includes Rovo. Use the demo site, not a free site.
- Installing an app with Teamwork Graph scopes needs an organization admin to consent. On your own demo site you are the admin.
- A Forge demo site lasts 90 days, which covers the judging window to early February 2027 only if provisioned now. If it expires before judging ends, the install link for judges is unaffected, because judges install on their own sites.
- Judging window per a secondary source is 5 Jan to 3 Feb 2027. Keep the app deployed and the link valid until then.
