const api = {
  base: '/api',
  token: () => localStorage.getItem('task_manager_token'),
  headers() {
    const headers = { 'Content-Type': 'application/json' };
    const token = this.token();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  },
  async request(endpoint, options = {}) {
    const response = await fetch(`${this.base}${endpoint}`, {
      ...options,
      headers: { ...(options.headers || {}), ...this.headers() },
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(payload.error || 'Request failed');
    }
    return payload;
  },
};

const ui = {
  authPanel: document.getElementById('auth-panel'),
  taskPanel: document.getElementById('task-panel'),
  authActions: document.getElementById('auth-actions'),
  userGreeting: document.getElementById('user-greeting'),
  taskList: document.getElementById('task-list'),
  taskCount: document.getElementById('task-count'),
  loginForm: document.getElementById('login-form'),
  registerForm: document.getElementById('register-form'),
  showLoginTab: document.getElementById('show-login'),
  showRegisterTab: document.getElementById('show-register'),
  logoutButton: document.getElementById('btn-logout'),
  taskForm: document.getElementById('task-form'),
  taskId: document.getElementById('task-id'),
  titleInput: document.getElementById('task-title'),
  descriptionInput: document.getElementById('task-description'),
  dueDateInput: document.getElementById('task-dueDate'),
  statusSelect: document.getElementById('task-status'),
  cancelButton: document.getElementById('task-cancel'),
};

function showSection(section) {
  if (section === 'auth') {
    ui.authPanel.classList.remove('hidden');
    ui.taskPanel.classList.add('hidden');
  } else {
    ui.authPanel.classList.add('hidden');
    ui.taskPanel.classList.remove('hidden');
  }
}

function setActiveTab(tab) {
  ui.showLoginTab.classList.toggle('active', tab === 'login');
  ui.showRegisterTab.classList.toggle('active', tab === 'register');
  ui.loginForm.classList.toggle('hidden', tab !== 'login');
  ui.registerForm.classList.toggle('hidden', tab !== 'register');
}

function showAlert(message) {
  alert(message);
}

async function loadTasks() {
  try {
    const { tasks } = await api.request('/tasks');
    renderTasks(tasks);
  } catch (err) {
    console.error(err);
    handleAuthError(err);
  }
}

function renderTasks(tasks) {
  ui.taskList.innerHTML = '';
  ui.taskCount.textContent = `${tasks.length} task${tasks.length === 1 ? '' : 's'}`;

  if (tasks.length === 0) {
    ui.taskList.innerHTML = '<p>No tasks yet. Add one using the form above.</p>';
    return;
  }

  tasks.forEach((task) => {
    const card = document.createElement('article');
    card.className = 'task-card';
    card.innerHTML = `
      <div class="task-meta">
        <strong>${escapeHtml(task.title)}</strong>
        <span>${task.status}</span>
      </div>
      <p>${escapeHtml(task.description)}</p>
      <div class="task-meta">
        <span>${task.dueDate ? `Due: ${escapeHtml(task.dueDate)}` : 'No due date'}</span>
        <small>Updated ${new Date(task.updatedAt).toLocaleDateString()}</small>
      </div>
      <div class="task-actions">
        <button class="btn btn-secondary" data-action="edit" data-id="${task.id}">Edit</button>
        <button class="btn btn-secondary" data-action="delete" data-id="${task.id}">Delete</button>
      </div>
    `;
    ui.taskList.appendChild(card);
  });
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function fillUserInfo(user) {
  ui.userGreeting.textContent = `Logged in as ${user.name}`;
}

async function initAuth() {
  const token = api.token();
  if (!token) {
    showSection('auth');
    return;
  }

  try {
    const { user } = await api.request('/me');
    fillUserInfo(user);
    showSection('tasks');
    await loadTasks();
  } catch (err) {
    console.error(err);
    clearSession();
    showSection('auth');
  }
}

function clearSession() {
  localStorage.removeItem('task_manager_token');
  showSection('auth');
}

function handleAuthError(error) {
  if (error.message.toLowerCase().includes('token') || error.message.toLowerCase().includes('invalid')) {
    clearSession();
  }
}

async function authenticate(path, body) {
  const response = await api.request(path, {
    method: 'POST',
    body: JSON.stringify(body),
  });

  localStorage.setItem('task_manager_token', response.token);
  fillUserInfo(response.user);
  showSection('tasks');
  await loadTasks();
}

function resetForm() {
  ui.taskId.value = '';
  ui.titleInput.value = '';
  ui.descriptionInput.value = '';
  ui.dueDateInput.value = '';
  ui.statusSelect.value = 'pending';
}

async function submitTask(event) {
  event.preventDefault();
  const payload = {
    title: ui.titleInput.value.trim(),
    description: ui.descriptionInput.value.trim(),
    dueDate: ui.dueDateInput.value || '',
    status: ui.statusSelect.value,
  };

  if (!payload.title || !payload.description) {
    showAlert('Please provide a title and description.');
    return;
  }

  try {
    if (ui.taskId.value) {
      await api.request(`/tasks/${ui.taskId.value}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
    } else {
      await api.request('/tasks', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    }
    resetForm();
    await loadTasks();
  } catch (err) {
    console.error(err);
    showAlert(err.message || 'Unable to save task.');
  }
}

async function handleTaskAction(event) {
  const button = event.target.closest('button');
  if (!button) return;
  const taskId = button.dataset.id;
  const action = button.dataset.action;

  if (action === 'edit') {
    const tasks = await api.request('/tasks');
    const task = tasks.tasks.find((item) => item.id === taskId);
    if (!task) return;
    ui.taskId.value = task.id;
    ui.titleInput.value = task.title;
    ui.descriptionInput.value = task.description;
    ui.dueDateInput.value = task.dueDate || '';
    ui.statusSelect.value = task.status || 'pending';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  if (action === 'delete') {
    if (!confirm('Delete this task?')) return;
    try {
      await api.request(`/tasks/${taskId}`, { method: 'DELETE' });
      await loadTasks();
    } catch (err) {
      console.error(err);
      showAlert(err.message || 'Unable to delete task.');
    }
  }
}

ui.showLoginTab.addEventListener('click', () => setActiveTab('login'));
ui.showRegisterTab.addEventListener('click', () => setActiveTab('register'));
ui.logoutButton.addEventListener('click', () => {
  clearSession();
  setActiveTab('login');
});
ui.loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  await authenticate('/login', {
    email: document.getElementById('login-email').value.trim(),
    password: document.getElementById('login-password').value,
  });
});
ui.registerForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  await authenticate('/register', {
    name: document.getElementById('register-name').value.trim(),
    email: document.getElementById('register-email').value.trim(),
    password: document.getElementById('register-password').value,
  });
});
ui.taskForm.addEventListener('submit', submitTask);
ui.cancelButton.addEventListener('click', resetForm);
ui.taskList.addEventListener('click', handleTaskAction);

initAuth();
