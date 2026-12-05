import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { getISTDateTimeString } from './ist.ts';

const DATA_DIR = process.env.STREAK_DATA_DIR ? path.resolve(process.env.STREAK_DATA_DIR) : path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

export const DB_PATH = path.join(DATA_DIR, 'streak.db');
export const UPLOAD_PATH = UPLOADS_DIR;

export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    salt TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS settings (
    user_id INTEGER PRIMARY KEY,
    ideal_focus_hours REAL NOT NULL DEFAULT 8,
    streak_rule_mode TEXT NOT NULL DEFAULT 'OR',
    streak_task_pct INTEGER NOT NULL DEFAULT 60,
    streak_focus_hours REAL NOT NULL DEFAULT 6,
    consider_core_goals INTEGER NOT NULL DEFAULT 1,
    reels_limit_minutes INTEGER NOT NULL DEFAULT 10,
    theme TEXT NOT NULL DEFAULT 'light',
    accent_color TEXT NOT NULL DEFAULT '#5B5799',
    palette_id TEXT NOT NULL DEFAULT 'twilight',
    custom_palette TEXT NOT NULL DEFAULT '{}',
    honesty_quote TEXT NOT NULL DEFAULT 'Are you being 100% honest with yourself? You are not lying to yourself that you did these many hours of real focus — your biggest goals depend on truth.',
    ics_feed_url TEXT NOT NULL DEFAULT '',
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    color TEXT NOT NULL DEFAULT '#4F7D6E',
    priority_order INTEGER NOT NULL DEFAULT 1,
    target_hours_daily REAL NOT NULL DEFAULT 2,
    is_core INTEGER NOT NULL DEFAULT 0,
    has_separate_streak INTEGER NOT NULL DEFAULT 1,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    priority TEXT NOT NULL DEFAULT 'Medium',
    status TEXT NOT NULL DEFAULT 'todo',
    category_id INTEGER,
    tags TEXT NOT NULL DEFAULT '[]',
    start_date TEXT NOT NULL DEFAULT '',
    due_date TEXT NOT NULL DEFAULT '',
    scheduled_date TEXT NOT NULL DEFAULT '',
    scheduled_time TEXT NOT NULL DEFAULT '',
    duration_minutes INTEGER NOT NULL DEFAULT 60,
    recurrence TEXT NOT NULL DEFAULT 'none',
    streak_mode TEXT NOT NULL DEFAULT 'none',
    streak_target_days INTEGER,
    streak_days_of_week TEXT NOT NULL DEFAULT '[]',
    links TEXT NOT NULL DEFAULT '[]',
    attachments TEXT NOT NULL DEFAULT '[]',
    completed_at TEXT NOT NULL DEFAULT '',
    completed_date TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS subtasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    completed INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS task_completions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    date TEXT NOT NULL,
    completed INTEGER NOT NULL DEFAULT 1,
    UNIQUE(task_id, date),
    FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS focus_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    date TEXT NOT NULL,
    category_id INTEGER,
    task_id INTEGER,
    minutes INTEGER NOT NULL,
    wasted_minutes INTEGER NOT NULL DEFAULT 0,
    notes TEXT NOT NULL DEFAULT '',
    source TEXT NOT NULL DEFAULT 'manual',
    honesty_confirmed INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
    FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS day_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    date TEXT NOT NULL,
    wasted_minutes INTEGER NOT NULL DEFAULT 0,
    notes TEXT NOT NULL DEFAULT '',
    mood TEXT NOT NULL DEFAULT 'steady',
    updated_at TEXT NOT NULL,
    UNIQUE(user_id, date),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS reels_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    date TEXT NOT NULL,
    minutes_watched INTEGER,
    status TEXT NOT NULL,
    app TEXT NOT NULL DEFAULT '',
    reason TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    UNIQUE(user_id, date),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS habits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    category_id INTEGER,
    streak_mode TEXT NOT NULL DEFAULT 'lifelong',
    target_days INTEGER,
    days_of_week TEXT NOT NULL DEFAULT '[]',
    reminder_time TEXT NOT NULL DEFAULT '',
    color TEXT NOT NULL DEFAULT '#4F7D6E',
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS habit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    habit_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    date TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'done',
    UNIQUE(habit_id, date),
    FOREIGN KEY (habit_id) REFERENCES habits(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS leetcode_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    date TEXT NOT NULL,
    questions_solved INTEGER NOT NULL DEFAULT 0,
    submissions INTEGER NOT NULL DEFAULT 0,
    notes TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL,
    UNIQUE(user_id, date),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

// Safe schema migrations & legacy color updates
try { db.exec(`ALTER TABLE settings ADD COLUMN palette_id TEXT NOT NULL DEFAULT 'twilight';`); } catch {}
try { db.exec(`ALTER TABLE settings ADD COLUMN custom_palette TEXT NOT NULL DEFAULT '{}';`); } catch {}
try { db.exec(`ALTER TABLE tasks ADD COLUMN leetcode_solved INTEGER NOT NULL DEFAULT 0;`); } catch {}
try { db.exec(`ALTER TABLE tasks ADD COLUMN leetcode_submissions INTEGER NOT NULL DEFAULT 0;`); } catch {}
try { db.exec(`ALTER TABLE reels_logs ADD COLUMN app TEXT NOT NULL DEFAULT '';`); } catch {}
try { db.exec(`ALTER TABLE reels_logs ADD COLUMN reason TEXT NOT NULL DEFAULT '';`); } catch {}

db.exec(`
  UPDATE settings SET accent_color = '#5B5799' WHERE accent_color = '#4F7D6E';
  UPDATE categories SET color = '#5D9C59' WHERE color = '#4F7D6E';
  UPDATE categories SET color = '#3E9298' WHERE color = '#3B6E8C';
  UPDATE categories SET color = '#5B5799' WHERE color = '#8C6D46';
  UPDATE categories SET color = '#B86B9A' WHERE color = '#6D597A';
`);

export function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const s = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, s, 64).toString('hex');
  return { hash, salt: s };
}

export function verifyPassword(password: string, hash: string, salt: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(derived, 'hex'), Buffer.from(hash, 'hex'));
}

export function seedDefaultsForUser(userId: number) {
  const now = getISTDateTimeString();
  db.prepare(`INSERT OR IGNORE INTO settings (user_id) VALUES (?)`).run(userId);

  const existingCats = db.prepare(`SELECT COUNT(*) as c FROM categories WHERE user_id = ?`).get(userId) as { c: number };
  if (existingCats.c === 0) {
    const insertCat = db.prepare(`
      INSERT INTO categories (user_id, name, color, priority_order, target_hours_daily, is_core, has_separate_streak)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertCat.run(userId, 'UPSC Studies', '#5D9C59', 1, 4.5, 1, 1);
    insertCat.run(userId, 'LeetCode / DSA', '#3E9298', 2, 2.5, 1, 1);
    insertCat.run(userId, 'College / Placement Prep', '#5B5799', 3, 1.0, 0, 1);
    insertCat.run(userId, 'Revision & Newspaper', '#B86B9A', 4, 0.5, 0, 1);
    insertCat.run(userId, 'Manual Work', '#8B7E74', 5, 1.0, 0, 1);
  }

  const existingHabits = db.prepare(`SELECT COUNT(*) as c FROM habits WHERE user_id = ?`).get(userId) as { c: number };
  if (existingHabits.c === 0) {
    const upsc = db.prepare(`SELECT id FROM categories WHERE user_id = ? AND name LIKE 'UPSC%' LIMIT 1`).get(userId) as { id: number } | undefined;
    const lc = db.prepare(`SELECT id FROM categories WHERE user_id = ? AND name LIKE 'LeetCode%' LIMIT 1`).get(userId) as { id: number } | undefined;
    const insHabit = db.prepare(`
      INSERT INTO habits (user_id, title, description, category_id, streak_mode, target_days, days_of_week, reminder_time, color, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insHabit.run(userId, 'The Hindu / Current Affairs', 'Daily 45-min UPSC editorial & notes', upsc?.id ?? null, 'lifelong', null, '[]', '07:30', '#4F7D6E', now);
    insHabit.run(userId, 'Daily LeetCode Problem', 'Solve at least 1-2 medium/hard DSA problems', lc?.id ?? null, 'lifelong', null, '[]', '20:00', '#3B6E8C', now);
    insHabit.run(userId, 'Answer Writing / Revision', '2 Mains answers or active recall', upsc?.id ?? null, 'specific', 30, '[]', '18:00', '#6D597A', now);
  }
}
