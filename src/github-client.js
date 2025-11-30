const axios = require("axios");
const { config } = require("../config/config");

class GitHubClient {
  constructor() {
    this.token = config.github.token;
    this.baseUrl = config.github.baseUrl;

    // Create axios instance with authentication
    this.client = axios.create({
      baseURL: this.baseUrl,
      headers: {
        Authorization: `token ${this.token}`,
        Accept: "application/vnd.github.v3+json",
        "User-Agent": "Team-Activity-Monitor",
      },
    });
  }

  /**
   * Search for a GitHub user
   * @param {string} username - GitHub username
   * @returns {Promise<Object|null>} User object or null if not found
   */
  async findUser(username) {
    try {
      const response = await this.client.get(`/users/${username}`);
      return response.data;
    } catch (error) {
      if (error.response && error.response.status === 404) {
        return null;
      }
      console.error("Error finding user in GitHub:", error.message);
      throw new Error(`Failed to find user in GitHub: ${error.message}`);
    }
  }

  /**
   * Search for users by name or email
   * @param {string} query - Search query
   * @returns {Promise<Array>} Array of users
   */
  async searchUsers(query) {
    try {
      const response = await this.client.get("/search/users", {
        params: { q: query },
      });
      return response.data.items || [];
    } catch (error) {
      console.error("Error searching users:", error.message);
      return [];
    }
  }

  /**
   * Get recent commits by a user across all repositories
   * @param {string} username - GitHub username
   * @param {number} days - Number of days to look back
   * @returns {Promise<Array>} Array of recent commits
   */
  async getRecentCommits(username, days = 7) {
    try {
      const since = new Date();
      since.setDate(since.getDate() - days);
      const sinceISO = since.toISOString();

      // Search for commits by the user
      const response = await this.client.get("/search/commits", {
        params: {
          q: `author:${username} author-date:>${sinceISO.split("T")[0]}`,
          sort: "author-date",
          order: "desc",
          per_page: 30,
        },
        headers: {
          Accept: "application/vnd.github.cloak-preview",
        },
      });

      return response.data.items || [];
    } catch (error) {
      console.error("Error fetching recent commits:", error.message);
      return [];
    }
  }

  /**
   * Get active pull requests by a user
   * @param {string} username - GitHub username
   * @returns {Promise<Array>} Array of pull requests
   */
  async getActivePullRequests(username) {
    try {
      const response = await this.client.get("/search/issues", {
        params: {
          q: `author:${username} type:pr state:open`,
          sort: "updated",
          order: "desc",
          per_page: 20,
        },
      });

      return response.data.items || [];
    } catch (error) {
      console.error("Error fetching pull requests:", error.message);
      return [];
    }
  }

  /**
   * Get repositories user has recently contributed to
   * @param {string} username - GitHub username
   * @param {number} days - Number of days to look back
   * @returns {Promise<Array>} Array of repositories
   */
  async getRecentRepositories(username, days = 30) {
    try {
      const commits = await this.getRecentCommits(username, days);

      // Extract unique repositories from commits
      const repoMap = new Map();
      commits.forEach((commit) => {
        if (commit.repository && !repoMap.has(commit.repository.full_name)) {
          repoMap.set(commit.repository.full_name, {
            name: commit.repository.full_name,
            url: commit.repository.html_url,
            description: commit.repository.description,
          });
        }
      });

      return Array.from(repoMap.values());
    } catch (error) {
      console.error("Error fetching recent repositories:", error.message);
      return [];
    }
  }

  /**
   * Format commits into a readable structure
   * @param {Array} commits - Array of GitHub commits
   * @returns {Array} Formatted commits
   */
  formatCommits(commits) {
    return commits.map((commit) => ({
      sha: commit.sha.substring(0, 7),
      message: commit.commit.message.split("\n")[0], // First line only
      repository: commit.repository?.full_name || "Unknown",
      date: new Date(commit.commit.author.date).toLocaleDateString(),
      url: commit.html_url,
    }));
  }

  /**
   * Format pull requests into a readable structure
   * @param {Array} prs - Array of GitHub pull requests
   * @returns {Array} Formatted pull requests
   */
  formatPullRequests(prs) {
    return prs.map((pr) => ({
      number: pr.number,
      title: pr.title,
      state: pr.state,
      repository: pr.repository_url.split("/").slice(-2).join("/"),
      created: new Date(pr.created_at).toLocaleDateString(),
      updated: new Date(pr.updated_at).toLocaleDateString(),
      url: pr.html_url,
    }));
  }

  /**
   * Get comprehensive activity data for a user
   * @param {string} userName - GitHub username
   * @returns {Promise<Object>} User activity data
   */
  async getUserActivity(userName) {
    try {
      // Find the user
      const user = await this.findUser(userName);

      if (!user) {
        // Try searching for the user
        const searchResults = await this.searchUsers(userName);
        if (searchResults.length === 0) {
          return {
            found: false,
            message: `User "${userName}" not found in GitHub`,
          };
        }
        // Use first search result
        const foundUser = await this.findUser(searchResults[0].login);
        if (!foundUser) {
          return {
            found: false,
            message: `User "${userName}" not found in GitHub`,
          };
        }
        return this.getUserActivity(foundUser.login);
      }
      console.log(user);

      // Get all activity data in parallel
      const [commits, pullRequests, repositories] = await Promise.all([
        this.getRecentCommits(user.login),
        this.getActivePullRequests(user.login),
        this.getRecentRepositories(user.login),
      ]);

      return {
        found: true,
        user: {
          login: user.login,
          name: user.name,
          email: user.email,
          profileUrl: user.html_url,
        },
        recentCommits: this.formatCommits(commits),
        activePullRequests: this.formatPullRequests(pullRequests),
        recentRepositories: repositories,
        totalCommits: commits.length,
        totalPRs: pullRequests.length,
      };
    } catch (error) {
      console.error("Error getting user activity:", error.message);
      throw error;
    }
  }
}

module.exports = GitHubClient;
