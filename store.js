const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const DATA_FILE = path.join(__dirname, 'data.json');

function ensureDataFile() {
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify({ users: [], tasks: [] }, null, 2), 'utf8');
  }
}

function readData() {
  ensureDataFile();
  const raw = fs.readFileSync(DATA_FILE, 'utf8');
  return JSON.parse(raw || '{"users":[],"tasks":[]}');
}

function writeData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function getUserByEmail(email) {
  const data = readData();
  return data.users.find((user) => user.email === email);
}

function getUserById(id) {
  const data = readData();
  return data.users.find((user) => user.id === id);
}

function addUser({ name, email, passwordHash }) {
  const data = readData();
  const user = {
    id: uuidv4(),
    name,
    email,
    passwordHash,
    createdAt: new Date().toISOString(),
  };
  data.users.push(user);
  writeData(data);
  return user;
}

function getTasksByUserId(userId) {
  const data = readData();
  return data.tasks.filter((task) => task.userId === userId);
}

function addTask({ userId, title, description, dueDate, status }) {
  const data = readData();
  const task = {
    id: uuidv4(),
    userId,
    title,
    description,
    dueDate: dueDate || '',
    status: status || 'pending',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  data.tasks.push(task);
  writeData(data);
  return task;
}

function updateTaskById(taskId, userId, updates) {
  const data = readData();
  const task = data.tasks.find((item) => item.id === taskId && item.userId === userId);
  if (!task) return null;

  task.title = updates.title || task.title;
  task.description = updates.description || task.description;
  task.dueDate = updates.dueDate !== undefined ? updates.dueDate : task.dueDate;
  task.status = updates.status || task.status;
  task.updatedAt = new Date().toISOString();
  writeData(data);
  return task;
}

function deleteTaskById(taskId, userId) {
  const data = readData();
  const index = data.tasks.findIndex((item) => item.id === taskId && item.userId === userId);
  if (index === -1) return false;
  data.tasks.splice(index, 1);
  writeData(data);
  return true;
}

module.exports = {
  readData,
  writeData,
  getUserByEmail,
  getUserById,
  addUser,
  getTasksByUserId,
  addTask,
  updateTaskById,
  deleteTaskById,
};
