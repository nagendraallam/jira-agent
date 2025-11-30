const axios = require("axios");
const { config } = require("../config/config");

class JiraClient {
  constructor() {
    this.baseUrl = config.jira.baseUrl;
    this.email = config.jira.email;
    this.apiToken = config.jira.apiToken;

    // Create base axios instance with authentication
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

  /**
   * Search for a user by email or display name
   * @param {string} query - User email or name
   * @returns {Promise<Object|null>} User object or null if not found
   */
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

  /**
   * Get assigned issues for a user
   * @param {string} accountId - JIRA account ID
   * @param {number} maxResults - Maximum number of results to return
   * @returns {Promise<Array>} Array of issues
   */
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

  /**
   * Get recently updated issues for a user
   * @param {string} accountId - JIRA account ID
   * @param {number} days - Number of days to look back
   * @returns {Promise<Array>} Array of recently updated issues
   */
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

  /**
   * Format JIRA issues into a readable structure
   * @param {Array} issues - Array of JIRA issues
   * @returns {Array} Formatted issues
   */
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

  /**
   * Get comprehensive activity data for a user
   * @param {string} userName - User name or email to search for
   * @returns {Promise<Object>} User activity data
   */
  async getUserActivity(userName) {
    try {
      // Find the user
      const user = await this.findUser(userName);

      if (!user) {
        return {
          found: false,
          message: `User "${userName}" not found in JIRA`,
        };
      }

      // Get assigned and recent issues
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

module.exports = JiraClient;
