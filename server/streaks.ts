import { db } from './db.ts';
import { getISTDateString } from './ist.ts';
import {
  computeAnalyticsFromData,
  type SettingsRow,
  type TaskRow,
} from '../src/utils/analyticsCore.ts';

export {
  doesTaskOccurOnDate,
  isTaskCompletedOnDate,
  computeTaskStreak,
  type TaskRow,
  type SettingsRow,
} from '../src/utils/analyticsCore.ts';

export function computeDashboardAnalytics(userId: number, todayIST = getISTDateString()) {
  const settings = db.prepare(`SELECT * FROM settings WHERE user_id = ?`).get(userId) as unknown as SettingsRow;
  const categories = db
    .prepare(`SELECT * FROM categories WHERE user_id = ? ORDER BY priority_order ASC, id ASC`)
    .all(userId) as unknown as Array<{
    id: number;
    name: string;
    color: string;
    priority_order: number;
    target_hours_daily: number;
    is_core: number;
    has_separate_streak: number;
  }>;
  const tasks = db.prepare(`SELECT * FROM tasks WHERE user_id = ?`).all(userId) as unknown as TaskRow[];
  const completions = db
    .prepare(`SELECT task_id, date FROM task_completions WHERE user_id = ? AND completed = 1`)
    .all(userId) as Array<{ task_id: number; date: string }>;
  const focusLogs = db.prepare(`SELECT * FROM focus_logs WHERE user_id = ?`).all(userId) as Array<{
    id: number;
    date: string;
    category_id: number | null;
    task_id: number | null;
    minutes: number;
    wasted_minutes: number;
  }>;
  const dayLogs = db.prepare(`SELECT * FROM day_logs WHERE user_id = ?`).all(userId) as Array<{
    date: string;
    wasted_minutes: number;
    notes: string;
    mood: string;
  }>;
  const reelsLogs = db
    .prepare(`SELECT * FROM reels_logs WHERE user_id = ? ORDER BY date ASC`)
    .all(userId) as Array<{
    date: string;
    minutes_watched: number | null;
    status: 'kept' | 'broken' | 'skipped';
    app?: string;
    reason?: string;
  }>;
  const habits = db.prepare(`SELECT * FROM habits WHERE user_id = ?`).all(userId) as Array<{
    id: number;
    title: string;
    streak_mode: string;
    target_days: number | null;
    days_of_week: string;
    color: string;
    created_at: string;
  }>;
  const habitLogs = db
    .prepare(`SELECT habit_id, date, status FROM habit_logs WHERE user_id = ?`)
    .all(userId) as Array<{
    habit_id: number;
    date: string;
    status: string;
  }>;
  const leetcodeLogs = db
    .prepare(`SELECT date, questions_solved, submissions FROM leetcode_logs WHERE user_id = ?`)
    .all(userId) as Array<{
    date: string;
    questions_solved: number;
    submissions: number;
  }>;

  return computeAnalyticsFromData(
    {
      settings,
      categories,
      tasks,
      completions,
      focusLogs,
      dayLogs,
      reelsLogs,
      habits,
      habitLogs,
      leetcodeLogs,
    },
    todayIST
  );
}
