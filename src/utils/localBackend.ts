import {
  computeAnalyticsFromData,
  computeTaskStreak,
  doesTaskOccurOnDate,
  isTaskCompletedOnDate,
  type SettingsRow,
  type TaskRow,
} from './analyticsCore.ts';
import { generateIcsCalendar, parseIcsEvents } from './icsCore.ts';
import { getISTDateString, getISTDateTimeString } from './ist.ts';

const STORAGE_KEY = 'streak_local_db_v1';
const PALETTE_COLORS = ['#5D9C59', '#3E9298', '#5B5799', '#B86B9A', '#D8A657', '#8B7E74'];

interface LocalUser {
  id: number;
  username: string;
  password_hash: string;
  salt: string;
  created_at: string;
}

interface LocalSession {
  token: string;
  user_id: number;
  created_at: string;
}

interface LocalCategory {
  id: number;
  user_id: number;
  name: string;
  color: string;
  priority_order: number;
  target_hours_daily: number;
  is_core: number;
  has_separate_streak: number;
}

interface LocalSubtask {
  id: number;
  task_id: number;
  title: string;
  completed: number;
  sort_order: number;
}

interface LocalTaskCompletion {
  id: number;
  task_id: number;
  user_id: number;
  date: string;
  completed: number;
}

interface LocalFocusLog {
  id: number;
  user_id: number;
  date: string;
  category_id: number | null;
  task_id: number | null;
  minutes: number;
  wasted_minutes: number;
  notes: string;
  source: string;
  honesty_confirmed: number;
  created_at: string;
  updated_at: string;
}

interface LocalDayLog {
  id: number;
  user_id: number;
  date: string;
  wasted_minutes: number;
  notes: string;
  mood: string;
  updated_at: string;
}

interface LocalReelsLog {
  id: number;
  user_id: number;
  date: string;
  minutes_watched: number | null;
  status: 'kept' | 'broken' | 'skipped';
  app: string;
  reason: string;
  created_at: string;
}

interface LocalHabit {
  id: number;
  user_id: number;
  title: string;
  description: string;
  category_id: number | null;
  streak_mode: string;
  target_days: number | null;
  days_of_week: string;
  reminder_time: string;
  color: string;
  created_at: string;
}

interface LocalHabitLog {
  id: number;
  habit_id: number;
  user_id: number;
  date: string;
  status: string;
}

interface LocalLeetCodeLog {
  id: number;
  user_id: number;
  date: string;
  questions_solved: number;
  submissions: number;
  notes: string;
  updated_at: string;
}

interface LocalDb {
  nextIds: Record<string, number>;
  users: LocalUser[];
  sessions: LocalSession[];
  settings: SettingsRow[];
  categories: LocalCategory[];
  tasks: TaskRow[];
  subtasks: LocalSubtask[];
  task_completions: LocalTaskCompletion[];
  focus_logs: LocalFocusLog[];
  day_logs: LocalDayLog[];
  reels_logs: LocalReelsLog[];
  habits: LocalHabit[];
  habit_logs: LocalHabitLog[];
  leetcode_logs: LocalLeetCodeLog[];
}

function createEmptyDb(): LocalDb {
  return {
    nextIds: {
      users: 1,
      categories: 1,
      tasks: 1,
      subtasks: 1,
      task_completions: 1,
      focus_logs: 1,
      day_logs: 1,
      reels_logs: 1,
      habits: 1,
      habit_logs: 1,
      leetcode_logs: 1,
    },
    users: [],
    sessions: [],
    settings: [],
    categories: [],
    tasks: [],
    subtasks: [],
    task_completions: [],
    focus_logs: [],
    day_logs: [],
    reels_logs: [],
    habits: [],
    habit_logs: [],
    leetcode_logs: [],
  };
}

let memoryFallbackDb: LocalDb | null = null;

function loadDb(): LocalDb {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyDb();
    const parsed = JSON.parse(raw) as Partial<LocalDb>;
    return { ...createEmptyDb(), ...parsed };
  } catch {
    return memoryFallbackDb || createEmptyDb();
  }
}

function saveDb(db: LocalDb) {
  memoryFallbackDb = db;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Keep in-memory fallback if storage quota is full
  }
}

function nextId(db: LocalDb, table: string): number {
  const id = db.nextIds[table] || 1;
  db.nextIds[table] = id + 1;
  return id;
}

function randomHex(bytes: number): string {
  const arr = new Uint8Array(bytes);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < bytes; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function hashWithSalt(password: string, salt: string): Promise<string> {
  const text = `${salt}:${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

function defaultSettings(userId: number): SettingsRow {
  return {
    user_id: userId,
    ideal_focus_hours: 8,
    streak_rule_mode: 'OR',
    streak_task_pct: 60,
    streak_focus_hours: 6,
    consider_core_goals: 1,
    reels_limit_minutes: 10,
    theme: 'light',
    accent_color: '#5B5799',
    palette_id: 'twilight',
    custom_palette: '{}',
    honesty_quote:
      'Are you being 100% honest with yourself? You are not lying to yourself that you did these many hours of real focus — your biggest goals depend on truth.',
    ics_feed_url: '',
  };
}

function seedDefaultsForUser(db: LocalDb, userId: number) {
  const now = getISTDateTimeString();
  if (!db.settings.some((s) => s.user_id === userId)) {
    db.settings.push(defaultSettings(userId));
  }
  if (!db.categories.some((c) => c.user_id === userId)) {
    const defaults: Array<[string, string, number, number, number, number]> = [
      ['UPSC Studies', '#5D9C59', 1, 4.5, 1, 1],
      ['LeetCode / DSA', '#3E9298', 2, 2.5, 1, 1],
      ['College / Placement Prep', '#5B5799', 3, 1.0, 0, 1],
      ['Revision & Newspaper', '#B86B9A', 4, 0.5, 0, 1],
      ['Manual Work', '#8B7E74', 5, 1.0, 0, 1],
    ];
    for (const [name, color, priority_order, target_hours_daily, is_core, has_separate_streak] of defaults) {
      db.categories.push({
        id: nextId(db, 'categories'),
        user_id: userId,
        name,
        color,
        priority_order,
        target_hours_daily,
        is_core,
        has_separate_streak,
      });
    }
  }
  if (!db.habits.some((h) => h.user_id === userId)) {
    const upsc = db.categories.find((c) => c.user_id === userId && c.name.startsWith('UPSC'));
    const lc = db.categories.find((c) => c.user_id === userId && c.name.startsWith('LeetCode'));
    const habitDefs: Array<[string, string, number | null, string, number | null, string, string]> = [
      ['The Hindu / Current Affairs', 'Daily 45-min UPSC editorial & notes', upsc?.id ?? null, 'lifelong', null, '07:30', '#4F7D6E'],
      ['Daily LeetCode Problem', 'Solve at least 1-2 medium/hard DSA problems', lc?.id ?? null, 'lifelong', null, '20:00', '#3B6E8C'],
      ['Answer Writing / Revision', '2 Mains answers or active recall', upsc?.id ?? null, 'specific', 30, '18:00', '#6D597A'],
    ];
    for (const [title, description, category_id, streak_mode, target_days, reminder_time, color] of habitDefs) {
      db.habits.push({
        id: nextId(db, 'habits'),
        user_id: userId,
        title,
        description,
        category_id,
        streak_mode,
        target_days,
        days_of_week: '[]',
        reminder_time,
        color,
        created_at: now,
      });
    }
  }
}

function getAuthedUser(db: LocalDb, token: string | null): LocalUser | null {
  if (!token) return null;
  const session = db.sessions.find((s) => s.token === token);
  if (!session) return null;
  return db.users.find((u) => u.id === session.user_id) || null;
}

function requireUser(db: LocalDb, token: string | null): LocalUser {
  const user = getAuthedUser(db, token);
  if (!user) throw new Error(token ? 'Invalid session' : 'Unauthorized');
  return user;
}

function resolveOrCreateCategory(db: LocalDb, userId: number, categoryId: unknown, customName?: unknown): number | null {
  const trimmed = typeof customName === 'string' ? customName.trim() : '';
  if (trimmed) {
    const existing = db.categories.find(
      (c) => c.user_id === userId && c.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (existing) return existing.id;
    const userCats = db.categories.filter((c) => c.user_id === userId);
    const maxOrder = userCats.reduce((m, c) => Math.max(m, c.priority_order), 0);
    const newCat: LocalCategory = {
      id: nextId(db, 'categories'),
      user_id: userId,
      name: trimmed,
      color: PALETTE_COLORS[userCats.length % PALETTE_COLORS.length],
      priority_order: maxOrder + 1,
      target_hours_daily: 1.0,
      is_core: 0,
      has_separate_streak: 1,
    };
    db.categories.push(newCat);
    return newCat.id;
  }
  if (categoryId && categoryId !== 'manual_work' && categoryId !== '__custom__') {
    const n = Number(categoryId);
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  return null;
}

function enrichTasks(db: LocalDb, userId: number, todayIST: string) {
  const tasks = db.tasks
    .filter((t) => t.user_id === userId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  const completions = db.task_completions.filter((c) => c.user_id === userId && c.completed === 1);
  const completionSet = new Set(completions.map((c) => `${c.task_id}:${c.date}`));

  return tasks.map((t) => ({
    ...t,
    tags: JSON.parse(t.tags || '[]'),
    links: JSON.parse(t.links || '[]'),
    attachments: JSON.parse(t.attachments || '[]'),
    streak_days_of_week: JSON.parse(t.streak_days_of_week || '[]'),
    subtasks: db.subtasks
      .filter((s) => s.task_id === t.id)
      .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
      .map((s) => ({ ...s, completed: s.completed === 1 })),
    completedToday: isTaskCompletedOnDate(t, todayIST, completionSet),
    occursToday: doesTaskOccurOnDate(t, todayIST),
    streak: computeTaskStreak(t, completionSet, todayIST),
  }));
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

function toInt(val: unknown, fallback: number): number {
  const n = Number(val);
  return Number.isFinite(n) ? Math.round(n) : fallback;
}

export async function handleLocalApi(
  rawUrl: string,
  options: RequestInit = {},
  token: string | null = null
): Promise<any> {
  const method = (options.method || 'GET').toUpperCase();
  const path = rawUrl.split('?')[0];
  let body: any = {};
  if (typeof options.body === 'string' && options.body) {
    body = JSON.parse(options.body);
  }

  const db = loadDb();

  // Health
  if (method === 'GET' && path === '/api/health') {
    return { ok: true, istDate: getISTDateString(), mode: 'browser-local' };
  }

  // Auth status
  if (method === 'GET' && path === '/api/auth/status') {
    const user = getAuthedUser(db, token);
    return {
      hasUser: db.users.length > 0,
      authenticated: Boolean(user),
      user: user ? { id: user.id, username: user.username } : null,
    };
  }

  // Auth setup
  if (method === 'POST' && path === '/api/auth/setup') {
    const cleanUser = String(body.username || '').trim();
    const password = String(body.password || '');
    if (cleanUser.length < 2 || password.length < 4) {
      throw new Error('Username (min 2 chars) and password (min 4 chars) are required.');
    }
    if (db.users.some((u) => u.username.toLowerCase() === cleanUser.toLowerCase())) {
      throw new Error('Username already exists. Please sign in instead.');
    }
    const salt = randomHex(16);
    const password_hash = await hashWithSalt(password, salt);
    const now = getISTDateTimeString();
    const user: LocalUser = {
      id: nextId(db, 'users'),
      username: cleanUser,
      password_hash,
      salt,
      created_at: now,
    };
    db.users.push(user);
    seedDefaultsForUser(db, user.id);
    const newToken = randomHex(32);
    db.sessions.push({ token: newToken, user_id: user.id, created_at: now });
    saveDb(db);
    return { token: newToken, user: { id: user.id, username: user.username } };
  }

  // Auth login
  if (method === 'POST' && path === '/api/auth/login') {
    const username = String(body.username || '').trim();
    const password = String(body.password || '');
    const user = db.users.find((u) => u.username === username);
    if (!user) throw new Error('Invalid username or password.');
    const hashed = await hashWithSalt(password, user.salt);
    if (hashed !== user.password_hash) throw new Error('Invalid username or password.');
    const newToken = randomHex(32);
    db.sessions.push({ token: newToken, user_id: user.id, created_at: getISTDateTimeString() });
    saveDb(db);
    return { token: newToken, user: { id: user.id, username: user.username } };
  }

  // Auth logout
  if (method === 'POST' && path === '/api/auth/logout') {
    if (token) {
      db.sessions = db.sessions.filter((s) => s.token !== token);
      saveDb(db);
    }
    return { ok: true };
  }

  // Forgot password (direct reset by username)
  if (method === 'POST' && path === '/api/auth/forgot-password') {
    const cleanUser = String(body.username || '').trim();
    const nextPw = String(body.newPassword || '');
    if (!cleanUser) throw new Error('Please enter your username.');
    if (nextPw.length < 4) throw new Error('New password must be at least 4 characters.');
    const target = db.users.find((u) => u.username.toLowerCase() === cleanUser.toLowerCase());
    if (!target) throw new Error('No account found with that username.');
    target.salt = randomHex(16);
    target.password_hash = await hashWithSalt(nextPw, target.salt);
    const newToken = randomHex(32);
    db.sessions.push({ token: newToken, user_id: target.id, created_at: getISTDateTimeString() });
    saveDb(db);
    return { ok: true, token: newToken, user: { id: target.id, username: target.username } };
  }

  const user = requireUser(db, token);
  const userId = user.id;

  // Change credentials
  if (method === 'POST' && path === '/api/auth/change-credentials') {
    if (!body.forgotDirect && (body.newPassword || body.currentPassword)) {
      const curHash = await hashWithSalt(String(body.currentPassword || ''), user.salt);
      if (curHash !== user.password_hash) throw new Error('Current password is incorrect.');
    }
    const nextUsername = String(body.newUsername || user.username).trim();
    if (nextUsername.length < 2) throw new Error('Name must be at least 2 characters.');
    if (db.users.some((u) => u.id !== user.id && u.username.toLowerCase() === nextUsername.toLowerCase())) {
      throw new Error('That name is already taken.');
    }
    if (body.newPassword && String(body.newPassword).length < 4) {
      throw new Error('New password must be at least 4 characters.');
    }
    user.username = nextUsername;
    if (body.newPassword) {
      user.salt = randomHex(16);
      user.password_hash = await hashWithSalt(String(body.newPassword), user.salt);
    }
    saveDb(db);
    return { ok: true, username: nextUsername };
  }

  // Dashboard
  if (method === 'GET' && path === '/api/dashboard') {
    const todayIST = getISTDateString();
    const settings = db.settings.find((s) => s.user_id === userId) || defaultSettings(userId);
    const categories = db.categories
      .filter((c) => c.user_id === userId)
      .sort((a, b) => a.priority_order - b.priority_order || a.id - b.id);
    const userTasks = db.tasks.filter((t) => t.user_id === userId);
    const completions = db.task_completions.filter((c) => c.user_id === userId && c.completed === 1);
    const focusLogs = db.focus_logs
      .filter((f) => f.user_id === userId)
      .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
      .slice(0, 200);
    const dayLogs = db.day_logs.filter((d) => d.user_id === userId);
    const reelsLogsAsc = db.reels_logs
      .filter((r) => r.user_id === userId)
      .sort((a, b) => a.date.localeCompare(b.date));
    const userHabits = db.habits.filter((h) => h.user_id === userId).sort((a, b) => a.id - b.id);
    const habitLogs = db.habit_logs
      .filter((hl) => hl.user_id === userId)
      .sort((a, b) => b.date.localeCompare(a.date));
    const leetcodeLogs = db.leetcode_logs.filter((l) => l.user_id === userId);

    const analytics = computeAnalyticsFromData(
      {
        settings,
        categories,
        tasks: userTasks,
        completions: completions.map((c) => ({ task_id: c.task_id, date: c.date })),
        focusLogs,
        dayLogs,
        reelsLogs: reelsLogsAsc,
        habits: userHabits,
        habitLogs,
        leetcodeLogs,
      },
      todayIST
    );

    return {
      analytics,
      settings: {
        ...settings,
        palette_id: settings.palette_id || 'twilight',
        custom_palette: settings.custom_palette ? JSON.parse(settings.custom_palette) : {},
        consider_core_goals: settings.consider_core_goals === 1,
      },
      categories,
      tasks: enrichTasks(db, userId, todayIST),
      focusLogs,
      habits: userHabits.map((h) => ({ ...h, days_of_week: JSON.parse(h.days_of_week || '[]') })),
      habitLogs,
      taskCompletions: completions.map((c) => ({ task_id: c.task_id, date: c.date })),
      reelsLogs: [...reelsLogsAsc].reverse(),
    };
  }

  // Day detail
  const dayMatch = path.match(/^\/api\/day\/(\d{4}-\d{2}-\d{2})$/);
  if (dayMatch) {
    const date = dayMatch[1];
    if (method === 'GET') {
      const userTasks = db.tasks.filter((t) => t.user_id === userId);
      const completions = db.task_completions.filter((c) => c.user_id === userId && c.completed === 1);
      const completionSet = new Set(completions.map((c) => `${c.task_id}:${c.date}`));
      const dayTasks = userTasks
        .filter((t) => doesTaskOccurOnDate(t, date) || isTaskCompletedOnDate(t, date, completionSet))
        .map((t) => ({
          ...t,
          tags: JSON.parse(t.tags || '[]'),
          completedOnDate: isTaskCompletedOnDate(t, date, completionSet),
        }));
      const focusLogs = db.focus_logs
        .filter((f) => f.user_id === userId && f.date === date)
        .sort((a, b) => b.id - a.id);
      const dayLog = db.day_logs.find((d) => d.user_id === userId && d.date === date) || {
        date,
        wasted_minutes: 0,
        notes: '',
        mood: 'steady',
      };
      const reelsLog = db.reels_logs.find((r) => r.user_id === userId && r.date === date) || null;
      const habitLogs = db.habit_logs.filter((hl) => hl.user_id === userId && hl.date === date);
      const leetcodeLog = db.leetcode_logs.find((l) => l.user_id === userId && l.date === date) || {
        date,
        questions_solved: 0,
        submissions: 0,
        notes: '',
      };
      return { date, tasks: dayTasks, focusLogs, dayLog, reelsLog, habitLogs, leetcodeLog };
    }
    if (method === 'PUT') {
      const existing = db.day_logs.find((d) => d.user_id === userId && d.date === date);
      const wasted_minutes = Math.max(0, Number(body.wasted_minutes) || 0);
      const notes = String(body.notes ?? '');
      const mood = String(body.mood || 'steady');
      const updated_at = getISTDateTimeString();
      if (existing) {
        existing.wasted_minutes = wasted_minutes;
        existing.notes = notes;
        existing.mood = mood;
        existing.updated_at = updated_at;
      } else {
        db.day_logs.push({ id: nextId(db, 'day_logs'), user_id: userId, date, wasted_minutes, notes, mood, updated_at });
      }
      saveDb(db);
      return { ok: true };
    }
  }

  // Upload
  if (method === 'POST' && path === '/api/upload') {
    const fd = options.body instanceof FormData ? options.body : null;
    const file = fd?.get('file');
    if (!(file instanceof File)) throw new Error('No file uploaded');
    if (file.size > 2 * 1024 * 1024) {
      throw new Error('In browser-only Vercel mode, attachments are limited to 2 MB.');
    }
    const dataUrl = await readFileAsDataUrl(file);
    return {
      id: randomHex(6),
      name: file.name,
      path: dataUrl,
      size: file.size,
      mime: file.type,
    };
  }

  // Tasks create
  if (method === 'POST' && path === '/api/tasks') {
    if (!body.title || !String(body.title).trim()) throw new Error('Task title is required.');
    const now = getISTDateTimeString();
    const resolvedCategoryId = resolveOrCreateCategory(db, userId, body.category_id, body.custom_category_name);
    const task: TaskRow = {
      id: nextId(db, 'tasks'),
      user_id: userId,
      title: String(body.title).trim(),
      description: String(body.description || ''),
      notes: String(body.notes || ''),
      priority: String(body.priority || 'Medium'),
      status: 'todo',
      category_id: resolvedCategoryId,
      tags: JSON.stringify(body.tags || []),
      start_date: String(body.start_date || ''),
      due_date: String(body.due_date || getISTDateString()),
      scheduled_date: String(body.scheduled_date || body.due_date || getISTDateString()),
      scheduled_time: String(body.scheduled_time || ''),
      duration_minutes: Number(body.duration_minutes || 60),
      recurrence: String(body.recurrence || 'none'),
      streak_mode: String(body.streak_mode || 'none'),
      streak_target_days: body.streak_target_days ? Number(body.streak_target_days) : null,
      streak_days_of_week: JSON.stringify(body.streak_days_of_week || []),
      links: JSON.stringify(body.links || []),
      attachments: JSON.stringify(body.attachments || []),
      leetcode_solved: Math.max(0, toInt(body.leetcode_solved, 0)),
      leetcode_submissions: Math.max(0, toInt(body.leetcode_submissions, 0)),
      completed_at: '',
      completed_date: '',
      created_at: now,
    };
    db.tasks.push(task);
    if (Array.isArray(body.subtasks)) {
      body.subtasks.forEach((s: any, idx: number) => {
        if (s && s.title) {
          db.subtasks.push({
            id: nextId(db, 'subtasks'),
            task_id: task.id,
            title: String(s.title),
            completed: s.completed ? 1 : 0,
            sort_order: idx,
          });
        }
      });
    }
    saveDb(db);
    return { id: task.id };
  }

  // Task toggle
  const toggleTaskMatch = path.match(/^\/api\/tasks\/(\d+)\/toggle$/);
  if (method === 'POST' && toggleTaskMatch) {
    const taskId = Number(toggleTaskMatch[1]);
    const date = String(body.date || getISTDateString());
    const task = db.tasks.find((t) => t.id === taskId && t.user_id === userId);
    if (!task) throw new Error('Task not found');
    const existingComp = db.task_completions.find((c) => c.task_id === taskId && c.date === date);

    if (task.recurrence === 'none') {
      const nextCompleted = !(task.status === 'completed' || (existingComp && existingComp.completed === 1));
      task.status = nextCompleted ? 'completed' : 'todo';
      task.completed_at = nextCompleted ? getISTDateTimeString() : '';
      task.completed_date = nextCompleted ? date : '';
      if (nextCompleted) {
        if (existingComp) existingComp.completed = 1;
        else {
          db.task_completions.push({
            id: nextId(db, 'task_completions'),
            task_id: taskId,
            user_id: userId,
            date,
            completed: 1,
          });
        }
      } else {
        db.task_completions = db.task_completions.filter((c) => c.task_id !== taskId);
      }
      saveDb(db);
      return { completed: nextCompleted };
    } else {
      const nextCompleted = !(existingComp && existingComp.completed === 1);
      if (nextCompleted) {
        if (existingComp) existingComp.completed = 1;
        else {
          db.task_completions.push({
            id: nextId(db, 'task_completions'),
            task_id: taskId,
            user_id: userId,
            date,
            completed: 1,
          });
        }
      } else {
        db.task_completions = db.task_completions.filter((c) => !(c.task_id === taskId && c.date === date));
      }
      saveDb(db);
      return { completed: nextCompleted };
    }
  }

  // Task update / delete
  const taskMatch = path.match(/^\/api\/tasks\/(\d+)$/);
  if (taskMatch) {
    const taskId = Number(taskMatch[1]);
    if (method === 'PUT') {
      const existing = db.tasks.find((t) => t.id === taskId && t.user_id === userId);
      if (!existing) throw new Error('Task not found');
      const resolvedCategoryId =
        body.custom_category_name || body.category_id !== undefined
          ? resolveOrCreateCategory(db, userId, body.category_id, body.custom_category_name)
          : existing.category_id;

      existing.title = body.title !== undefined ? String(body.title).trim() : existing.title;
      existing.description = body.description !== undefined ? String(body.description) : existing.description;
      existing.notes = body.notes !== undefined ? String(body.notes) : existing.notes;
      existing.priority = body.priority !== undefined ? String(body.priority) : existing.priority;
      existing.category_id = resolvedCategoryId;
      existing.tags = body.tags !== undefined ? JSON.stringify(body.tags) : existing.tags;
      existing.start_date = body.start_date !== undefined ? String(body.start_date) : existing.start_date;
      existing.due_date = body.due_date !== undefined ? String(body.due_date) : existing.due_date;
      existing.scheduled_date = body.scheduled_date !== undefined ? String(body.scheduled_date) : existing.scheduled_date;
      existing.scheduled_time = body.scheduled_time !== undefined ? String(body.scheduled_time) : existing.scheduled_time;
      existing.duration_minutes = body.duration_minutes !== undefined ? Number(body.duration_minutes) : existing.duration_minutes;
      existing.recurrence = body.recurrence !== undefined ? String(body.recurrence) : existing.recurrence;
      existing.streak_mode = body.streak_mode !== undefined ? String(body.streak_mode) : existing.streak_mode;
      existing.streak_target_days =
        body.streak_target_days !== undefined
          ? body.streak_target_days
            ? Number(body.streak_target_days)
            : null
          : existing.streak_target_days;
      existing.streak_days_of_week =
        body.streak_days_of_week !== undefined ? JSON.stringify(body.streak_days_of_week) : existing.streak_days_of_week;
      existing.links = body.links !== undefined ? JSON.stringify(body.links) : existing.links;
      existing.attachments = body.attachments !== undefined ? JSON.stringify(body.attachments) : existing.attachments;
      existing.leetcode_solved =
        body.leetcode_solved !== undefined ? Math.max(0, toInt(body.leetcode_solved, 0)) : (existing.leetcode_solved || 0);
      existing.leetcode_submissions =
        body.leetcode_submissions !== undefined
          ? Math.max(0, toInt(body.leetcode_submissions, 0))
          : (existing.leetcode_submissions || 0);

      if (Array.isArray(body.subtasks)) {
        db.subtasks = db.subtasks.filter((s) => s.task_id !== taskId);
        body.subtasks.forEach((s: any, idx: number) => {
          if (s && s.title) {
            db.subtasks.push({
              id: nextId(db, 'subtasks'),
              task_id: taskId,
              title: String(s.title),
              completed: s.completed ? 1 : 0,
              sort_order: idx,
            });
          }
        });
      }
      saveDb(db);
      return { ok: true };
    }
    if (method === 'DELETE') {
      db.tasks = db.tasks.filter((t) => !(t.id === taskId && t.user_id === userId));
      db.subtasks = db.subtasks.filter((s) => s.task_id !== taskId);
      db.task_completions = db.task_completions.filter((c) => c.task_id !== taskId);
      saveDb(db);
      return { ok: true };
    }
  }

  // Subtask toggle
  const subToggleMatch = path.match(/^\/api\/subtasks\/(\d+)\/toggle$/);
  if (method === 'POST' && subToggleMatch) {
    const subId = Number(subToggleMatch[1]);
    const sub = db.subtasks.find((s) => s.id === subId);
    if (!sub || !db.tasks.some((t) => t.id === sub.task_id && t.user_id === userId)) {
      throw new Error('Subtask not found');
    }
    sub.completed = sub.completed === 1 ? 0 : 1;
    saveDb(db);
    return { completed: sub.completed === 1 };
  }

  // Focus logs
  if (method === 'POST' && path === '/api/focus') {
    const minutes = Math.max(0, Math.round(Number(body.minutes || 0)));
    const wasted_minutes = Math.max(0, Math.round(Number(body.wasted_minutes || 0)));
    if (minutes === 0 && wasted_minutes === 0) {
      throw new Error('Enter at least some focus or wasted minutes.');
    }
    const now = getISTDateTimeString();
    const date = String(body.date || getISTDateString());
    let resolvedCatId: number | null =
      body.category_id && body.category_id !== 'manual_work' ? Number(body.category_id) : null;
    let notesText = String(body.notes || '');

    if (body.category_id === 'manual_work') {
      const label = String(body.manual_work_label || '').trim();
      const targetName = body.save_as_category && label ? label : 'Manual Work';
      resolvedCatId = resolveOrCreateCategory(db, userId, null, targetName);
      if (!body.save_as_category && label) {
        notesText = notesText ? `[${label}] ${notesText}` : label;
      }
    }

    const log: LocalFocusLog = {
      id: nextId(db, 'focus_logs'),
      user_id: userId,
      date,
      category_id: resolvedCatId,
      task_id: body.task_id ? Number(body.task_id) : null,
      minutes,
      wasted_minutes,
      notes: notesText,
      source: String(body.source || 'manual'),
      honesty_confirmed: body.honesty_confirmed === false ? 0 : 1,
      created_at: now,
      updated_at: now,
    };
    db.focus_logs.push(log);
    saveDb(db);
    return { id: log.id };
  }

  const focusMatch = path.match(/^\/api\/focus\/(\d+)$/);
  if (focusMatch) {
    const id = Number(focusMatch[1]);
    if (method === 'PUT') {
      const existing = db.focus_logs.find((f) => f.id === id && f.user_id === userId);
      if (!existing) throw new Error('Focus log not found');
      existing.date = body.date !== undefined ? String(body.date) : existing.date;
      existing.category_id =
        body.category_id !== undefined ? (body.category_id ? Number(body.category_id) : null) : existing.category_id;
      existing.minutes = body.minutes !== undefined ? Math.max(0, Number(body.minutes)) : existing.minutes;
      existing.wasted_minutes =
        body.wasted_minutes !== undefined ? Math.max(0, Number(body.wasted_minutes)) : existing.wasted_minutes;
      existing.notes = body.notes !== undefined ? String(body.notes) : existing.notes;
      existing.updated_at = getISTDateTimeString();
      saveDb(db);
      return { ok: true };
    }
    if (method === 'DELETE') {
      db.focus_logs = db.focus_logs.filter((f) => !(f.id === id && f.user_id === userId));
      saveDb(db);
      return { ok: true };
    }
  }

  // LeetCode log
  if (method === 'POST' && path === '/api/leetcode') {
    const date = String(body.date || getISTDateString());
    const existing = db.leetcode_logs.find((l) => l.user_id === userId && l.date === date);
    const hasDelta = body.delta_questions !== undefined || body.delta_submissions !== undefined;
    const baseSolved = existing ? Number(existing.questions_solved || 0) : 0;
    const baseSubs = existing ? Number(existing.submissions || 0) : 0;

    const questions_solved = hasDelta
      ? Math.max(0, baseSolved + toInt(body.delta_questions, 0))
      : Math.max(0, toInt(body.questions_solved, baseSolved));
    const submissions = hasDelta
      ? Math.max(0, baseSubs + toInt(body.delta_submissions, 0))
      : Math.max(0, toInt(body.submissions, baseSubs));
    const notes = body.notes !== undefined ? String(body.notes || '') : (existing?.notes || '');
    const updated_at = getISTDateTimeString();

    if (existing) {
      existing.questions_solved = questions_solved;
      existing.submissions = submissions;
      existing.notes = notes;
      existing.updated_at = updated_at;
    } else {
      db.leetcode_logs.push({
        id: nextId(db, 'leetcode_logs'),
        user_id: userId,
        date,
        questions_solved,
        submissions,
        notes,
        updated_at,
      });
    }
    saveDb(db);
    return {
      ok: true,
      questions_solved,
      submissions,
      streakCounted: questions_solved >= 1 || submissions >= 1,
    };
  }

  // Reels check-in
  if (method === 'POST' && path === '/api/reels') {
    const date = String(body.date || getISTDateString());
    const settings = db.settings.find((s) => s.user_id === userId) || defaultSettings(userId);
    const limit = settings.reels_limit_minutes ?? 10;

    let status: 'kept' | 'broken' | 'skipped' = 'skipped';
    let minutes_watched: number | null = null;
    if (body.status === 'skipped') {
      status = 'skipped';
      minutes_watched = null;
    } else {
      minutes_watched = Math.max(0, Math.round(Number(body.minutes_watched ?? 0)));
      status = minutes_watched < limit ? 'kept' : 'broken';
    }
    const appName = String(body.app || '').trim();
    const reason = String(body.reason || '').trim();
    const created_at = getISTDateTimeString();

    const existing = db.reels_logs.find((r) => r.user_id === userId && r.date === date);
    if (existing) {
      existing.minutes_watched = minutes_watched;
      existing.status = status;
      existing.app = appName;
      existing.reason = reason;
      existing.created_at = created_at;
    } else {
      db.reels_logs.push({
        id: nextId(db, 'reels_logs'),
        user_id: userId,
        date,
        minutes_watched,
        status,
        app: appName,
        reason,
        created_at,
      });
    }
    saveDb(db);
    return { ok: true, status, minutes_watched, app: appName, reason };
  }

  // Habits
  if (method === 'POST' && path === '/api/habits') {
    if (!body.title || !String(body.title).trim()) throw new Error('Habit title is required');
    const habit: LocalHabit = {
      id: nextId(db, 'habits'),
      user_id: userId,
      title: String(body.title).trim(),
      description: String(body.description || ''),
      category_id: body.category_id ? Number(body.category_id) : null,
      streak_mode: String(body.streak_mode || 'lifelong'),
      target_days: body.target_days ? Number(body.target_days) : null,
      days_of_week: JSON.stringify(body.days_of_week || []),
      reminder_time: String(body.reminder_time || ''),
      color: String(body.color || '#4F7D6E'),
      created_at: getISTDateTimeString(),
    };
    db.habits.push(habit);
    saveDb(db);
    return { id: habit.id };
  }

  const habitToggleMatch = path.match(/^\/api\/habits\/(\d+)\/toggle$/);
  if (method === 'POST' && habitToggleMatch) {
    const habitId = Number(habitToggleMatch[1]);
    const date = String(body.date || getISTDateString());
    const existing = db.habit_logs.find((hl) => hl.habit_id === habitId && hl.date === date);
    let nextStatus = body.status;
    if (!nextStatus) nextStatus = existing?.status === 'done' ? 'pending' : 'done';
    if (nextStatus === 'pending') {
      db.habit_logs = db.habit_logs.filter((hl) => !(hl.habit_id === habitId && hl.date === date));
    } else if (existing) {
      existing.status = nextStatus;
    } else {
      db.habit_logs.push({ id: nextId(db, 'habit_logs'), habit_id: habitId, user_id: userId, date, status: nextStatus });
    }
    saveDb(db);
    return { ok: true, status: nextStatus };
  }

  const habitMatch = path.match(/^\/api\/habits\/(\d+)$/);
  if (habitMatch) {
    const id = Number(habitMatch[1]);
    if (method === 'PUT') {
      const existing = db.habits.find((h) => h.id === id && h.user_id === userId);
      if (!existing) throw new Error('Habit not found');
      existing.title = body.title !== undefined ? String(body.title).trim() : existing.title;
      existing.description = body.description !== undefined ? String(body.description) : existing.description;
      existing.category_id =
        body.category_id !== undefined ? (body.category_id ? Number(body.category_id) : null) : existing.category_id;
      existing.streak_mode = body.streak_mode !== undefined ? String(body.streak_mode) : existing.streak_mode;
      existing.target_days =
        body.target_days !== undefined ? (body.target_days ? Number(body.target_days) : null) : existing.target_days;
      existing.days_of_week =
        body.days_of_week !== undefined ? JSON.stringify(body.days_of_week) : existing.days_of_week;
      existing.reminder_time = body.reminder_time !== undefined ? String(body.reminder_time) : existing.reminder_time;
      existing.color = body.color !== undefined ? String(body.color) : existing.color;
      saveDb(db);
      return { ok: true };
    }
    if (method === 'DELETE') {
      db.habits = db.habits.filter((h) => !(h.id === id && h.user_id === userId));
      db.habit_logs = db.habit_logs.filter((hl) => hl.habit_id !== id);
      saveDb(db);
      return { ok: true };
    }
  }

  // Categories
  if (method === 'POST' && path === '/api/categories') {
    if (!body.name || !String(body.name).trim()) throw new Error('Name required');
    const maxOrder = db.categories
      .filter((c) => c.user_id === userId)
      .reduce((m, c) => Math.max(m, c.priority_order), 0);
    const cat: LocalCategory = {
      id: nextId(db, 'categories'),
      user_id: userId,
      name: String(body.name).trim(),
      color: String(body.color || '#4F7D6E'),
      priority_order: maxOrder + 1,
      target_hours_daily: Number(body.target_hours_daily || 1),
      is_core: body.is_core ? 1 : 0,
      has_separate_streak: body.has_separate_streak === false ? 0 : 1,
    };
    db.categories.push(cat);
    saveDb(db);
    return { id: cat.id };
  }

  if (method === 'PUT' && path === '/api/categories/reorder') {
    const orderedIds: number[] = body.orderedIds || [];
    orderedIds.forEach((id, idx) => {
      const cat = db.categories.find((c) => c.id === id && c.user_id === userId);
      if (cat) cat.priority_order = idx + 1;
    });
    saveDb(db);
    return { ok: true };
  }

  const catMatch = path.match(/^\/api\/categories\/(\d+)$/);
  if (catMatch) {
    const id = Number(catMatch[1]);
    if (method === 'PUT') {
      const existing = db.categories.find((c) => c.id === id && c.user_id === userId);
      if (!existing) throw new Error('Category not found');
      existing.name = body.name !== undefined ? String(body.name).trim() : existing.name;
      existing.color = body.color !== undefined ? String(body.color) : existing.color;
      existing.target_hours_daily =
        body.target_hours_daily !== undefined ? Number(body.target_hours_daily) : existing.target_hours_daily;
      existing.is_core = body.is_core !== undefined ? (body.is_core ? 1 : 0) : existing.is_core;
      existing.has_separate_streak =
        body.has_separate_streak !== undefined ? (body.has_separate_streak ? 1 : 0) : existing.has_separate_streak;
      saveDb(db);
      return { ok: true };
    }
    if (method === 'DELETE') {
      db.categories = db.categories.filter((c) => !(c.id === id && c.user_id === userId));
      saveDb(db);
      return { ok: true };
    }
  }

  // Settings
  if (method === 'PUT' && path === '/api/settings') {
    let existing = db.settings.find((s) => s.user_id === userId);
    if (!existing) {
      existing = defaultSettings(userId);
      db.settings.push(existing);
    }
    if (body.ideal_focus_hours !== undefined) existing.ideal_focus_hours = Math.max(0.5, Number(body.ideal_focus_hours));
    if (body.streak_rule_mode === 'AND' || body.streak_rule_mode === 'OR') {
      existing.streak_rule_mode = body.streak_rule_mode;
    }
    if (body.streak_task_pct !== undefined) existing.streak_task_pct = Math.min(100, Math.max(10, Number(body.streak_task_pct)));
    if (body.streak_focus_hours !== undefined) existing.streak_focus_hours = Math.max(0.5, Number(body.streak_focus_hours));
    if (body.consider_core_goals !== undefined) existing.consider_core_goals = body.consider_core_goals ? 1 : 0;
    if (body.reels_limit_minutes !== undefined) existing.reels_limit_minutes = Math.max(1, Number(body.reels_limit_minutes));
    if (body.theme === 'dark' || body.theme === 'light') existing.theme = body.theme;
    if (body.accent_color !== undefined) existing.accent_color = String(body.accent_color);
    if (body.palette_id !== undefined) existing.palette_id = String(body.palette_id);
    if (body.custom_palette !== undefined) existing.custom_palette = JSON.stringify(body.custom_palette);
    if (body.honesty_quote !== undefined) existing.honesty_quote = String(body.honesty_quote);
    if (body.ics_feed_url !== undefined) existing.ics_feed_url = String(body.ics_feed_url);
    saveDb(db);
    return { ok: true };
  }

  // Calendar ICS export / import
  if (method === 'GET' && path === '/api/calendar/export.ics') {
    const userTasks = db.tasks.filter((t) => t.user_id === userId);
    return generateIcsCalendar(userTasks);
  }

  if (method === 'POST' && path === '/api/calendar/import-ics') {
    let raw = String(body.icsContent || '');
    const feedUrl = String(body.feedUrl || '').trim();
    if (!raw && feedUrl) {
      const resp = await fetch(feedUrl);
      if (!resp.ok) throw new Error(`Failed to fetch ICS feed (${resp.status})`);
      raw = await resp.text();
      const s = db.settings.find((st) => st.user_id === userId);
      if (s) s.ics_feed_url = feedUrl;
    }
    if (!raw) throw new Error('Provide an .ics file or feed URL');
    const events = parseIcsEvents(raw);
    const now = getISTDateTimeString();
    let imported = 0;
    for (const ev of events) {
      const exists = db.tasks.some(
        (t) => t.user_id === userId && t.title === ev.title && t.scheduled_date === ev.date
      );
      if (!exists) {
        db.tasks.push({
          id: nextId(db, 'tasks'),
          user_id: userId,
          title: ev.title,
          description: ev.description,
          notes: '',
          priority: 'Medium',
          status: 'todo',
          category_id: null,
          tags: '["Synced"]',
          start_date: '',
          due_date: ev.date,
          scheduled_date: ev.date,
          scheduled_time: ev.time,
          duration_minutes: 60,
          recurrence: 'none',
          streak_mode: 'none',
          streak_target_days: null,
          streak_days_of_week: '[]',
          links: '[]',
          attachments: '[]',
          completed_at: '',
          completed_date: '',
          created_at: now,
          leetcode_solved: 0,
          leetcode_submissions: 0,
        });
        imported++;
      }
    }
    saveDb(db);
    return { ok: true, imported, totalFound: events.length };
  }

  throw new Error(`Unsupported local endpoint: ${method} ${path}`);
}
