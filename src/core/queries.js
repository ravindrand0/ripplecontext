// Teamwork Graph curated queries used by RippleContext.
// Every query is validated against schema/twg.graphql in tests/queries.test.js.
// "OP" is replaced with a valid operation name by the graph client.

const PAGE = 'pageInfo { hasNextPage endCursor }';
const USER = 'assignee { __typename ... on AtlassianUser { accountId name } }';
const PERSON = '__typename ... on AtlassianUser { accountId name }';

export const Q = {
  /** Related work items. Pass `kinds` (BLOCKS, BLOCKED_BY, PARENT, CHILD, LINKED) to filter. */
  hierarchy: {
    field: 'jiraWorkItemHierarchy',
    text: `query OP($id: ID!, $kinds: [JiraWorkItemHierarchyKind!], $first: Int, $after: String) {
      jiraWorkItemHierarchy(id: $id, kinds: $kinds, first: $first, after: $after) {
        edges { node { __typename ... on JiraWorkItem { id key summary status { name statusCategory { key } } ${USER} } } }
        ${PAGE}
      }
    }`,
  },
  comments: {
    field: 'jiraWorkItemComments',
    text: `query OP($id: ID!, $since: String!, $first: Int, $after: String) {
      jiraWorkItemComments(id: $id, since: $since, first: $first, after: $after) {
        edges { node { __typename ... on JiraWorkItemComment { id createdAt author { ${PERSON} } } } }
        ${PAGE}
      }
    }`,
  },
  userTeams: {
    field: 'atlassianUserInTeams',
    text: `query OP($userId: ID!, $first: Int, $after: String) {
      atlassianUserInTeams(userId: $userId, first: $first, after: $after) {
        edges { node { __typename ... on AtlassianTeam { id displayName } } }
        ${PAGE}
      }
    }`,
  },
  teamsBySpace: {
    field: 'atlassianTeamsBySpace',
    text: `query OP($spaceAri: ID!, $first: Int, $after: String) {
      atlassianTeamsBySpace(spaceAri: $spaceAri, first: $first, after: $after) {
        edges { node { __typename ... on AtlassianTeam { id displayName } } }
        ${PAGE}
      }
    }`,
  },
  pageOwners: {
    field: 'confluencePageOwners',
    text: `query OP($id: ID!, $first: Int, $after: String) {
      confluencePageOwners(id: $id, first: $first, after: $after) {
        edges { node { ${PERSON} } }
        ${PAGE}
      }
    }`,
  },
  pageContributors: {
    field: 'confluencePageContributors',
    text: `query OP($id: ID!, $first: Int, $after: String) {
      confluencePageContributors(id: $id, first: $first, after: $after) {
        edges { node { ${PERSON} } }
        ${PAGE}
      }
    }`,
  },
};

export const ARI = {
  issue: (cloudId, issueId) => `ari:cloud:jira:${cloudId}:issue/${issueId}`,
  project: (cloudId, projectId) => `ari:cloud:jira:${cloudId}:project/${projectId}`,
  page: (cloudId, pageId) => `ari:cloud:confluence:${cloudId}:page/${pageId}`,
  user: (accountId) => `ari:cloud:identity::user/${accountId}`,
};
