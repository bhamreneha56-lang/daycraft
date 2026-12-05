import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { db, hashPassword, verifyPassword, seedDefaultsForUser, UPLOAD_PATH } from './db.ts';
import { getISTDateString, getISTDateTimeString } from './ist.ts';
import {
  computeDashboardAnalytics,
  computeTaskStreak,
  doesTaskOccurOnDate,
  isTaskCompletedOnDate,
  type SettingsRow,
  type TaskRow,
} from './streaks.ts';
import { generateIcsCalendar, parseIcsEvents } from './ics.ts';

const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(express.json({ limit: '5mb' }));
app.use('/uploads', express.static(UPLOAD_PATH));

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_PATH),
  filename: (_req, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${safe}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 15 * 1024 * 1024 } });

interface AuthedRequest extends express.Request {
  userId?: number;
  username?: string;
  token?: string;
}

function getTokenFromReq(req: express.Request): string | null {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) return auth.slice(7).trim();
  const qToken = req.query.token;
  if (typeof qToken === 'string' && qToken) return qToken;
  return null;
}

function requireAuth(req: AuthedRequest, res: express.Response, next: express.NextFunction) {
  const token = getTokenFromReq(req);
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  const row = db.prepare(`
    SELECT s.token, u.id as user_id, u.username
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token = ?
  `).get(token) as { token: string; user_id: number; username: string } | undefined;

  if (!row) return res.status(401).json({ error: 'Invalid session' });
  req.userId = row.user_id;
  req.username = row.username;
  req.token = row.token;
  next();
}

function enrichTasks(userId: number, todayIST: string) {
  const tasks = db.prepare(`SELECT * FROM tasks WHERE user_id = ? ORDER BY created_at DESC`).all(userId) as unknown as TaskRow[];
  const subtasks = db.prepare(`SELECT * FROM subtasks WHERE task_id IN (SELECT id FROM tasks WHERE user_id = ?) ORDER BY sort_order ASC, id ASC`).all(userId) as Array<{
    id: number;
    task_id: number;
    title: string;
    completed: number;
    sort_order: number;
  }>;
  const completions = db.prepare(`SELECT task_id, date FROM task_completions WHERE user_id = ? AND completed = 1`).all(userId) as Array<{ task_id: number; date: string }>;
  const completionSet = new Set(completions.map((c) => `${c.task_id}:${c.date}`));

  const subMap = new Map<number, typeof subtasks>();
  for (const s of subtasks) {
    if (!subMap.has(s.task_id)) subMap.set(s.task_id, []);
    subMap.get(s.task_id)!.push(s);
  }

  return tasks.map((t) => ({
    ...t,
    tags: JSON.parse(t.tags || '[]'),
    links: JSON.parse(t.links || '[]'),
    attachments: JSON.parse(t.attachments || '[]'),
    streak_days_of_week: JSON.parse(t.streak_days_of_week || '[]'),
    subtasks: (subMap.get(t.id) || []).map((s) => ({ ...s, completed: s.completed === 1 })),
    completedToday: isTaskCompletedOnDate(t, todayIST, completionSet),
    occursToday: doesTaskOccurOnDate(t, todayIST),
    streak: computeTaskStreak(t, completionSet, todayIST),
  }));
}

// Health
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, istDate: getISTDateString() });
});

// Auth status
app.get('/api/auth/status', (req, res) => {
  const countRow = db.prepare(`SELECT COUNT(*) as c FROM users`).get() as { c: number };
  const hasUser = countRow.c > 0;
  const token = getTokenFromReq(req);
  let user: { id: number; username: string } | null = null;
  if (token) {
    const row = db.prepare(`
      SELECT u.id, u.username FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?
    `).get(token) as { id: number; username: string } | undefined;
    if (row) user = row;
  }
  res.json({ hasUser, authenticated: Boolean(user), user });
});

// Create Account (first-time setup or new user)
app.post('/api/auth/setup', (req, res) => {
  const { username, password } = req.body || {};
  const cleanUser = String(username || '').trim();
  if (cleanUser.length < 2 || String(password || '').length < 4) {
    return res.status(400).json({ error: 'Username (min 2 chars) and password (min 4 chars) are required.' });
  }
  const existing = db.prepare(`SELECT id FROM users WHERE LOWER(username) = LOWER(?)`).get(cleanUser) as { id: number } | undefined;
  if (existing) {
    return res.status(400).json({ error: 'Username already exists. Please sign in instead.' });
  }
  const { hash, salt } = hashPassword(String(password));
  const now = getISTDateTimeString();
  const result = db.prepare(`INSERT INTO users (username, password_hash, salt, created_at) VALUES (?, ?, ?, ?)`).run(
    cleanUser,
    hash,
    salt,
    now
  );
  const userId = Number(result.lastInsertRowid);
  seedDefaultsForUser(userId);
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare(`INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)`).run(token, userId, now);
  res.json({ token, user: { id: userId, username: cleanUser } });
});

// Login
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body || {};
  const user = db.prepare(`SELECT * FROM users WHERE username = ?`).get(String(username || '').trim()) as {
    id: number;
    username: string;
    password_hash: string;
    salt: string;
  } | undefined;

  if (!user || !verifyPassword(String(password || ''), user.password_hash, user.salt)) {
    return res.status(401).json({ error: 'Invalid username or password.' });
  }
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare(`INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)`).run(token, user.id, getISTDateTimeString());
  res.json({ token, user: { id: user.id, username: user.username } });
});

app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
  if (req.token) {
    db.prepare(`DELETE FROM sessions WHERE token = ?`).run(req.token);
  }
  res.json({ ok: true });
});

app.post('/api/auth/forgot-password', (req, res) => {
  const { username, newPassword } = req.body || {};
  const cleanUser = String(username || '').trim();
  const nextPw = String(newPassword || '');
  if (!cleanUser) {
    return res.status(400).json({ error: 'Please enter your username.' });
  }
  if (nextPw.length < 4) {
    return res.status(400).json({ error: 'New password must be at least 4 characters.' });
  }
  const user = db
    .prepare(`SELECT id, username FROM users WHERE LOWER(username) = LOWER(?) LIMIT 1`)
    .get(cleanUser) as { id: number; username: string } | undefined;
  if (!user) {
    return res.status(404).json({ error: 'No account found with that username.' });
  }
  const { hash, salt } = hashPassword(nextPw);
  db.prepare(`UPDATE users SET password_hash = ?, salt = ? WHERE id = ?`).run(hash, salt, user.id);
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare(`INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)`).run(token, user.id, getISTDateTimeString());
  res.json({ ok: true, token, user: { id: user.id, username: user.username } });
});

app.post('/api/auth/change-credentials', requireAuth, (req: AuthedRequest, res) => {
  const { currentPassword, newUsername, newPassword, forgotDirect } = req.body || {};
  const user = db.prepare(`SELECT * FROM users WHERE id = ?`).get(req.userId!) as {
    id: number;
    username: string;
    password_hash: string;
    salt: string;
  };
  if (!forgotDirect && (newPassword || currentPassword)) {
    if (!verifyPassword(String(currentPassword || ''), user.password_hash, user.salt)) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }
  }
  const nextUsername = String(newUsername || user.username).trim();
  if (nextUsername.length < 2) {
    return res.status(400).json({ error: 'Name must be at least 2 characters.' });
  }
  const taken = db
    .prepare(`SELECT id FROM users WHERE LOWER(username) = LOWER(?) AND id != ?`)
    .get(nextUsername, user.id) as { id: number } | undefined;
  if (taken) {
    return res.status(400).json({ error: 'That name is already taken.' });
  }
  if (newPassword && String(newPassword).length < 4) {
    return res.status(400).json({ error: 'New password must be at least 4 characters.' });
  }
  if (newPassword) {
    const { hash, salt } = hashPassword(String(newPassword));
    db.prepare(`UPDATE users SET username = ?, password_hash = ?, salt = ? WHERE id = ?`).run(nextUsername, hash, salt, user.id);
  } else {
    db.prepare(`UPDATE users SET username = ? WHERE id = ?`).run(nextUsername, user.id);
  }
  res.json({ ok: true, username: nextUsername });
});

// Dashboard bundle
app.get('/api/dashboard', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId!;
  const todayIST = getISTDateString();
  const analytics = computeDashboardAnalytics(userId, todayIST);
  const settings = db.prepare(`SELECT * FROM settings WHERE user_id = ?`).get(userId) as unknown as SettingsRow;
  const categories = db.prepare(`SELECT * FROM categories WHERE user_id = ? ORDER BY priority_order ASC, id ASC`).all(userId);
  const tasks = enrichTasks(userId, todayIST);
  const focusLogs = db.prepare(`SELECT * FROM focus_logs WHERE user_id = ? ORDER BY date DESC, id DESC LIMIT 200`).all(userId);
  const habits = db.prepare(`SELECT * FROM habits WHERE user_id = ? ORDER BY id ASC`).all(userId).map((h: any) => ({
    ...h,
    days_of_week: JSON.parse(h.days_of_week || '[]'),
  }));
  const habitLogs = db.prepare(`SELECT * FROM habit_logs WHERE user_id = ? ORDER BY date DESC`).all(userId);
  const taskCompletions = db.prepare(`SELECT task_id, date FROM task_completions WHERE user_id = ? AND completed = 1`).all(userId);
  const reelsLogs = db.prepare(`SELECT * FROM reels_logs WHERE user_id = ? ORDER BY date DESC`).all(userId);

  res.json({
    analytics,
    settings: {
      ...settings,
      palette_id: settings.palette_id || 'twilight',
      custom_palette: settings.custom_palette ? JSON.parse(settings.custom_palette) : {},
      consider_core_goals: settings.consider_core_goals === 1,
    },
    categories,
    tasks,
    focusLogs,
    habits,
    habitLogs,
    taskCompletions,
    reelsLogs,
  });
});

// Day Inspector & Editor
app.get('/api/day/:date', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId!;
  const date = String(req.params.date);
  const tasks = db.prepare(`SELECT * FROM tasks WHERE user_id = ?`).all(userId) as unknown as TaskRow[];
  const completions = db.prepare(`SELECT task_id, date FROM task_completions WHERE user_id = ? AND completed = 1`).all(userId) as Array<{ task_id: number; date: string }>;
  const completionSet = new Set(completions.map((c) => `${c.task_id}:${c.date}`));

  const dayTasks = tasks
    .filter((t) => doesTaskOccurOnDate(t, date) || isTaskCompletedOnDate(t, date, completionSet))
    .map((t) => ({
      ...t,
      tags: JSON.parse(t.tags || '[]'),
      completedOnDate: isTaskCompletedOnDate(t, date, completionSet),
    }));

  const focusLogs = db.prepare(`SELECT * FROM focus_logs WHERE user_id = ? AND date = ? ORDER BY id DESC`).all(userId, date);
  const dayLog = db.prepare(`SELECT * FROM day_logs WHERE user_id = ? AND date = ?`).get(userId, date) || {
    date,
    wasted_minutes: 0,
    notes: '',
    mood: 'steady',
  };
  const reelsLog = db.prepare(`SELECT * FROM reels_logs WHERE user_id = ? AND date = ?`).get(userId, date) || null;
  const habitLogs = db.prepare(`SELECT * FROM habit_logs WHERE user_id = ? AND date = ?`).all(userId, date);
  const leetcodeLog = db.prepare(`SELECT * FROM leetcode_logs WHERE user_id = ? AND date = ?`).get(userId, date) || {
    date,
    questions_solved: 0,
    submissions: 0,
    notes: '',
  };

  res.json({ date, tasks: dayTasks, focusLogs, dayLog, reelsLog, habitLogs, leetcodeLog });
});

app.put('/api/day/:date', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId!;
  const date = String(req.params.date);
  const { wasted_minutes = 0, notes = '', mood = 'steady' } = req.body || {};
  db.prepare(`
    INSERT INTO day_logs (user_id, date, wasted_minutes, notes, mood, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id, date) DO UPDATE SET
      wasted_minutes = excluded.wasted_minutes,
      notes = excluded.notes,
      mood = excluded.mood,
      updated_at = excluded.updated_at
  `).run(userId, date, Math.max(0, Number(wasted_minutes) || 0), String(notes), String(mood), getISTDateTimeString());
  res.json({ ok: true });
});

// File upload for task attachments
app.post('/api/upload', requireAuth, upload.single('file'), (req: AuthedRequest, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  res.json({
    id: crypto.randomBytes(6).toString('hex'),
    name: req.file.originalname,
    path: `/uploads/${req.file.filename}`,
    size: req.file.size,
    mime: req.file.mimetype,
  });
});

const PALETTE_COLORS = ['#5D9C59', '#3E9298', '#5B5799', '#B86B9A', '#D8A657', '#8B7E74'];

function resolveOrCreateCategory(userId: number, categoryId: unknown, customName?: unknown): number | null {
  const trimmed = typeof customName === 'string' ? customName.trim() : '';
  if (trimmed) {
    const existing = db
      .prepare(`SELECT id FROM categories WHERE user_id = ? AND LOWER(name) = LOWER(?) LIMIT 1`)
      .get(userId, trimmed) as { id: number } | undefined;
    if (existing) return existing.id;

    const countRow = db.prepare(`SELECT COUNT(*) as c, COALESCE(MAX(priority_order), 0) as m FROM categories WHERE user_id = ?`).get(userId) as { c: number; m: number };
    const color = PALETTE_COLORS[countRow.c % PALETTE_COLORS.length];
    const ins = db.prepare(`
      INSERT INTO categories (user_id, name, color, priority_order, target_hours_daily, is_core, has_separate_streak)
      VALUES (?, ?, ?, ?, 1.0, 0, 1)
    `).run(userId, trimmed, color, countRow.m + 1);
    return Number(ins.lastInsertRowid);
  }
  if (categoryId && categoryId !== 'manual_work' && categoryId !== '__custom__') {
    const n = Number(categoryId);
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  return null;
}

// Tasks CRUD
app.post('/api/tasks', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId!;
  const b = req.body || {};
  if (!b.title || !String(b.title).trim()) {
    return res.status(400).json({ error: 'Task title is required.' });
  }
  const now = getISTDateTimeString();
  const resolvedCategoryId = resolveOrCreateCategory(userId, b.category_id, b.custom_category_name);
  const result = db.prepare(`
    INSERT INTO tasks (
      user_id, title, description, notes, priority, status, category_id,
      tags, start_date, due_date, scheduled_date, scheduled_time, duration_minutes,
      recurrence, streak_mode, streak_target_days, streak_days_of_week,
      links, attachments, leetcode_solved, leetcode_submissions, created_at
    ) VALUES (?, ?, ?, ?, ?, 'todo', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    userId,
    String(b.title).trim(),
    String(b.description || ''),
    String(b.notes || ''),
    String(b.priority || 'Medium'),
    resolvedCategoryId,
    JSON.stringify(b.tags || []),
    String(b.start_date || ''),
    String(b.due_date || getISTDateString()),
    String(b.scheduled_date || b.due_date || getISTDateString()),
    String(b.scheduled_time || ''),
    Number(b.duration_minutes || 60),
    String(b.recurrence || 'none'),
    String(b.streak_mode || 'none'),
    b.streak_target_days ? Number(b.streak_target_days) : null,
    JSON.stringify(b.streak_days_of_week || []),
    JSON.stringify(b.links || []),
    JSON.stringify(b.attachments || []),
    Math.max(0, Math.round(Number(b.leetcode_solved || 0))),
    Math.max(0, Math.round(Number(b.leetcode_submissions || 0))),
    now
  );
  const taskId = Number(result.lastInsertRowid);
  if (Array.isArray(b.subtasks)) {
    const insSub = db.prepare(`INSERT INTO subtasks (task_id, title, completed, sort_order) VALUES (?, ?, ?, ?)`);
    b.subtasks.forEach((s: any, idx: number) => {
      if (s && s.title) insSub.run(taskId, String(s.title), s.completed ? 1 : 0, idx);
    });
  }
  res.json({ id: taskId });
});

app.put('/api/tasks/:id', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId!;
  const taskId = Number(req.params.id);
  const existing = db.prepare(`SELECT * FROM tasks WHERE id = ? AND user_id = ?`).get(taskId, userId) as TaskRow | undefined;
  if (!existing) return res.status(404).json({ error: 'Task not found' });
  const b = req.body || {};
  const resolvedCategoryId =
    b.custom_category_name || b.category_id !== undefined
      ? resolveOrCreateCategory(userId, b.category_id, b.custom_category_name)
      : existing.category_id;

  db.prepare(`
    UPDATE tasks SET
      title = ?, description = ?, notes = ?, priority = ?, category_id = ?,
      tags = ?, start_date = ?, due_date = ?, scheduled_date = ?, scheduled_time = ?,
      duration_minutes = ?, recurrence = ?, streak_mode = ?, streak_target_days = ?,
      streak_days_of_week = ?, links = ?, attachments = ?,
      leetcode_solved = ?, leetcode_submissions = ?
    WHERE id = ? AND user_id = ?
  `).run(
    b.title !== undefined ? String(b.title).trim() : existing.title,
    b.description !== undefined ? String(b.description) : existing.description,
    b.notes !== undefined ? String(b.notes) : existing.notes,
    b.priority !== undefined ? String(b.priority) : existing.priority,
    resolvedCategoryId,
    b.tags !== undefined ? JSON.stringify(b.tags) : existing.tags,
    b.start_date !== undefined ? String(b.start_date) : existing.start_date,
    b.due_date !== undefined ? String(b.due_date) : existing.due_date,
    b.scheduled_date !== undefined ? String(b.scheduled_date) : existing.scheduled_date,
    b.scheduled_time !== undefined ? String(b.scheduled_time) : existing.scheduled_time,
    b.duration_minutes !== undefined ? Number(b.duration_minutes) : existing.duration_minutes,
    b.recurrence !== undefined ? String(b.recurrence) : existing.recurrence,
    b.streak_mode !== undefined ? String(b.streak_mode) : existing.streak_mode,
    b.streak_target_days !== undefined ? (b.streak_target_days ? Number(b.streak_target_days) : null) : existing.streak_target_days,
    b.streak_days_of_week !== undefined ? JSON.stringify(b.streak_days_of_week) : existing.streak_days_of_week,
    b.links !== undefined ? JSON.stringify(b.links) : existing.links,
    b.attachments !== undefined ? JSON.stringify(b.attachments) : existing.attachments,
    b.leetcode_solved !== undefined ? Math.max(0, Math.round(Number(b.leetcode_solved))) : (existing.leetcode_solved || 0),
    b.leetcode_submissions !== undefined ? Math.max(0, Math.round(Number(b.leetcode_submissions))) : (existing.leetcode_submissions || 0),
    taskId,
    userId
  );

  if (Array.isArray(b.subtasks)) {
    db.prepare(`DELETE FROM subtasks WHERE task_id = ?`).run(taskId);
    const insSub = db.prepare(`INSERT INTO subtasks (task_id, title, completed, sort_order) VALUES (?, ?, ?, ?)`);
    b.subtasks.forEach((s: any, idx: number) => {
      if (s && s.title) insSub.run(taskId, String(s.title), s.completed ? 1 : 0, idx);
    });
  }

  res.json({ ok: true });
});

app.post('/api/tasks/:id/toggle', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId!;
  const taskId = Number(req.params.id);
  const date = String(req.body?.date || getISTDateString());
  const task = db.prepare(`SELECT * FROM tasks WHERE id = ? AND user_id = ?`).get(taskId, userId) as TaskRow | undefined;
  if (!task) return res.status(404).json({ error: 'Task not found' });

  const existingComp = db.prepare(`SELECT * FROM task_completions WHERE task_id = ? AND date = ?`).get(taskId, date) as { id: number; completed: number } | undefined;

  if (task.recurrence === 'none') {
    const nextCompleted = !(task.status === 'completed' || (existingComp && existingComp.completed === 1));
    db.prepare(`UPDATE tasks SET status = ?, completed_at = ?, completed_date = ? WHERE id = ?`).run(
      nextCompleted ? 'completed' : 'todo',
      nextCompleted ? getISTDateTimeString() : '',
      nextCompleted ? date : '',
      taskId
    );
    if (nextCompleted) {
      db.prepare(`INSERT INTO task_completions (task_id, user_id, date, completed) VALUES (?, ?, ?, 1) ON CONFLICT(task_id, date) DO UPDATE SET completed = 1`).run(taskId, userId, date);
    } else {
      db.prepare(`DELETE FROM task_completions WHERE task_id = ?`).run(taskId);
    }
    return res.json({ completed: nextCompleted });
  } else {
    const nextCompleted = !(existingComp && existingComp.completed === 1);
    if (nextCompleted) {
      db.prepare(`INSERT INTO task_completions (task_id, user_id, date, completed) VALUES (?, ?, ?, 1) ON CONFLICT(task_id, date) DO UPDATE SET completed = 1`).run(taskId, userId, date);
    } else {
      db.prepare(`DELETE FROM task_completions WHERE task_id = ? AND date = ?`).run(taskId, date);
    }
    return res.json({ completed: nextCompleted });
  }
});

app.post('/api/subtasks/:id/toggle', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId!;
  const subId = Number(req.params.id);
  const sub = db.prepare(`
    SELECT s.* FROM subtasks s JOIN tasks t ON t.id = s.task_id WHERE s.id = ? AND t.user_id = ?
  `).get(subId, userId) as { id: number; completed: number } | undefined;
  if (!sub) return res.status(404).json({ error: 'Subtask not found' });
  const next = sub.completed === 1 ? 0 : 1;
  db.prepare(`UPDATE subtasks SET completed = ? WHERE id = ?`).run(next, subId);
  res.json({ completed: next === 1 });
});

app.delete('/api/tasks/:id', requireAuth, (req: AuthedRequest, res) => {
  db.prepare(`DELETE FROM tasks WHERE id = ? AND user_id = ?`).run(Number(req.params.id), req.userId!);
  res.json({ ok: true });
});

// Focus Logs
app.post('/api/focus', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId!;
  const b = req.body || {};
  const minutes = Math.max(0, Math.round(Number(b.minutes || 0)));
  const wasted_minutes = Math.max(0, Math.round(Number(b.wasted_minutes || 0)));
  if (minutes === 0 && wasted_minutes === 0) {
    return res.status(400).json({ error: 'Enter at least some focus or wasted minutes.' });
  }
  const now = getISTDateTimeString();
  const date = String(b.date || getISTDateString());
  let resolvedCatId: number | null = b.category_id && b.category_id !== 'manual_work' ? Number(b.category_id) : null;
  let notesText = String(b.notes || '');

  if (b.category_id === 'manual_work') {
    const label = String(b.manual_work_label || '').trim();
    const targetName = b.save_as_category && label ? label : 'Manual Work';
    resolvedCatId = resolveOrCreateCategory(userId, null, targetName);
    if (!b.save_as_category && label) {
      notesText = notesText ? `[${label}] ${notesText}` : label;
    }
  }

  const result = db.prepare(`
    INSERT INTO focus_logs (user_id, date, category_id, task_id, minutes, wasted_minutes, notes, source, honesty_confirmed, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    userId,
    date,
    resolvedCatId,
    b.task_id ? Number(b.task_id) : null,
    minutes,
    wasted_minutes,
    notesText,
    String(b.source || 'manual'),
    b.honesty_confirmed === false ? 0 : 1,
    now,
    now
  );
  res.json({ id: Number(result.lastInsertRowid) });
});

app.put('/api/focus/:id', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId!;
  const id = Number(req.params.id);
  const existing = db.prepare(`SELECT * FROM focus_logs WHERE id = ? AND user_id = ?`).get(id, userId) as any;
  if (!existing) return res.status(404).json({ error: 'Focus log not found' });
  const b = req.body || {};
  db.prepare(`
    UPDATE focus_logs SET date = ?, category_id = ?, minutes = ?, wasted_minutes = ?, notes = ?, updated_at = ?
    WHERE id = ? AND user_id = ?
  `).run(
    b.date !== undefined ? String(b.date) : existing.date,
    b.category_id !== undefined ? (b.category_id ? Number(b.category_id) : null) : existing.category_id,
    b.minutes !== undefined ? Math.max(0, Math.round(Number(b.minutes))) : existing.minutes,
    b.wasted_minutes !== undefined ? Math.max(0, Math.round(Number(b.wasted_minutes))) : existing.wasted_minutes,
    b.notes !== undefined ? String(b.notes) : existing.notes,
    getISTDateTimeString(),
    id,
    userId
  );
  res.json({ ok: true });
});

app.delete('/api/focus/:id', requireAuth, (req: AuthedRequest, res) => {
  db.prepare(`DELETE FROM focus_logs WHERE id = ? AND user_id = ?`).run(Number(req.params.id), req.userId!);
  res.json({ ok: true });
});

// LeetCode Daily Solved & Submissions
app.post('/api/leetcode', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId!;
  const b = req.body || {};
  const date = String(b.date || getISTDateString());
  const existing = db
    .prepare(`SELECT questions_solved, submissions, notes FROM leetcode_logs WHERE user_id = ? AND date = ?`)
    .get(userId, date) as { questions_solved: number; submissions: number; notes: string } | undefined;

  const hasDelta = b.delta_questions !== undefined || b.delta_submissions !== undefined;
  const baseSolved = existing ? Number(existing.questions_solved || 0) : 0;
  const baseSubs = existing ? Number(existing.submissions || 0) : 0;
  const toInt = (val: unknown, fallback: number) => {
    const n = Number(val);
    return Number.isFinite(n) ? Math.round(n) : fallback;
  };

  const questions_solved = hasDelta
    ? Math.max(0, baseSolved + toInt(b.delta_questions, 0))
    : Math.max(0, toInt(b.questions_solved, baseSolved));
  const submissions = hasDelta
    ? Math.max(0, baseSubs + toInt(b.delta_submissions, 0))
    : Math.max(0, toInt(b.submissions, baseSubs));
  const notes = b.notes !== undefined ? String(b.notes || '') : (existing?.notes || '');

  db.prepare(`
    INSERT INTO leetcode_logs (user_id, date, questions_solved, submissions, notes, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id, date) DO UPDATE SET
      questions_solved = excluded.questions_solved,
      submissions = excluded.submissions,
      notes = excluded.notes,
      updated_at = excluded.updated_at
  `).run(userId, date, questions_solved, submissions, notes, getISTDateTimeString());

  res.json({
    ok: true,
    questions_solved,
    submissions,
    streakCounted: questions_solved >= 1 || submissions >= 1,
  });
});

// Reels Check-in
app.post('/api/reels', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId!;
  const b = req.body || {};
  const date = String(b.date || getISTDateString());
  const settings = db.prepare(`SELECT reels_limit_minutes FROM settings WHERE user_id = ?`).get(userId) as { reels_limit_minutes: number };
  const limit = settings?.reels_limit_minutes ?? 10;

  let status: 'kept' | 'broken' | 'skipped' = 'skipped';
  let minutes_watched: number | null = null;

  if (b.status === 'skipped') {
    status = 'skipped';
    minutes_watched = null;
  } else {
    minutes_watched = Math.max(0, Math.round(Number(b.minutes_watched ?? 0)));
    status = minutes_watched < limit ? 'kept' : 'broken';
  }

  const appName = String(b.app || '').trim();
  const reason = String(b.reason || '').trim();

  db.prepare(`
    INSERT INTO reels_logs (user_id, date, minutes_watched, status, app, reason, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id, date) DO UPDATE SET
      minutes_watched = excluded.minutes_watched,
      status = excluded.status,
      app = excluded.app,
      reason = excluded.reason,
      created_at = excluded.created_at
  `).run(userId, date, minutes_watched, status, appName, reason, getISTDateTimeString());

  res.json({ ok: true, status, minutes_watched, app: appName, reason });
});

// Habits CRUD & toggle
app.post('/api/habits', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId!;
  const b = req.body || {};
  if (!b.title || !String(b.title).trim()) return res.status(400).json({ error: 'Habit title is required' });
  const result = db.prepare(`
    INSERT INTO habits (user_id, title, description, category_id, streak_mode, target_days, days_of_week, reminder_time, color, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    userId,
    String(b.title).trim(),
    String(b.description || ''),
    b.category_id ? Number(b.category_id) : null,
    String(b.streak_mode || 'lifelong'),
    b.target_days ? Number(b.target_days) : null,
    JSON.stringify(b.days_of_week || []),
    String(b.reminder_time || ''),
    String(b.color || '#4F7D6E'),
    getISTDateTimeString()
  );
  res.json({ id: Number(result.lastInsertRowid) });
});

app.put('/api/habits/:id', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId!;
  const id = Number(req.params.id);
  const existing = db.prepare(`SELECT * FROM habits WHERE id = ? AND user_id = ?`).get(id, userId) as any;
  if (!existing) return res.status(404).json({ error: 'Habit not found' });
  const b = req.body || {};
  db.prepare(`
    UPDATE habits SET title = ?, description = ?, category_id = ?, streak_mode = ?, target_days = ?, days_of_week = ?, reminder_time = ?, color = ?
    WHERE id = ? AND user_id = ?
  `).run(
    b.title !== undefined ? String(b.title).trim() : existing.title,
    b.description !== undefined ? String(b.description) : existing.description,
    b.category_id !== undefined ? (b.category_id ? Number(b.category_id) : null) : existing.category_id,
    b.streak_mode !== undefined ? String(b.streak_mode) : existing.streak_mode,
    b.target_days !== undefined ? (b.target_days ? Number(b.target_days) : null) : existing.target_days,
    b.days_of_week !== undefined ? JSON.stringify(b.days_of_week) : existing.days_of_week,
    b.reminder_time !== undefined ? String(b.reminder_time) : existing.reminder_time,
    b.color !== undefined ? String(b.color) : existing.color,
    id,
    userId
  );
  res.json({ ok: true });
});

app.delete('/api/habits/:id', requireAuth, (req: AuthedRequest, res) => {
  db.prepare(`DELETE FROM habits WHERE id = ? AND user_id = ?`).run(Number(req.params.id), req.userId!);
  res.json({ ok: true });
});

app.post('/api/habits/:id/toggle', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId!;
  const habitId = Number(req.params.id);
  const date = String(req.body?.date || getISTDateString());
  const requestedStatus = req.body?.status;

  const existing = db.prepare(`SELECT * FROM habit_logs WHERE habit_id = ? AND date = ?`).get(habitId, date) as { status: string } | undefined;
  let nextStatus = requestedStatus;
  if (!nextStatus) {
    nextStatus = existing?.status === 'done' ? 'pending' : 'done';
  }
  if (nextStatus === 'pending') {
    db.prepare(`DELETE FROM habit_logs WHERE habit_id = ? AND date = ?`).run(habitId, date);
  } else {
    db.prepare(`
      INSERT INTO habit_logs (habit_id, user_id, date, status) VALUES (?, ?, ?, ?)
      ON CONFLICT(habit_id, date) DO UPDATE SET status = excluded.status
    `).run(habitId, userId, date, nextStatus);
  }
  res.json({ ok: true, status: nextStatus });
});

// Categories / Dynamic Priorities
app.post('/api/categories', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId!;
  const b = req.body || {};
  if (!b.name || !String(b.name).trim()) return res.status(400).json({ error: 'Name required' });
  const maxOrder = db.prepare(`SELECT COALESCE(MAX(priority_order), 0) as m FROM categories WHERE user_id = ?`).get(userId) as { m: number };
  const result = db.prepare(`
    INSERT INTO categories (user_id, name, color, priority_order, target_hours_daily, is_core, has_separate_streak)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    userId,
    String(b.name).trim(),
    String(b.color || '#4F7D6E'),
    maxOrder.m + 1,
    Number(b.target_hours_daily || 1),
    b.is_core ? 1 : 0,
    b.has_separate_streak === false ? 0 : 1
  );
  res.json({ id: Number(result.lastInsertRowid) });
});

app.put('/api/categories/reorder', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId!;
  const orderedIds: number[] = req.body?.orderedIds || [];
  const upd = db.prepare(`UPDATE categories SET priority_order = ? WHERE id = ? AND user_id = ?`);
  orderedIds.forEach((id, idx) => upd.run(idx + 1, id, userId));
  res.json({ ok: true });
});

app.put('/api/categories/:id', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId!;
  const id = Number(req.params.id);
  const existing = db.prepare(`SELECT * FROM categories WHERE id = ? AND user_id = ?`).get(id, userId) as any;
  if (!existing) return res.status(404).json({ error: 'Category not found' });
  const b = req.body || {};
  db.prepare(`
    UPDATE categories SET name = ?, color = ?, target_hours_daily = ?, is_core = ?, has_separate_streak = ?
    WHERE id = ? AND user_id = ?
  `).run(
    b.name !== undefined ? String(b.name).trim() : existing.name,
    b.color !== undefined ? String(b.color) : existing.color,
    b.target_hours_daily !== undefined ? Number(b.target_hours_daily) : existing.target_hours_daily,
    b.is_core !== undefined ? (b.is_core ? 1 : 0) : existing.is_core,
    b.has_separate_streak !== undefined ? (b.has_separate_streak ? 1 : 0) : existing.has_separate_streak,
    id,
    userId
  );
  res.json({ ok: true });
});

app.delete('/api/categories/:id', requireAuth, (req: AuthedRequest, res) => {
  db.prepare(`DELETE FROM categories WHERE id = ? AND user_id = ?`).run(Number(req.params.id), req.userId!);
  res.json({ ok: true });
});

// Settings
app.put('/api/settings', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId!;
  const existing = db.prepare(`SELECT * FROM settings WHERE user_id = ?`).get(userId) as unknown as SettingsRow;
  const b = req.body || {};
  db.prepare(`
    UPDATE settings SET
      ideal_focus_hours = ?,
      streak_rule_mode = ?,
      streak_task_pct = ?,
      streak_focus_hours = ?,
      consider_core_goals = ?,
      reels_limit_minutes = ?,
      theme = ?,
      accent_color = ?,
      palette_id = ?,
      custom_palette = ?,
      honesty_quote = ?,
      ics_feed_url = ?
    WHERE user_id = ?
  `).run(
    b.ideal_focus_hours !== undefined ? Math.max(0.5, Number(b.ideal_focus_hours)) : existing.ideal_focus_hours,
    b.streak_rule_mode === 'AND' || b.streak_rule_mode === 'OR' ? b.streak_rule_mode : existing.streak_rule_mode,
    b.streak_task_pct !== undefined ? Math.min(100, Math.max(10, Number(b.streak_task_pct))) : existing.streak_task_pct,
    b.streak_focus_hours !== undefined ? Math.max(0.5, Number(b.streak_focus_hours)) : existing.streak_focus_hours,
    b.consider_core_goals !== undefined ? (b.consider_core_goals ? 1 : 0) : existing.consider_core_goals,
    b.reels_limit_minutes !== undefined ? Math.max(1, Number(b.reels_limit_minutes)) : existing.reels_limit_minutes,
    b.theme === 'dark' || b.theme === 'light' ? b.theme : existing.theme,
    b.accent_color !== undefined ? String(b.accent_color) : existing.accent_color,
    b.palette_id !== undefined ? String(b.palette_id) : (existing.palette_id || 'twilight'),
    b.custom_palette !== undefined ? JSON.stringify(b.custom_palette) : (existing.custom_palette || '{}'),
    b.honesty_quote !== undefined ? String(b.honesty_quote) : existing.honesty_quote,
    b.ics_feed_url !== undefined ? String(b.ics_feed_url) : existing.ics_feed_url,
    userId
  );
  res.json({ ok: true });
});

// Calendar Sync (.ics)
app.get('/api/calendar/export.ics', requireAuth, (req: AuthedRequest, res) => {
  const tasks = db.prepare(`SELECT * FROM tasks WHERE user_id = ?`).all(req.userId!) as unknown as TaskRow[];
  const ics = generateIcsCalendar(tasks);
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="streak-calendar-ist.ics"');
  res.send(ics);
});

app.post('/api/calendar/import-ics', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId!;
  let raw = String(req.body?.icsContent || '');
  const feedUrl = String(req.body?.feedUrl || '').trim();

  if (!raw && feedUrl) {
    try {
      const resp = await fetch(feedUrl);
      if (!resp.ok) return res.status(400).json({ error: `Failed to fetch ICS feed (${resp.status})` });
      raw = await resp.text();
      db.prepare(`UPDATE settings SET ics_feed_url = ? WHERE user_id = ?`).run(feedUrl, userId);
    } catch (err: any) {
      return res.status(400).json({ error: err?.message || 'Failed to fetch ICS URL' });
    }
  }
  if (!raw) return res.status(400).json({ error: 'Provide an .ics file or feed URL' });

  const events = parseIcsEvents(raw);
  const now = getISTDateTimeString();
  const ins = db.prepare(`
    INSERT INTO tasks (user_id, title, description, priority, status, tags, due_date, scheduled_date, scheduled_time, duration_minutes, recurrence, streak_mode, created_at)
    VALUES (?, ?, ?, 'Medium', 'todo', '["Synced"]', ?, ?, ?, 60, 'none', 'none', ?)
  `);
  let imported = 0;
  for (const ev of events) {
    const exists = db.prepare(`SELECT id FROM tasks WHERE user_id = ? AND title = ? AND scheduled_date = ?`).get(userId, ev.title, ev.date);
    if (!exists) {
      ins.run(userId, ev.title, ev.description, ev.date, ev.date, ev.time, now);
      imported++;
    }
  }
  res.json({ ok: true, imported, totalFound: events.length });
});

// Serve built frontend in production if dist exists
const distPath = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Streak API server listening on http://localhost:${PORT} (IST: ${getISTDateTimeString()})`);
});
