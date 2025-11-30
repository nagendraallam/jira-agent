const API_BASE_URL = window.location.origin;
const token = localStorage.getItem('token');

if (!token) {
  window.location.href = '/login.html';
}

let currentUser = null;

async function loadCurrentUser() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/auth/me`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });
    
    if (!response.ok) {
      window.location.href = '/login.html';
      return;
    }
    
    const data = await response.json();
    currentUser = data.user;
    updateUI();
  } catch (error) {
    console.error('Error loading user:', error);
    window.location.href = '/login.html';
  }
}

function updateUI() {
  // JIRA status
  if (currentUser.jiraConnected) {
    document.getElementById('jira-status').innerHTML = '<span class="connected">Connected</span>';
    document.getElementById('connect-jira-btn').style.display = 'none';
    document.getElementById('disconnect-jira-btn').style.display = 'inline-block';
    document.getElementById('jira-url').disabled = true;
    document.getElementById('jira-email').disabled = true;
    document.getElementById('jira-token').disabled = true;
  } else {
    document.getElementById('jira-status').innerHTML = '<span class="disconnected">Not Connected</span>';
    document.getElementById('connect-jira-btn').style.display = 'inline-block';
    document.getElementById('disconnect-jira-btn').style.display = 'none';
  }
  
  // GitHub status
  if (currentUser.githubConnected) {
    document.getElementById('github-status').innerHTML = '<span class="connected">Connected</span>';
    document.getElementById('connect-github-btn').style.display = 'none';
    document.getElementById('disconnect-github-btn').style.display = 'inline-block';
    document.getElementById('github-username').disabled = true;
    document.getElementById('github-token').disabled = true;
  } else {
    document.getElementById('github-status').innerHTML = '<span class="disconnected">Not Connected</span>';
    document.getElementById('connect-github-btn').style.display = 'inline-block';
    document.getElementById('disconnect-github-btn').style.display = 'none';
  }
}

// Connect JIRA
document.getElementById('connect-jira-btn').addEventListener('click', async () => {
  const baseUrl = document.getElementById('jira-url').value;
  const email = document.getElementById('jira-email').value;
  const apiToken = document.getElementById('jira-token').value;
  
  if (!baseUrl || !email || !apiToken) {
    showMessage('Please fill in all JIRA fields', 'error');
    return;
  }
  
  try {
    const response = await fetch(`${API_BASE_URL}/api/auth/connect/jira`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify({ baseUrl, email, apiToken }),
    });
    
    const data = await response.json();
    
    if (response.ok) {
      showMessage('JIRA connected successfully', 'success');
      currentUser.jiraConnected = true;
      updateUI();
    } else {
      showMessage(data.error || 'Failed to connect JIRA', 'error');
    }
  } catch (error) {
    showMessage('Connection error. Please try again.', 'error');
  }
});

// Connect GitHub
document.getElementById('connect-github-btn').addEventListener('click', async () => {
  const accessToken = document.getElementById('github-token').value;
  const username = document.getElementById('github-username').value;
  
  if (!accessToken) {
    showMessage('Please enter GitHub access token', 'error');
    return;
  }
  
  try {
    const response = await fetch(`${API_BASE_URL}/api/auth/connect/github`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify({ accessToken, username }),
    });
    
    const data = await response.json();
    
    if (response.ok) {
      showMessage('GitHub connected successfully', 'success');
      currentUser.githubConnected = true;
      updateUI();
    } else {
      showMessage(data.error || 'Failed to connect GitHub', 'error');
    }
  } catch (error) {
    showMessage('Connection error. Please try again.', 'error');
  }
});

// Disconnect JIRA
document.getElementById('disconnect-jira-btn').addEventListener('click', async () => {
  if (!confirm('Are you sure you want to disconnect JIRA?')) return;
  
  try {
    const response = await fetch(`${API_BASE_URL}/api/auth/disconnect/jira`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}` },
    });
    
    if (response.ok) {
      showMessage('JIRA disconnected', 'success');
      currentUser.jiraConnected = false;
      document.getElementById('jira-url').value = '';
      document.getElementById('jira-email').value = '';
      document.getElementById('jira-token').value = '';
      document.getElementById('jira-url').disabled = false;
      document.getElementById('jira-email').disabled = false;
      document.getElementById('jira-token').disabled = false;
      updateUI();
    }
  } catch (error) {
    showMessage('Error disconnecting JIRA', 'error');
  }
});

// Disconnect GitHub
document.getElementById('disconnect-github-btn').addEventListener('click', async () => {
  if (!confirm('Are you sure you want to disconnect GitHub?')) return;
  
  try {
    const response = await fetch(`${API_BASE_URL}/api/auth/disconnect/github`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}` },
    });
    
    if (response.ok) {
      showMessage('GitHub disconnected', 'success');
      currentUser.githubConnected = false;
      document.getElementById('github-username').value = '';
      document.getElementById('github-token').value = '';
      document.getElementById('github-username').disabled = false;
      document.getElementById('github-token').disabled = false;
      updateUI();
    }
  } catch (error) {
    showMessage('Error disconnecting GitHub', 'error');
  }
});

function showMessage(text, type) {
  const messageEl = document.getElementById('message');
  messageEl.textContent = text;
  messageEl.className = `message ${type}`;
  setTimeout(() => {
    messageEl.textContent = '';
    messageEl.className = 'message';
  }, 5000);
}

loadCurrentUser();

