export interface Category {
  id: number;
  name: string;
  color: string;
  priority_order: number;
  target_hours_daily: number;
  is_core: number;
  has_separate_streak: number;
}

export interface Subtask {
  id?: number;
  task_id?: number;
  title: string;
  completed: boolean;
  sort_order?: number;
}

export interface TaskLink {
  label: string;
  url: string;
}

export interface TaskAttachment {
  id: string;
  name: string;
  path: string;
  size: number;
  mime: string;
}

export interface Task {
  id: number;
  title: string;
  description: string;
  notes: string;
  priority: 'High' | 'Medium' | 'Low';
  status: 'todo' | 'completed';
  category_id: number | null;
  tags: string[];
  start_date: string;
  due_date: string;
  scheduled_date: string;
  scheduled_time: string;
  duration_minutes: number;
  recurrence: 'none' | 'daily' | 'weekly' | 'monthly';
  streak_mode: 'none' | 'lifelong' | 'specific';
  streak_target_days: number | null;
  streak_days_of_week: number[];
  links: TaskLink[];
  attachments: TaskAttachment[];
  completed_at: string;
  completed_date: string;
  created_at: string;
  leetcode_solved?: number;
  leetcode_submissions?: number;
  subtasks: Subtask[];
  completedToday: boolean;
  occursToday: boolean;
  streak: {
    current: number;
    longest: number;
    totalCompleted: number;
    targetDays: number | null;
  };
}

export interface FocusLog {
  id: number;
  date: string;
  category_id: number | null;
  task_id: number | null;
  minutes: number;
  wasted_minutes: number;
  notes: string;
  source: 'timer' | 'manual';
  honesty_confirmed: number;
  created_at: string;
  updated_at: string;
}

export interface Habit {
  id: number;
  title: string;
  description: string;
  category_id: number | null;
  streak_mode: 'lifelong' | 'specific';
  target_days: number | null;
  days_of_week: number[];
  reminder_time: string;
  color: string;
  created_at: string;
}

export interface HabitLog {
  id: number;
  habit_id: number;
  date: string;
  status: 'done' | 'missed' | 'skipped';
}

export interface ReelsLog {
  id?: number;
  date: string;
  minutes_watched: number | null;
  status: 'kept' | 'broken' | 'skipped';
  app?: string;
  reason?: string;
}

export interface Settings {
  ideal_focus_hours: number;
  streak_rule_mode: 'OR' | 'AND';
  streak_task_pct: number;
  streak_focus_hours: number;
  consider_core_goals: boolean;
  reels_limit_minutes: number;
  theme: 'light' | 'dark';
  accent_color: string;
  palette_id?: string;
  custom_palette?: {
    baseHex?: string;
    primary?: string;
    secondary?: string;
    bgTint?: string;
    cardTint?: string;
  };
  honesty_quote: string;
  ics_feed_url: string;
}

export interface DailySummary {
  date: string;
  focusMinutes: number;
  focusHours: number;
  wastedMinutes: number;
  wastedHours: number;
  totalTasks: number;
  completedTasks: number;
  taskPct: number;
  coreTotal: number;
  coreCompleted: number;
  streakQualified: boolean;
  deltaFromIdeal: number;
}

export interface DashboardAnalytics {
  todayIST: string;
  today: DailySummary;
  dailyStreak: {
    current: number;
    longest: number;
    ruleMode: 'OR' | 'AND';
    taskPctThreshold: number;
    focusHoursThreshold: number;
    idealFocusHours: number;
  };
  reels: {
    currentStreak: number;
    longestStreak: number;
    limitMinutes: number;
    todayLog: ReelsLog | null;
  };
  leetcodeToday: {
    solved: number;
    submissions: number;
  };
  thisWeek: {
    start: string;
    end: string;
    investedHours: number;
    wastedHours: number;
    days: Array<{
      date: string;
      investedHours: number;
      wastedHours: number;
      deltaFromIdeal: number;
    }>;
  };
  categoryStreaks: Array<{
    categoryId: number;
    name: string;
    color: string;
    priorityOrder: number;
    targetHoursDaily: number;
    isCore: boolean;
    isLeetCode?: boolean;
    todaySolved?: number;
    todaySubmissions?: number;
    currentStreak: number;
    longestStreak: number;
    todayHours: number;
    totalHours90d: number;
  }>;
  risingFallingSeries: Array<{
    date: string;
    focusHours: number;
    wastedHours: number;
    idealHours: number;
    deltaFromIdeal: number;
    dayChange: number;
    trend: 'rising' | 'recovering' | 'falling';
    taskPct: number;
    streakQualified: boolean;
  }>;
  yearlySeries: Array<{
    date: string;
    label: string;
    focusHours: number;
    totalHours: number;
    wastedHours: number;
    idealHours: number;
    deltaFromIdeal: number;
    dayChange: number;
    trend: 'rising' | 'recovering' | 'falling';
    taskPct: number;
    streakQualified: boolean;
  }>;
  dailyMap: Record<string, DailySummary>;
  habitStats: Array<{
    habitId: number;
    title: string;
    color: string;
    streakMode: string;
    targetDays: number | null;
    currentStreak: number;
    longestStreak: number;
    completionPct: number;
    doneCount: number;
    missedCount: number;
    todayStatus: 'done' | 'missed' | 'skipped' | 'pending';
  }>;
  totals: {
    pendingTasks: number;
    completedTasks: number;
    consistencyPct30d: number;
    totalFocusHours30d: number;
    totalWastedHours30d: number;
  };
  dayNotes: Record<string, { date: string; wasted_minutes: number; notes: string; mood: string }>;
}

export interface DashboardBundle {
  analytics: DashboardAnalytics;
  settings: Settings;
  categories: Category[];
  tasks: Task[];
  focusLogs: FocusLog[];
  habits: Habit[];
  habitLogs: HabitLog[];
  taskCompletions: Array<{ task_id: number; date: string }>;
  reelsLogs: ReelsLog[];
}
