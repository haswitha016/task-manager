const express = require('express');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const {
  readData,
  writeData,
  getUserByEmail,
  getUserById,
  addUser,
  getTasksByUserId,
  addTask,
  updateTaskById,
  deleteTaskById,
} = require('./store');

const SECRET = 'task-manager-secret-v1';
const TOKEN_EXPIRES = '12h';
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function createToken(user) {
  return jwt.sign({ id: user.id, email: user.email }, SECRET, { expiresIn: TOKEN_EXPIRES });
}

function authMiddleware(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authorization token required' });
  }

  const token = header.split(' ')[1];
  try {
    const payload = jwt.verify(token, SECRET);
    const user = getUserById(payload.id);
    if (!user) {
      return res.status(401).json({ error: 'Invalid token user' });
    }
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

app.post('/api/register', (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required' });
  }

  const existingUser = getUserByEmail(email.toLowerCase());
  if (existingUser) {
    return res.status(400).json({ error: 'A user with that email already exists' });
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const user = addUser({ name, email: email.toLowerCase(), passwordHash });
  const token = createToken(user);
  res.json({ token, user: { id: user.id, name: user.name, email: user.email } });
});

app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const user = getUserByEmail(email.toLowerCase());
  if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const token = createToken(user);
  res.json({ token, user: { id: user.id, name: user.name, email: user.email } });
});

app.get('/api/me', authMiddleware, (req, res) => {
  const { id, name, email } = req.user;
  res.json({ user: { id, name, email } });
});

app.get('/api/tasks', authMiddleware, (req, res) => {
  const tasks = getTasksByUserId(req.user.id);
  res.json({ tasks });
});

app.post('/api/tasks', authMiddleware, (req, res) => {
  const { title, description, dueDate, status } = req.body;
  if (!title || !description) {
    return res.status(400).json({ error: 'Title and description are required' });
  }

  const task = addTask({
    userId: req.user.id,
    title,
    description,
    dueDate: dueDate || '',
    status: status || 'pending',
  });

  res.status(201).json({ task });
});

app.put('/api/tasks/:id', authMiddleware, (req, res) => {
  const taskId = req.params.id;
  const { title, description, dueDate, status } = req.body;
  const updated = updateTaskById(taskId, req.user.id, {
    title,
    description,
    dueDate,
    status,
  });

  if (!updated) {
    return res.status(404).json({ error: 'Task not found' });
  }

  res.json({ task: updated });
});

app.delete('/api/tasks/:id', authMiddleware, (req, res) => {
  const taskId = req.params.id;
  const deleted = deleteTaskById(taskId, req.user.id);
  if (!deleted) {
    return res.status(404).json({ error: 'Task not found' });
  }
  res.json({ success: true });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Task manager app running on http://localhost:${PORT}`);
});
