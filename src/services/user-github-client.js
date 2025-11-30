const axios = require("axios");

class UserGitHubClient {
  constructor(userCredentials) {
    this.token = userCredentials.accessToken;
    this.baseUrl = "https://api.github.com";

    this.client = axios.create({
      baseURL: this.baseUrl,
      headers: {
        Authorization: `token ${this.token}`,
        Accept: "application/vnd.github.v3+json",
        "User-Agent": "Team-Activity-Monitor",
      },
    });
  }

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

  async getRecentCommits(username, days = 7) {
    try {
      const since = new Date();
      since.setDate(since.getDate() - days);
      const sinceISO = since.toISOString();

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

  formatCommits(commits) {
    return commits.map((commit) => ({
      sha: commit.sha.substring(0, 7),
      message: commit.commit.message.split("\n")[0],
      repository: commit.repository?.full_name || "Unknown",
      date: new Date(commit.commit.author.date).toLocaleDateString(),
      url: commit.html_url,
    }));
  }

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

  async getUserActivity(userName) {
    try {
      const user = await this.findUser(userName);

      if (!user) {
        return {
          found: false,
          message: `User "${userName}" not found in GitHub`,
        };
      }

      const [commits, pullRequests] = await Promise.all([
        this.getRecentCommits(user.login),
        this.getActivePullRequests(user.login),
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
        totalCommits: commits.length,
        totalPRs: pullRequests.length,
      };
    } catch (error) {
      console.error("Error getting user activity:", error.message);
      throw error;
    }
  }
}

module.exports = UserGitHubClient;

