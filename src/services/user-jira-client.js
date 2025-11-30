const axios = require("axios");

class UserJiraClient {
  constructor(userCredentials) {
    this.baseUrl = userCredentials.baseUrl;
    this.email = userCredentials.email;
    this.apiToken = userCredentials.apiToken;

    this.client = axios.create({
      baseURL: this.baseUrl,
      auth: {
        username: this.email,
        password: this.apiToken,
      },
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
    });
  }

  async findUser(query) {
    try {
      const response = await this.client.get("/rest/api/3/user/search", {
        params: { query },
      });

      if (response.data && response.data.length > 0) {
        return response.data[0];
      }
      return null;
    } catch (error) {
      console.error("Error finding user in JIRA:", error.message);
      throw new Error(`Failed to find user in JIRA: ${error.message}`);
    }
  }

  async getAssignedIssues(accountId, maxResults = 20) {
    try {
      const jql = `assignee = "${accountId}" AND resolution = Unresolved ORDER BY updated DESC`;

      const response = await this.client.get("/rest/api/3/search/jql", {
        params: {
          jql,
          maxResults,
          fields: "summary,status,priority,updated,issuetype,project",
        },
      });

      return response.data.issues || [];
    } catch (error) {
      console.error("Error fetching assigned issues:", error.message);
      return [];
    }
  }

  async getRecentlyUpdatedIssues(accountId, days = 7) {
    try {
      const jql = `assignee = "${accountId}" AND updated >= -${days}d ORDER BY updated DESC`;

      const response = await this.client.get("/rest/api/3/search/jql", {
        params: {
          jql,
          maxResults: 20,
          fields: "summary,status,priority,updated,issuetype,project",
        },
      });

      return response.data.issues || [];
    } catch (error) {
      console.error("Error fetching recently updated issues:", error.message);
      return [];
    }
  }

  formatIssues(issues) {
    return issues.map((issue) => ({
      key: issue.key,
      summary: issue.fields.summary,
      status: issue.fields.status.name,
      priority: issue.fields.priority?.name || "None",
      type: issue.fields.issuetype.name,
      project: issue.fields.project.name,
      updated: new Date(issue.fields.updated).toLocaleDateString(),
      url: `${this.baseUrl}/browse/${issue.key}`,
    }));
  }

  async getUserActivity(userName) {
    try {
      const user = await this.findUser(userName);

      if (!user) {
        return {
          found: false,
          message: `User "${userName}" not found in JIRA`,
        };
      }

      const [assignedIssues, recentIssues] = await Promise.all([
        this.getAssignedIssues(user.accountId),
        this.getRecentlyUpdatedIssues(user.accountId),
      ]);

      return {
        found: true,
        user: {
          displayName: user.displayName,
          email: user.emailAddress,
          accountId: user.accountId,
        },
        assignedIssues: this.formatIssues(assignedIssues),
        recentIssues: this.formatIssues(recentIssues),
        totalAssigned: assignedIssues.length,
      };
    } catch (error) {
      console.error("Error getting user activity:", error.message);
      throw error;
    }
  }
}

module.exports = UserJiraClient;

