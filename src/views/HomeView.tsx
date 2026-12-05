import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clapperboard,
  Clock,
  Edit3,
  Flame,
  Minus,
  Plus,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import type { DashboardBundle, Task } from '../types';
import { MONTH_NAMES, MONTH_SHORT, formatISTPrettyDate, getMonthDaysGrid } from '../utils/ist';
import { RisingFallingChart } from '../components/RisingFallingChart';
import { apiFetch } from '../utils/api';

interface HomeViewProps {
  bundle: DashboardBundle;
  onRefresh: () => void;
  onSelectDate: (date: string) => void;
  onEditTask: (task: Task) => void;
  onNewTask: (date?: string) => void;
  onOpenReelsModal: () => void;
  onOpenSettings: () => void;
}

interface LeetCodeQuickControlsProps {
  solved: number;
  submissions: number;
  todayIST: string;
  onRefresh: () => void;
}

const LeetCodeQuickControls: React.FC<LeetCodeQuickControlsProps> = ({
  solved,
  submissions,
  todayIST,
  onRefresh,
}) => {
  const [qInput, setQInput] = useState(String(solved));
  const [subInput, setSubInput] = useState(String(submissions));

  useEffect(() => {
    setQInput(String(solved));
  }, [solved]);

  useEffect(() => {
    setSubInput(String(submissions));
  }, [submissions]);

  const applyDelta = async (field: 'questions' | 'submissions', delta: number) => {
    if (delta === 0) return;
    await apiFetch('/api/leetcode', {
      method: 'POST',
      body: JSON.stringify({
        date: todayIST,
        delta_questions: field === 'questions' ? delta : 0,
        delta_submissions: field === 'submissions' ? delta : 0,
      }),
    });
    onRefresh();
  };

  const steppers = [
    {
      field: 'questions' as const,
      label: 'Q',
      current: solved,
      input: qInput,
      setInput: setQInput,
      isTeal: true,
    },
    {
      field: 'submissions' as const,
      label: 'Sub',
      current: submissions,
      input: subInput,
      setInput: setSubInput,
      isTeal: false,
    },
  ];

  const handleStep = (item: (typeof steppers)[number], delta: number) => {
    const base = Number.parseInt(item.input, 10);
    const cur = Number.isFinite(base) ? base : item.current;
    const next = Math.max(0, cur + delta);
    const actualDelta = next - cur;
    if (actualDelta === 0) return;
    item.setInput(String(next));
    void applyDelta(item.field, actualDelta);
  };

  const handleCommit = (item: (typeof steppers)[number]) => {
    const trimmed = item.input.trim();
    if (!trimmed) {
      item.setInput(String(item.current));
      return;
    }
    const parsed = Math.max(0, Math.round(Number(trimmed)));
    if (!Number.isFinite(parsed)) {
      item.setInput(String(item.current));
      return;
    }
    item.setInput(String(parsed));
    if (parsed !== item.current) {
      void applyDelta(item.field, parsed - item.current);
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-1.5 pl-4 text-[10px]">
      <span style={{ color: 'var(--text-muted)' }}>Streak if Q ≥ 1 or Sub ≥ 1</span>
      <div className="flex items-center gap-1.5">
        {steppers.map((item) => {
          const numericVal = Number.parseInt(item.input, 10);
          const canDecrement = Number.isFinite(numericVal) ? numericVal > 0 : item.current > 0;
          return (
            <div
              key={item.field}
              className="inline-flex items-center rounded-md border overflow-hidden"
              style={{
                borderColor: item.isTeal ? 'var(--teal)' : 'var(--border-soft)',
                backgroundColor: item.isTeal ? 'var(--teal-soft)' : 'var(--bg-card)',
              }}
            >
              <button
                type="button"
                aria-label={`Decrease ${item.label}`}
                disabled={!canDecrement}
                onClick={() => handleStep(item, -1)}
                className="w-5 h-5 flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
                style={{
                  backgroundColor: item.isTeal ? 'var(--teal)' : 'var(--bg-subtle)',
                  color: item.isTeal ? '#ffffff' : 'var(--text-main)',
                }}
              >
                <Minus className="w-2.5 h-2.5" />
              </button>
              <input
                type="text"
                inputMode="numeric"
                aria-label={`${item.label} count`}
                value={item.input}
                onChange={(e) => item.setInput(e.target.value.replace(/[^0-9]/g, ''))}
                onBlur={() => handleCommit(item)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.currentTarget.blur();
                  }
                }}
                className="w-6 text-center text-[11px] font-bold bg-transparent outline-none tabular-nums"
                style={{ color: item.isTeal ? 'var(--teal)' : 'var(--text-main)' }}
              />
              <span
                className="pr-1 text-[10px] font-semibold select-none"
                style={{ color: item.isTeal ? 'var(--teal)' : 'var(--text-muted)' }}
              >
                {item.label}
              </span>
              <button
                type="button"
                aria-label={`Increase ${item.label}`}
                onClick={() => handleStep(item, 1)}
                className="w-5 h-5 flex items-center justify-center cursor-pointer transition-opacity"
                style={{
                  backgroundColor: item.isTeal ? 'var(--teal)' : 'var(--bg-subtle)',
                  color: item.isTeal ? '#ffffff' : 'var(--text-main)',
                }}
              >
                <Plus className="w-2.5 h-2.5" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const HomeView: React.FC<HomeViewProps> = ({
  bundle,
  onRefresh,
  onSelectDate,
  onEditTask,
  onNewTask,
  onOpenReelsModal,
  onOpenSettings,
}) => {
  const { analytics, categories, tasks, settings } = bundle;
  const todayIST = analytics.todayIST;
  const [calMode, setCalMode] = useState<'month' | 'year'>('month');
  const [calYear, setCalYear] = useState(Number(todayIST.slice(0, 4)));
  const [calMonth, setCalMonth] = useState(Number(todayIST.slice(5, 7)) - 1);
  const [filterCat, setFilterCat] = useState<number | 'all'>('all');

  const catMap = new Map(categories.map((c) => [c.id, c]));
  const todayTasks = tasks.filter((t) => {
    const matchesDay = t.occursToday || t.due_date === todayIST || t.scheduled_date === todayIST;
    if (!matchesDay) return false;
    if (filterCat !== 'all' && t.category_id !== filterCat) return false;
    return true;
  });

  const toggleTask = async (taskId: number) => {
    await apiFetch(`/api/tasks/${taskId}/toggle`, {
      method: 'POST',
      body: JSON.stringify({ date: todayIST }),
    });
    onRefresh();
  };

  const toggleSubtask = async (subId: number) => {
    await apiFetch(`/api/subtasks/${subId}/toggle`, { method: 'POST' });
    onRefresh();
  };

  const deleteTask = async (taskId: number) => {
    await apiFetch(`/api/tasks/${taskId}`, { method: 'DELETE' });
    onRefresh();
  };

  const monthCells = getMonthDaysGrid(calYear, calMonth);
  const weekTotal = analytics.thisWeek.investedHours + analytics.thisWeek.wastedHours;
  const investedPct = weekTotal > 0 ? Math.round((analytics.thisWeek.investedHours / weekTotal) * 100) : 100;

  return (
    <div className="space-y-6 pb-24">
      {/* Row 1: Streak Cards + This Week Invested vs Wasted */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Overall Daily Streak */}
        <div
          className="card card-hover animate-enter stagger-1 p-5 space-y-2"
          style={{ backgroundImage: 'linear-gradient(135deg, var(--accent-soft), transparent 72%)' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Overall Daily Streak
            </span>
            <Flame className="w-5 h-5 flame-pulse" style={{ color: 'var(--accent)' }} />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold" style={{ color: 'var(--accent)' }}>{analytics.dailyStreak.current}</span>
            <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
              days (Best: {analytics.dailyStreak.longest}d)
            </span>
          </div>
          <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Rule: Tasks ≥ {analytics.dailyStreak.taskPctThreshold}%{' '}
            <strong>{analytics.dailyStreak.ruleMode}</strong> Focus ≥ {analytics.dailyStreak.focusHoursThreshold}h
          </div>
        </div>

        {/* Core Separate Streaks (UPSC + LeetCode) */}
        <div
          className="card card-hover animate-enter stagger-2 p-5 space-y-2.5"
          style={{ backgroundImage: 'linear-gradient(135deg, var(--teal-soft), transparent 72%)' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Core Goal Streaks
            </span>
            <Sparkles className="w-4 h-4" style={{ color: 'var(--teal)' }} />
          </div>
          <div className="space-y-2">
            {analytics.categoryStreaks.slice(0, 2).map((cs) => (
              <div key={cs.categoryId} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: cs.color }} />
                    <span className="font-semibold truncate">{cs.name}</span>
                  </div>
                  <span className="font-bold shrink-0" style={{ color: cs.color }}>
                    {cs.currentStreak}d •{' '}
                    {cs.isLeetCode
                      ? `${cs.todaySolved || 0}Q / ${cs.todaySubmissions || 0} sub`
                      : `${cs.todayHours}h today`}
                  </span>
                </div>
                {cs.isLeetCode && (
                  <LeetCodeQuickControls
                    solved={cs.todaySolved ?? analytics.leetcodeToday?.solved ?? 0}
                    submissions={cs.todaySubmissions ?? analytics.leetcodeToday?.submissions ?? 0}
                    todayIST={todayIST}
                    onRefresh={onRefresh}
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Reels < 10m Streak */}
        <div
          className="card card-hover animate-enter stagger-3 p-5 space-y-2"
          style={{ backgroundImage: 'linear-gradient(135deg, var(--orchid-soft), transparent 72%)' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Reels (&lt;{analytics.reels.limitMinutes}m) Streak
            </span>
            <Clapperboard className="w-4 h-4" style={{ color: 'var(--orchid)' }} />
          </div>
          <div className="flex items-baseline justify-between">
            <div>
              <span className="text-3xl font-extrabold" style={{ color: 'var(--orchid)' }}>{analytics.reels.currentStreak}</span>
              <span className="text-xs font-semibold ml-1.5" style={{ color: 'var(--text-muted)' }}>days</span>
            </div>
            <button
              onClick={onOpenReelsModal}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: analytics.reels.todayLog ? 'var(--bg-subtle)' : 'var(--orchid)',
                color: analytics.reels.todayLog ? 'var(--text-main)' : '#ffffff',
              }}
            >
              {analytics.reels.todayLog ? `Today: ${analytics.reels.todayLog.status}` : 'Check In Now'}
            </button>
          </div>
          <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Best: {analytics.reels.longestStreak}d • Asked once daily in IST
          </div>
        </div>

        {/* This Week: Invested vs Wasted */}
        <div
          className="card card-hover animate-enter stagger-4 p-5 space-y-2.5"
          style={{ backgroundImage: 'linear-gradient(135deg, var(--green-soft), transparent 72%)' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              This Week Time
            </span>
            <Clock className="w-4 h-4" style={{ color: 'var(--teal)' }} />
          </div>
          <div className="flex items-center justify-between text-sm font-bold">
            <span style={{ color: 'var(--rising)' }}>{analytics.thisWeek.investedHours}h Invested</span>
            <span style={{ color: 'var(--falling)' }}>{analytics.thisWeek.wastedHours}h Wasted</span>
          </div>
          <div className="w-full h-2.5 rounded-full overflow-hidden flex" style={{ backgroundColor: 'var(--bg-subtle)' }}>
            <div style={{ width: `${investedPct}%`, backgroundColor: 'var(--rising)' }} />
            <div style={{ width: `${100 - investedPct}%`, backgroundColor: 'var(--falling)' }} />
          </div>
          <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {investedPct}% productive ratio ({analytics.thisWeek.start.slice(5)} to {analytics.thisWeek.end.slice(5)})
          </div>
        </div>
      </div>

      {/* Row 2: Rising & Falling Graph + Today Target & Priorities */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="card animate-enter stagger-5 p-5 lg:col-span-2 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold flex items-center gap-2">
                <TrendingUp className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                <span>Rising & Falling Trajectory (vs {settings.ideal_focus_hours}h Ideal)</span>
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                See where you are growing or slipping. Click any bar/point to edit that day.
              </p>
            </div>
            <button
              onClick={onOpenSettings}
              className="text-xs font-semibold px-3 py-1.5 rounded-xl border cursor-pointer"
              style={{ borderColor: 'var(--border-soft)', color: 'var(--text-muted)' }}
            >
              Ideal: {settings.ideal_focus_hours}h/day
            </button>
          </div>
          <RisingFallingChart
            data={analytics.risingFallingSeries}
            yearlyData={analytics.yearlySeries}
            idealHours={settings.ideal_focus_hours}
            onSelectDate={onSelectDate}
          />
        </div>

        {/* Today Progress + Dynamic Priorities */}
        <div className="card animate-enter stagger-6 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold">Today’s Target (IST)</h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{formatISTPrettyDate(todayIST)}</p>
            </div>
            <span
              className="text-xs font-bold px-2.5 py-1 rounded-full"
              style={{
                backgroundColor: analytics.today.streakQualified ? 'rgba(58,139,104,0.16)' : 'var(--bg-subtle)',
                color: analytics.today.streakQualified ? 'var(--rising)' : 'var(--text-muted)',
              }}
            >
              {analytics.today.streakQualified ? 'Streak Qualified' : 'In Progress'}
            </span>
          </div>

          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-xs font-semibold mb-1">
                <span>Daily Tasks ({analytics.today.completedTasks}/{analytics.today.totalTasks})</span>
                <span>{analytics.today.taskPct}% / {settings.streak_task_pct}%</span>
              </div>
              <div className="w-full h-2.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                <div
                  className="h-full rounded-full transition-all duration-500 progress-shimmer"
                  style={{
                    width: `${Math.min(100, analytics.today.taskPct)}%`,
                    background: analytics.today.taskPct >= settings.streak_task_pct
                      ? 'linear-gradient(90deg, var(--rising), var(--teal))'
                      : 'linear-gradient(90deg, var(--accent), var(--orchid))',
                  }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold mb-1">
                <span>Focus Logged</span>
                <span>{analytics.today.focusHours}h / {settings.streak_focus_hours}h min ({settings.ideal_focus_hours}h ideal)</span>
              </div>
              <div className="w-full h-2.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                <div
                  className="h-full rounded-full transition-all duration-500 progress-shimmer"
                  style={{
                    width: `${Math.min(100, Math.round((analytics.today.focusHours / Math.max(1, settings.ideal_focus_hours)) * 100))}%`,
                    background: analytics.today.focusHours >= settings.ideal_focus_hours
                      ? 'linear-gradient(90deg, var(--rising), var(--teal))'
                      : 'linear-gradient(90deg, var(--amber), var(--orchid))',
                  }}
                />
              </div>
            </div>
          </div>

          {/* Dynamic Priorities Breakdown */}
          <div className="pt-2 border-t space-y-2" style={{ borderColor: 'var(--border-soft)' }}>
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Priority Division
              </h3>
              <button onClick={onOpenSettings} className="text-[11px] font-semibold cursor-pointer" style={{ color: 'var(--accent)' }}>
                Adjust Priorities
              </button>
            </div>
            <div className="space-y-2">
              {analytics.categoryStreaks.map((cs, idx) => {
                const solved = cs.todaySolved ?? 0;
                const pct = cs.isLeetCode
                  ? Math.min(100, solved * 100)
                  : Math.min(100, Math.round((cs.todayHours / Math.max(0.5, cs.targetHoursDaily)) * 100));
                return (
                  <div key={cs.categoryId} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium truncate">
                        #{idx + 1} {cs.name}
                      </span>
                      <span style={{ color: 'var(--text-muted)' }}>
                        {cs.isLeetCode ? `${solved}Q / 1Q` : `${cs.todayHours}h / ${cs.targetHoursDaily}h`}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                      <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: cs.color }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Row 3: Today's Tasks + Interactive Month & Year Calendar */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Today's Tasks */}
        <div className="card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold">Today’s Tasks</h2>
            <div className="flex items-center gap-2">
              <select
                value={filterCat}
                onChange={(e) => setFilterCat(e.target.value === 'all' ? 'all' : Number(e.target.value))}
                className="px-2.5 py-1.5 rounded-xl border text-xs outline-none"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
              >
                <option value="all">All Goals</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <button
                onClick={() => onNewTask(todayIST)}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
          </div>

          {todayTasks.length === 0 ? (
            <div className="subtle-box p-6 text-center text-xs space-y-2" style={{ color: 'var(--text-muted)' }}>
              <p>No tasks scheduled for today yet.</p>
              <button
                onClick={() => onNewTask(todayIST)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                + Add Today’s First Task
              </button>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[430px] overflow-y-auto pr-1">
              {todayTasks.map((t) => {
                const cat = t.category_id ? catMap.get(t.category_id) : undefined;
                const priorityColor =
                  t.priority === 'High' ? 'var(--falling)' : t.priority === 'Medium' ? 'var(--amber)' : 'var(--accent)';
                return (
                  <div key={t.id} className="subtle-box p-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <button onClick={() => toggleTask(t.id)} className="mt-0.5 cursor-pointer shrink-0">
                          {t.completedToday ? (
                            <CheckCircle2 className="w-5 h-5" style={{ color: 'var(--rising)' }} />
                          ) : (
                            <Circle className="w-5 h-5" style={{ color: 'var(--text-muted)' }} />
                          )}
                        </button>
                        <div className="min-w-0">
                          <div className={`text-sm font-semibold ${t.completedToday ? 'line-through opacity-60' : ''}`}>
                            {t.title}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[11px]">
                            <span className="px-2 py-0.5 rounded-full font-semibold" style={{ backgroundColor: `${priorityColor}20`, color: priorityColor }}>
                              {t.priority}
                            </span>
                            {cat && (
                              <span className="px-2 py-0.5 rounded-full font-semibold" style={{ backgroundColor: `${cat.color}20`, color: cat.color }}>
                                {cat.name}
                              </span>
                            )}
                            {t.scheduled_time && (
                              <span style={{ color: 'var(--text-muted)' }}>@{t.scheduled_time} IST</span>
                            )}
                            {t.recurrence !== 'none' && (
                              <span className="px-2 py-0.5 rounded-full" style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-muted)' }}>
                                {t.recurrence}
                              </span>
                            )}
                            {t.streak_mode !== 'none' && (
                              <span className="px-2 py-0.5 rounded-full font-semibold" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}>
                                {t.streak_mode === 'lifelong'
                                  ? `Lifelong ${t.streak.current}d`
                                  : `${t.streak.totalCompleted}/${t.streak.targetDays}d`}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button onClick={() => onEditTask(t)} className="p-1.5 rounded-lg hover:opacity-75 cursor-pointer" style={{ color: 'var(--text-muted)' }}>
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => deleteTask(t.id)} className="p-1.5 rounded-lg hover:opacity-75 cursor-pointer" style={{ color: 'var(--falling)' }}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {t.subtasks && t.subtasks.length > 0 && (
                      <div className="pl-7 space-y-1">
                        {t.subtasks.map((s) => (
                          <label key={s.id} className="flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--text-muted)' }}>
                            <input
                              type="checkbox"
                              checked={s.completed}
                              onChange={() => s.id && toggleSubtask(s.id)}
                            />
                            <span className={s.completed ? 'line-through opacity-60' : ''}>{s.title}</span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Interactive Month & Year Calendar */}
        <div className="card animate-enter stagger-6 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold">Month & Year Calendar (IST)</h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Click any date to log or edit tasks, focus division & notes
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl" style={{ backgroundColor: 'var(--bg-subtle)' }}>
              <button
                onClick={() => setCalMode('month')}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: calMode === 'month' ? 'var(--bg-card)' : 'transparent' }}
              >
                Month
              </button>
              <button
                onClick={() => setCalMode('year')}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: calMode === 'year' ? 'var(--bg-card)' : 'transparent' }}
              >
                Year
              </button>
            </div>
          </div>

          {calMode === 'month' ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <button
                  onClick={() => {
                    if (calMonth === 0) {
                      setCalMonth(11);
                      setCalYear((y) => y - 1);
                    } else setCalMonth((m) => m - 1);
                  }}
                  className="p-1.5 rounded-xl border cursor-pointer"
                  style={{ borderColor: 'var(--border-soft)' }}
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-sm font-bold">
                  {MONTH_NAMES[calMonth]} {calYear}
                </span>
                <button
                  onClick={() => {
                    if (calMonth === 11) {
                      setCalMonth(0);
                      setCalYear((y) => y + 1);
                    } else setCalMonth((m) => m + 1);
                  }}
                  className="p-1.5 rounded-xl border cursor-pointer"
                  style={{ borderColor: 'var(--border-soft)' }}
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                  <div key={d} className="py-1">{d}</div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {monthCells.map((cell) => {
                  const info = analytics.dailyMap[cell.date];
                  const isToday = cell.date === todayIST;
                  const qualified = info?.streakQualified;
                  const focusH = info?.focusHours || 0;
                  return (
                    <button
                      key={cell.date}
                      onClick={() => onSelectDate(cell.date)}
                      className="p-1.5 rounded-xl text-left border transition-all cursor-pointer min-h-[54px] flex flex-col justify-between hover:scale-[1.04]"
                      style={{
                        opacity: cell.inMonth ? 1 : 0.35,
                        borderColor: isToday ? 'var(--accent)' : 'var(--border-soft)',
                        backgroundColor: qualified
                          ? 'var(--green-soft)'
                          : focusH > 0
                          ? 'var(--teal-soft)'
                          : isToday
                          ? 'var(--accent-soft)'
                          : 'transparent',
                      }}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className={`text-xs font-bold ${isToday ? 'underline' : ''}`}>{cell.dayNum}</span>
                        {qualified && <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--rising)' }} />}
                      </div>
                      {focusH > 0 && (
                        <span className="text-[10px] font-semibold" style={{ color: 'var(--accent)' }}>
                          {focusH}h
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <button onClick={() => setCalYear((y) => y - 1)} className="p-1.5 rounded-xl border cursor-pointer" style={{ borderColor: 'var(--border-soft)' }}>
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-sm font-bold">{calYear} Overview</span>
                <button onClick={() => setCalYear((y) => y + 1)} className="p-1.5 rounded-xl border cursor-pointer" style={{ borderColor: 'var(--border-soft)' }}>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                {MONTH_SHORT.map((mName, idx) => {
                  const days = getMonthDaysGrid(calYear, idx).filter((c) => c.inMonth);
                  return (
                    <div
                      key={mName}
                      onClick={() => {
                        setCalMonth(idx);
                        setCalMode('month');
                      }}
                      className="subtle-box p-2.5 cursor-pointer hover:opacity-90 space-y-1.5"
                    >
                      <div className="text-xs font-bold">{mName}</div>
                      <div className="grid grid-cols-7 gap-0.5">
                        {days.map((d) => {
                          const info = analytics.dailyMap[d.date];
                          const bg = info?.streakQualified
                            ? 'var(--rising)'
                            : info && info.focusHours > 0
                            ? 'var(--amber)'
                            : 'var(--border-soft)';
                          return (
                            <span
                              key={d.date}
                              title={`${d.date}: ${info?.focusHours || 0}h`}
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectDate(d.date);
                              }}
                              className="w-2.5 h-2.5 rounded-[2px] block"
                              style={{ backgroundColor: bg }}
                            />
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
