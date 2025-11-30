const OpenAI = require("openai");
const { config } = require("../config/config");
const UserJiraClient = require("./services/user-jira-client");
const UserGitHubClient = require("./services/user-github-client");

class QueryProcessor {
  constructor(userCredentials = null) {
    this.openai = new OpenAI({
      apiKey: config.openai.apiKey,
    });

    // If user credentials provided, use them; otherwise null (will throw error if used)
    this.jiraClient = userCredentials?.jira
      ? new UserJiraClient(userCredentials.jira)
      : null;
    this.githubClient = userCredentials?.github
      ? new UserGitHubClient(userCredentials.github)
      : null;

    this.tools = [
      {
        type: "function",
        function: {
          name: "get_jira_activity",
          description:
            "Get a user's JIRA activity including assigned issues, current tasks, and recent updates.",
          parameters: {
            type: "object",
            properties: {
              username: {
                type: "string",
                description:
                  "The username, email, or display name of the user to look up in JIRA",
              },
            },
            required: ["username"],
          },
        },
      },
      {
        type: "function",
        function: {
          name: "get_github_activity",
          description:
            "Get a user's GitHub activity including recent commits, pull requests, and repositories.",
          parameters: {
            type: "object",
            properties: {
              username: {
                type: "string",
                description: "The GitHub username to look up",
              },
            },
            required: ["username"],
          },
        },
      },
      {
        type: "function",
        function: {
          name: "get_user_activity",
          description:
            "Get complete activity from both JIRA and GitHub for a user.",
          parameters: {
            type: "object",
            properties: {
              username: {
                type: "string",
                description: "The username to look up across both platforms",
              },
            },
            required: ["username"],
          },
        },
      },
    ];
  }

  async executeTool(toolName, args) {
    try {
      switch (toolName) {
        case "get_jira_activity":
          if (!this.jiraClient) {
            return { error: true, message: "JIRA not connected" };
          }
          return await this.jiraClient.getUserActivity(args.username);

        case "get_github_activity":
          if (!this.githubClient) {
            return { error: true, message: "GitHub not connected" };
          }
          return await this.githubClient.getUserActivity(args.username);

        case "get_user_activity":
          const results = {};
          if (this.jiraClient) {
            results.jira = await this.jiraClient.getUserActivity(args.username);
          } else {
            results.jira = { error: true, message: "JIRA not connected" };
          }
          if (this.githubClient) {
            results.github = await this.githubClient.getUserActivity(
              args.username
            );
          } else {
            results.github = { error: true, message: "GitHub not connected" };
          }
          return results;

        default:
          throw new Error(`Unknown tool: ${toolName}`);
      }
    } catch (error) {
      console.error(`Error executing tool ${toolName}:`, error.message);
      return {
        error: true,
        message: error.message,
        toolName,
      };
    }
  }

  async processQuery(userQuery) {
    const messages = [
      {
        role: "system",
        content: `You are a team activity assistant. Help users understand what team members are working on by checking JIRA and GitHub. Use the provided tools to fetch data and provide clear summaries.`,
      },
      {
        role: "user",
        content: userQuery,
      },
    ];

    let iterationCount = 0;
    const maxIterations = 5;

    while (iterationCount < maxIterations) {
      iterationCount++;

      const response = await this.openai.chat.completions.create({
        model: "gpt-3.5-turbo",
        messages: messages,
        tools: this.tools,
        tool_choice: "auto",
        temperature: 0.7,
      });

      const assistantMessage = response.choices[0].message;
      messages.push(assistantMessage);

      if (
        assistantMessage.tool_calls &&
        assistantMessage.tool_calls.length > 0
      ) {
        for (const toolCall of assistantMessage.tool_calls) {
          const toolName = toolCall.function.name;
          const toolArgs = JSON.parse(toolCall.function.arguments);

          const toolResult = await this.executeTool(toolName, toolArgs);

          messages.push({
            role: "tool",
            tool_call_id: toolCall.id,
            content: JSON.stringify(toolResult),
          });
        }
        continue;
      }

      if (assistantMessage.content) {
        return {
          success: true,
          response: assistantMessage.content,
          iterations: iterationCount,
        };
      }

      break;
    }

    return {
      success: false,
      response:
        "Unable to process request. Please try rephrasing your question.",
      iterations: iterationCount,
    };
  }
}

module.exports = QueryProcessor;
