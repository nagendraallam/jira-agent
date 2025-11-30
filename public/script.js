// API configuration
const API_BASE_URL = window.location.origin;

// Check if user is logged in
const token = localStorage.getItem("token");
if (!token) {
  window.location.href = "/login.html";
}

// DOM elements
const chatMessages = document.getElementById("chat-messages");
const queryForm = document.getElementById("query-form");
const queryInput = document.getElementById("query-input");
const sendButton = document.getElementById("send-button");
const buttonText = document.getElementById("button-text");
const buttonLoading = document.getElementById("button-loading");
const statusDot = document.getElementById("status-dot");
const statusText = document.getElementById("status-text");
const exampleButtons = document.querySelectorAll(".example-btn");

// State
let isProcessing = false;
let currentUser = null;

async function loadCurrentUser() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/auth/me`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.href = "/login.html";
      return;
    }

    const data = await response.json();
    currentUser = data.user;

    // Update UI based on connection status
    updateConnectionStatus();
  } catch (error) {
    console.error("Error loading user:", error);
    localStorage.removeItem("token");
    window.location.href = "/login.html";
  }
}

function updateConnectionStatus() {
  const jiraStatus = currentUser.jiraConnected ? "Connected" : "Not connected";
  const githubStatus = currentUser.githubConnected
    ? "Connected"
    : "Not connected";

  if (currentUser.jiraConnected || currentUser.githubConnected) {
    statusDot.classList.add("connected");
    statusText.textContent = `JIRA: ${jiraStatus} | GitHub: ${githubStatus}`;
  } else {
    statusDot.classList.add("error");
    statusText.textContent = "No services connected - Go to Settings to connect JIRA or GitHub";
    
    // Show a welcome message
    addMessage(
      "Welcome! To get started, please connect at least one service (JIRA or GitHub) in Settings. Click the Settings link above.",
      false
    );
  }
}

/**
 * Add a message to the chat
 */
function addMessage(content, isUser = false, isError = false) {
  const messageDiv = document.createElement("div");
  messageDiv.className = `message ${isUser ? "user-message" : "bot-message"} ${
    isError ? "error-message" : ""
  }`;

  const contentDiv = document.createElement("div");
  contentDiv.className = "message-content";

  // Parse markdown-style formatting
  const formattedContent = formatMessage(content);
  contentDiv.innerHTML = formattedContent;

  messageDiv.appendChild(contentDiv);
  chatMessages.appendChild(messageDiv);

  // Scroll to bottom
  chatMessages.scrollTop = chatMessages.scrollHeight;

  return messageDiv;
}

/**
 * Format message with basic markdown-style support
 */
function formatMessage(text) {
  // Convert markdown-style links [text](url) to HTML links
  text = text.replace(
    /\[([^\]]+)\]\(([^)]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
  );

  // Convert **bold** to <strong>
  text = text.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");

  // Convert line breaks to <br>
  text = text.replace(/\n/g, "<br>");

  return text;
}

/**
 * Set loading state
 */
function setLoading(loading) {
  isProcessing = loading;
  sendButton.disabled = loading;

  if (loading) {
    buttonText.style.display = "none";
    buttonLoading.style.display = "inline-block";
    queryInput.disabled = true;
  } else {
    buttonText.style.display = "inline";
    buttonLoading.style.display = "none";
    queryInput.disabled = false;
    queryInput.focus();
  }
}

/**
 * Send query to API
 */
async function sendQuery(query) {
  if (!query.trim() || isProcessing) return;

  // Add user message
  addMessage(query, true);

  // Clear input
  queryInput.value = "";

  // Set loading state
  setLoading(true);

  try {
    const response = await fetch(`${API_BASE_URL}/api/query`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ query }),
    });

    const data = await response.json();

    if (response.ok && data.success) {
      // Add bot response
      addMessage(data.response);

      // Log data to console for debugging
      console.log("Response data:", data.data);
    } else {
      // Add error message
      const errorMessage =
        data.response ||
        data.error ||
        "Sorry, something went wrong. Please try again.";
      addMessage(errorMessage, false, true);

      if (data.suggestion) {
        addMessage(data.suggestion, false);
      }
    }
  } catch (error) {
    console.error("Error sending query:", error);
    addMessage(
      "Failed to connect to the server. Please check your connection and try again.",
      false,
      true
    );
  } finally {
    setLoading(false);
  }
}

/**
 * Handle form submission
 */
queryForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const query = queryInput.value.trim();
  if (query) {
    sendQuery(query);
  }
});

/**
 * Handle example button clicks
 */
exampleButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const query = button.dataset.query;
    queryInput.value = query;
    sendQuery(query);
  });
});

/**
 * Handle Enter key in input
 */
queryInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    queryForm.dispatchEvent(new Event("submit"));
  }
});

// Logout
document.getElementById("logout-link")?.addEventListener("click", (e) => {
  e.preventDefault();
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  window.location.href = "/login.html";
});

function init() {
  // Check if redirected from OAuth with token
  const urlParams = new URLSearchParams(window.location.search);
  const tokenFromUrl = urlParams.get('token');
  
  if (tokenFromUrl) {
    localStorage.setItem('token', tokenFromUrl);
    // Clean URL
    window.history.replaceState({}, document.title, '/');
  }
  
  loadCurrentUser();
  queryInput.focus();
}

// Start the app when DOM is loaded
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
