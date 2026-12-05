import {
  addDaysIST,
  getDateRangeIST,
  getDayOfMonthIST,
  getDayOfWeekIST,
  getISTDateString,
  getWeekRangeIST,
} from './ist.ts';

export interface TaskRow {
  id: number;
  user_id: number;
  title: string;
  description: string;
  notes: string;
  priority: string;
  status: string;
  category_id: number | null;
  tags: string;
  start_date: string;
  due_date: string;
  scheduled_date: string;
  scheduled_time: string;
  duration_minutes: number;
  recurrence: string;
  streak_mode: string;
  streak_target_days: number | null;
  streak_days_of_week: string;
  links: string;
  attachments: string;
  completed_at: string;
  completed_date: string;
  created_at: string;
  leetcode_solved?: number;
  leetcode_submissions?: number;
}

export interface SettingsRow {
  user_id: number;
  ideal_focus_hours: number;
  streak_rule_mode: 'OR' | 'AND';
  streak_task_pct: number;
  streak_focus_hours: number;
  consider_core_goals: number;
  reels_limit_minutes: number;
  theme: 'light' | 'dark';
  accent_color: string;
  palette_id?: string;
  custom_palette?: string;
  honesty_quote: string;
  ics_feed_url: string;
}

export interface AnalyticsInput {
  settings: SettingsRow;
  categories: Array<{
    id: number;
    name: string;
    color: string;
    priority_order: number;
    target_hours_daily: number;
    is_core: number;
    has_separate_streak: number;
  }>;
  tasks: TaskRow[];
  completions: Array<{ task_id: number; date: string }>;
  focusLogs: Array<{
    id: number;
    date: string;
    category_id: number | null;
    task_id: number | null;
    minutes: number;
    wasted_minutes: number;
  }>;
  dayLogs: Array<{
    date: string;
    wasted_minutes: number;
    notes: string;
    mood: string;
  }>;
  reelsLogs: Array<{
    date: string;
    minutes_watched: number | null;
    status: 'kept' | 'broken' | 'skipped';
    app?: string;
    reason?: string;
  }>;
  habits: Array<{
    id: number;
    title: string;
    streak_mode: string;
    target_days: number | null;
    days_of_week: string;
    color: string;
    created_at: string;
  }>;
  habitLogs: Array<{
    habit_id: number;
    date: string;
    status: string;
  }>;
  leetcodeLogs: Array<{
    date: string;
    questions_solved: number;
    submissions: number;
  }>;
}

export function doesTaskOccurOnDate(task: TaskRow, dateStr: string): boolean {
  const anchor = task.scheduled_date || task.due_date || task.start_date || task.created_at.slice(0, 10);
  if (task.start_date && dateStr < task.start_date) return false;

  if (task.recurrence === 'none') {
    return (
      task.scheduled_date === dateStr ||
      task.due_date === dateStr ||
      (!task.scheduled_date && !task.due_date && task.completed_date === dateStr)
    );
  }

  if (dateStr < anchor) return false;

  const customDows: number[] = JSON.parse(task.streak_days_of_week || '[]');
  if (customDows.length > 0 && !customDows.includes(getDayOfWeekIST(dateStr))) {
    return false;
  }

  if (task.recurrence === 'daily') return true;
  if (task.recurrence === 'weekly') {
    return getDayOfWeekIST(dateStr) === getDayOfWeekIST(anchor);
  }
  if (task.recurrence === 'monthly') {
    return getDayOfMonthIST(dateStr) === getDayOfMonthIST(anchor);
  }
  return false;
}

export function isTaskCompletedOnDate(task: TaskRow, dateStr: string, completionSet: Set<string>): boolean {
  if (task.recurrence === 'none') {
    if (completionSet.has(`${task.id}:${dateStr}`)) return true;
    return (
      task.status === 'completed' &&
      (task.completed_date === dateStr ||
        (!task.completed_date && (task.scheduled_date === dateStr || task.due_date === dateStr)))
    );
  }
  return completionSet.has(`${task.id}:${dateStr}`);
}

export function computeTaskStreak(task: TaskRow, completionSet: Set<string>, todayIST: string) {
  if (task.streak_mode === 'none') {
    return { current: 0, longest: 0, totalCompleted: 0, targetDays: null as number | null };
  }

  const anchor = task.start_date || task.scheduled_date || task.due_date || task.created_at.slice(0, 10);
  const start = anchor < addDaysIST(todayIST, -365) ? addDaysIST(todayIST, -365) : anchor;
  const dates = getDateRangeIST(start, todayIST);

  let current = 0;
  let longest = 0;
  let running = 0;
  let totalCompleted = 0;

  for (let i = 0; i < dates.length; i++) {
    const d = dates[i];
    if (!doesTaskOccurOnDate(task, d)) continue;
    const done = isTaskCompletedOnDate(task, d, completionSet);
    if (done) {
      running++;
      totalCompleted++;
      if (running > longest) longest = running;
    } else if (d < todayIST) {
      running = 0;
    }
  }

  let cur = 0;
  for (let i = dates.length - 1; i >= 0; i--) {
    const d = dates[i];
    if (!doesTaskOccurOnDate(task, d)) continue;
    const done = isTaskCompletedOnDate(task, d, completionSet);
    if (done) {
      cur++;
    } else if (d === todayIST) {
      continue;
    } else {
      break;
    }
  }
  current = cur;

  return {
    current,
    longest,
    totalCompleted,
    targetDays: task.streak_mode === 'specific' ? (task.streak_target_days || 30) : null,
  };
}

export function computeAnalyticsFromData(input: AnalyticsInput, todayIST = getISTDateString()) {
  const {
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
  } = input;

  const completionSet = new Set(completions.map((c) => `${c.task_id}:${c.date}`));
  const dayLogMap = new Map(dayLogs.map((d) => [d.date, d]));
  const reelsMap = new Map(reelsLogs.map((r) => [r.date, r]));
  const leetcodeByDate = new Map<string, { solved: number; submissions: number }>();

  for (const ll of leetcodeLogs) {
    leetcodeByDate.set(ll.date, {
      solved: Number(ll.questions_solved || 0),
      submissions: Number(ll.submissions || 0),
    });
  }
  for (const t of tasks) {
    const solved = Number(t.leetcode_solved || 0);
    const subs = Number(t.leetcode_submissions || 0);
    if (solved > 0 || subs > 0) {
      const d = t.completed_date || t.scheduled_date || t.due_date || t.created_at.slice(0, 10);
      if (d) {
        const cur = leetcodeByDate.get(d) || { solved: 0, submissions: 0 };
        leetcodeByDate.set(d, { solved: cur.solved + solved, submissions: cur.submissions + subs });
      }
    }
  }

  // Aggregate focus & wasted by date
  const focusByDate = new Map<string, number>();
  const focusByDateCat = new Map<string, Map<number, number>>();
  const wastedByDate = new Map<string, number>();
  const loggedTaskDates = new Set<string>();

  const addFocusMinutes = (date: string, categoryId: number | null, minutes: number) => {
    if (!date || minutes <= 0) return;
    focusByDate.set(date, (focusByDate.get(date) || 0) + minutes);
    if (categoryId) {
      if (!focusByDateCat.has(date)) focusByDateCat.set(date, new Map());
      const m = focusByDateCat.get(date)!;
      m.set(categoryId, (m.get(categoryId) || 0) + minutes);
    }
  };

  for (const f of focusLogs) {
    addFocusMinutes(f.date, f.category_id, f.minutes);
    wastedByDate.set(f.date, (wastedByDate.get(f.date) || 0) + (f.wasted_minutes || 0));
    if (f.task_id) {
      loggedTaskDates.add(`${f.task_id}:${f.date}`);
    }
  }

  // Include duration of completed tasks unless a focus log was already recorded for that task on that date
  const taskMap = new Map(tasks.map((t) => [t.id, t]));
  const countedTaskDates = new Set<string>();
  const creditTaskMinutes = (t: TaskRow, date: string) => {
    const mins = Number(t.duration_minutes || 0);
    const key = `${t.id}:${date}`;
    if (!date || mins <= 0 || loggedTaskDates.has(key) || countedTaskDates.has(key)) return;
    countedTaskDates.add(key);
    addFocusMinutes(date, t.category_id, mins);
  };

  for (const c of completions) {
    const t = taskMap.get(c.task_id);
    if (!t || (t.recurrence === 'none' && t.status !== 'completed')) continue;
    creditTaskMinutes(t, c.date);
  }
  for (const t of tasks) {
    if (t.recurrence === 'none' && t.status === 'completed') {
      const d = t.completed_date || t.scheduled_date || t.due_date;
      if (d) creditTaskMinutes(t, d);
    }
  }

  for (const dl of dayLogs) {
    wastedByDate.set(dl.date, (wastedByDate.get(dl.date) || 0) + (dl.wasted_minutes || 0));
  }
  for (const rl of reelsLogs) {
    if (rl.status === 'broken' && rl.minutes_watched) {
      wastedByDate.set(rl.date, (wastedByDate.get(rl.date) || 0) + rl.minutes_watched);
    }
  }

  // Evaluate daily stats over last 365 days
  const startWindow = addDaysIST(todayIST, -364);
  const windowDates = getDateRangeIST(startWindow, todayIST);

  const dailySummaryMap = new Map<
    string,
    {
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
  >();

  for (const d of windowDates) {
    const dueTasks = tasks.filter((t) => doesTaskOccurOnDate(t, d));
    const doneTasks = dueTasks.filter((t) => isTaskCompletedOnDate(t, d, completionSet));
    const coreCatIds = new Set(categories.filter((c) => c.is_core === 1).map((c) => c.id));
    const coreTasks = dueTasks.filter((t) => t.category_id && coreCatIds.has(t.category_id));
    const coreDone = coreTasks.filter((t) => isTaskCompletedOnDate(t, d, completionSet));

    let taskPct = dueTasks.length > 0 ? Math.round((doneTasks.length / dueTasks.length) * 100) : 0;
    if (settings.consider_core_goals && coreTasks.length > 0 && dueTasks.length > 0) {
      const corePct = Math.round((coreDone.length / coreTasks.length) * 100);
      taskPct = Math.round((taskPct + corePct) / 2);
    }

    const focusMinutes = focusByDate.get(d) || 0;
    const focusHours = Number((focusMinutes / 60).toFixed(2));
    const wastedMinutes = wastedByDate.get(d) || 0;
    const wastedHours = Number((wastedMinutes / 60).toFixed(2));

    const condTask = dueTasks.length > 0 && taskPct >= settings.streak_task_pct;
    const condFocus = focusHours >= settings.streak_focus_hours;
    const streakQualified = settings.streak_rule_mode === 'AND' ? condTask && condFocus : condTask || condFocus;

    dailySummaryMap.set(d, {
      date: d,
      focusMinutes,
      focusHours,
      wastedMinutes,
      wastedHours,
      totalTasks: dueTasks.length,
      completedTasks: doneTasks.length,
      taskPct,
      coreTotal: coreTasks.length,
      coreCompleted: coreDone.length,
      streakQualified,
      deltaFromIdeal: Number((focusHours - settings.ideal_focus_hours).toFixed(2)),
    });
  }

  // Overall Daily Streak (current + longest)
  let dailyCurrentStreak = 0;
  for (let i = windowDates.length - 1; i >= 0; i--) {
    const d = windowDates[i];
    const info = dailySummaryMap.get(d)!;
    if (info.streakQualified) {
      dailyCurrentStreak++;
    } else if (d === todayIST) {
      continue;
    } else {
      break;
    }
  }

  let dailyLongestStreak = 0;
  let run = 0;
  for (const d of windowDates) {
    if (dailySummaryMap.get(d)!.streakQualified) {
      run++;
      if (run > dailyLongestStreak) dailyLongestStreak = run;
    } else {
      run = 0;
    }
  }

  // Category Streaks (UPSC Studies, LeetCode / DSA, etc.)
  const categoryStreaks = categories.map((cat) => {
    let cur = 0;
    let longest = 0;
    let r = 0;
    let totalMinutes = 0;
    const catTasks = tasks.filter((t) => t.category_id === cat.id);
    const isLeetCodeCat = cat.name.toLowerCase().includes('leetcode') || cat.name.toLowerCase().includes('dsa');

    const isCatActiveOnDate = (d: string) => {
      if (isLeetCodeCat) {
        const lc = leetcodeByDate.get(d);
        return Boolean(lc && (lc.solved >= 1 || lc.submissions >= 1));
      }
      const mins = focusByDateCat.get(d)?.get(cat.id) || 0;
      const doneTask = catTasks.some((t) => isTaskCompletedOnDate(t, d, completionSet));
      return mins >= 15 || doneTask;
    };

    for (const d of windowDates) {
      totalMinutes += focusByDateCat.get(d)?.get(cat.id) || 0;
      if (isCatActiveOnDate(d)) {
        r++;
        if (r > longest) longest = r;
      } else {
        r = 0;
      }
    }
    for (let i = windowDates.length - 1; i >= 0; i--) {
      const d = windowDates[i];
      if (isCatActiveOnDate(d)) cur++;
      else if (d === todayIST) continue;
      else break;
    }

    const todayMins = focusByDateCat.get(todayIST)?.get(cat.id) || 0;
    const todayLc = leetcodeByDate.get(todayIST) || { solved: 0, submissions: 0 };
    return {
      categoryId: cat.id,
      name: cat.name,
      color: cat.color,
      priorityOrder: cat.priority_order,
      targetHoursDaily: cat.target_hours_daily,
      isCore: cat.is_core === 1,
      isLeetCode: isLeetCodeCat,
      todaySolved: isLeetCodeCat ? todayLc.solved : undefined,
      todaySubmissions: isLeetCodeCat ? todayLc.submissions : undefined,
      currentStreak: cur,
      longestStreak: longest,
      todayHours: Number((todayMins / 60).toFixed(2)),
      totalHours90d: Number((totalMinutes / 60).toFixed(2)),
    };
  });

  // Reels Streak
  let reelsCurrentStreak = 0;
  let reelsLongestStreak = 0;
  let rRun = 0;
  for (const d of windowDates) {
    const rl = reelsMap.get(d);
    if (!rl) {
      if (d < todayIST) rRun = 0;
      continue;
    }
    if (rl.status === 'kept') {
      rRun++;
      if (rRun > reelsLongestStreak) reelsLongestStreak = rRun;
    } else if (rl.status === 'broken') {
      rRun = 0;
    }
  }
  for (let i = windowDates.length - 1; i >= 0; i--) {
    const d = windowDates[i];
    const rl = reelsMap.get(d);
    if (!rl) {
      if (d === todayIST) continue;
      break;
    }
    if (rl.status === 'kept') {
      reelsCurrentStreak++;
    } else if (rl.status === 'skipped') {
      continue;
    } else {
      break;
    }
  }

  // This Week (IST Mon-Sun) Invested vs Wasted
  const week = getWeekRangeIST(todayIST);
  let weekInvestedMins = 0;
  let weekWastedMins = 0;
  const weekSeries = week.dates.map((d) => {
    const inv = focusByDate.get(d) || 0;
    const wst = wastedByDate.get(d) || 0;
    weekInvestedMins += inv;
    weekWastedMins += wst;
    return {
      date: d,
      investedHours: Number((inv / 60).toFixed(2)),
      wastedHours: Number((wst / 60).toFixed(2)),
      deltaFromIdeal: Number((inv / 60 - settings.ideal_focus_hours).toFixed(2)),
    };
  });

  // 30-day Rising & Falling series
  const last30Dates = getDateRangeIST(addDaysIST(todayIST, -29), todayIST);
  const risingFallingSeries = last30Dates.map((d, idx) => {
    const s = dailySummaryMap.get(d)!;
    const prev = idx > 0 ? dailySummaryMap.get(last30Dates[idx - 1])! : null;
    const dayChange = prev ? Number((s.focusHours - prev.focusHours).toFixed(2)) : 0;
    return {
      date: d,
      focusHours: s.focusHours,
      wastedHours: s.wastedHours,
      idealHours: settings.ideal_focus_hours,
      deltaFromIdeal: s.deltaFromIdeal,
      dayChange,
      trend: s.focusHours >= settings.ideal_focus_hours ? 'rising' : dayChange >= 0 ? 'recovering' : 'falling',
      taskPct: s.taskPct,
      streakQualified: s.streakQualified,
    };
  });

  // 12-Month Yearly Rising & Falling series
  const monthBuckets = new Map<
    string,
    { focusMins: number; wastedMins: number; days: number; qualifiedDays: number; taskPctSum: number }
  >();
  for (const d of windowDates) {
    const ym = d.slice(0, 7);
    const s = dailySummaryMap.get(d)!;
    if (!monthBuckets.has(ym)) {
      monthBuckets.set(ym, { focusMins: 0, wastedMins: 0, days: 0, qualifiedDays: 0, taskPctSum: 0 });
    }
    const b = monthBuckets.get(ym)!;
    b.focusMins += s.focusMinutes;
    b.wastedMins += s.wastedMinutes;
    b.days += 1;
    if (s.streakQualified) b.qualifiedDays += 1;
    b.taskPctSum += s.taskPct;
  }
  const monthKeys = Array.from(monthBuckets.keys()).sort().slice(-12);
  const yearlySeries = monthKeys.map((ym, idx) => {
    const b = monthBuckets.get(ym)!;
    const avgFocus = Number((b.focusMins / 60 / Math.max(1, b.days)).toFixed(2));
    const avgWasted = Number((b.wastedMins / 60 / Math.max(1, b.days)).toFixed(2));
    const prevAvg =
      idx > 0
        ? Number(
            (
              monthBuckets.get(monthKeys[idx - 1])!.focusMins /
              60 /
              Math.max(1, monthBuckets.get(monthKeys[idx - 1])!.days)
            ).toFixed(2)
          )
        : avgFocus;
    const dayChange = Number((avgFocus - prevAvg).toFixed(2));
    return {
      date: `${ym}-01`,
      label: ym,
      focusHours: avgFocus,
      totalHours: Number((b.focusMins / 60).toFixed(2)),
      wastedHours: avgWasted,
      idealHours: settings.ideal_focus_hours,
      deltaFromIdeal: Number((avgFocus - settings.ideal_focus_hours).toFixed(2)),
      dayChange,
      trend: avgFocus >= settings.ideal_focus_hours ? 'rising' : dayChange >= 0 ? 'recovering' : 'falling',
      taskPct: Math.round(b.taskPctSum / Math.max(1, b.days)),
      streakQualified: b.qualifiedDays > 0,
    };
  });

  // Habit stats
  const habitLogMap = new Map<string, string>();
  for (const hl of habitLogs) {
    habitLogMap.set(`${hl.habit_id}:${hl.date}`, hl.status);
  }
  const habitStats = habits.map((h) => {
    const dows: number[] = JSON.parse(h.days_of_week || '[]');
    const occursOn = (d: string) =>
      d >= h.created_at.slice(0, 10) && (dows.length === 0 || dows.includes(getDayOfWeekIST(d)));
    let cur = 0;
    let longest = 0;
    let hr = 0;
    let scheduled = 0;
    let doneCount = 0;
    let missedCount = 0;

    for (const d of windowDates) {
      if (!occursOn(d)) continue;
      scheduled++;
      const st = habitLogMap.get(`${h.id}:${d}`);
      if (st === 'done') {
        doneCount++;
        hr++;
        if (hr > longest) longest = hr;
      } else if (d < todayIST) {
        missedCount++;
        hr = 0;
      }
    }
    for (let i = windowDates.length - 1; i >= 0; i--) {
      const d = windowDates[i];
      if (!occursOn(d)) continue;
      const st = habitLogMap.get(`${h.id}:${d}`);
      if (st === 'done') cur++;
      else if (d === todayIST) continue;
      else break;
    }

    return {
      habitId: h.id,
      title: h.title,
      color: h.color,
      streakMode: h.streak_mode,
      targetDays: h.target_days,
      currentStreak: cur,
      longestStreak: longest,
      completionPct: scheduled > 0 ? Math.round((doneCount / scheduled) * 100) : 0,
      doneCount,
      missedCount,
      todayStatus: habitLogMap.get(`${h.id}:${todayIST}`) || 'pending',
    };
  });

  const todaySummary = dailySummaryMap.get(todayIST)!;
  const activeTaskCount = tasks.filter((t) => t.status === 'todo').length;
  const completedTaskTotal = tasks.filter((t) => t.status === 'completed').length + completions.length;

  const qualifiedLast30 = risingFallingSeries.filter((r) => r.streakQualified).length;
  const consistencyPct = Math.round((qualifiedLast30 / 30) * 100);

  return {
    todayIST,
    today: todaySummary,
    dailyStreak: {
      current: dailyCurrentStreak,
      longest: dailyLongestStreak,
      ruleMode: settings.streak_rule_mode,
      taskPctThreshold: settings.streak_task_pct,
      focusHoursThreshold: settings.streak_focus_hours,
      idealFocusHours: settings.ideal_focus_hours,
    },
    reels: {
      currentStreak: reelsCurrentStreak,
      longestStreak: reelsLongestStreak,
      limitMinutes: settings.reels_limit_minutes,
      todayLog: reelsMap.get(todayIST) || null,
    },
    leetcodeToday: leetcodeByDate.get(todayIST) || { solved: 0, submissions: 0 },
    thisWeek: {
      start: week.start,
      end: week.end,
      investedHours: Number((weekInvestedMins / 60).toFixed(2)),
      wastedHours: Number((weekWastedMins / 60).toFixed(2)),
      days: weekSeries,
    },
    categoryStreaks,
    risingFallingSeries,
    yearlySeries,
    dailyMap: Object.fromEntries(dailySummaryMap.entries()),
    habitStats,
    totals: {
      pendingTasks: activeTaskCount,
      completedTasks: completedTaskTotal,
      consistencyPct30d: consistencyPct,
      totalFocusHours30d: Number(risingFallingSeries.reduce((a, b) => a + b.focusHours, 0).toFixed(2)),
      totalWastedHours30d: Number(risingFallingSeries.reduce((a, b) => a + b.wastedHours, 0).toFixed(2)),
    },
    dayNotes: Object.fromEntries(Array.from(dayLogMap.entries()).map(([k, v]) => [k, v])),
  };
}
