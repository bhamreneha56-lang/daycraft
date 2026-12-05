import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Clapperboard,
  Edit3,
  Flame,
  Plus,
  SkipForward,
  Trash2,
} from 'lucide-react';
import type { DashboardBundle, Habit } from '../types';
import { addDaysIST, getMonthDaysGrid, getWeekDatesFrom, MONTH_NAMES } from '../utils/ist';
import { apiFetch } from '../utils/api';
import { ReelsAppReasonFields } from '../components/ReelsAppReasonFields';

interface HabitsReelsViewProps {
  bundle: DashboardBundle;
  onRefresh: () => void;
  onNewHabit: () => void;
  onEditHabit: (habit: Habit) => void;
}

export const HabitsReelsView: React.FC<HabitsReelsViewProps> = ({
  bundle,
  onRefresh,
  onNewHabit,
  onEditHabit,
}) => {
  const { analytics, habits, habitLogs, reelsLogs } = bundle;
  const todayIST = analytics.todayIST;
  const [gridMode, setGridMode] = useState<'weekly' | 'monthly'>('weekly');
  const [selectedHabitId, setSelectedHabitId] = useState<number | 'all'>('all');
  const [reelsDate, setReelsDate] = useState(todayIST);
  const [reelsInput, setReelsInput] = useState('0');
  const [reelsApp, setReelsApp] = useState('');
  const [reelsReason, setReelsReason] = useState('');

  const weekDates = getWeekDatesFrom(todayIST);
  const yearNum = Number(todayIST.slice(0, 4));
  const monthIdx = Number(todayIST.slice(5, 7)) - 1;
  const monthDays = getMonthDaysGrid(yearNum, monthIdx).filter((c) => c.inMonth);

  const habitLogMap = new Map(habitLogs.map((hl) => [`${hl.habit_id}:${hl.date}`, hl.status]));
  const reelsMap = useMemo(() => new Map(reelsLogs.map((r) => [r.date, r])), [reelsLogs]);

  useEffect(() => {
    const existing = reelsMap.get(reelsDate);
    setReelsInput(
      existing?.minutes_watched !== null && existing?.minutes_watched !== undefined
        ? String(existing.minutes_watched)
        : '0'
    );
    setReelsApp(existing?.app || '');
    setReelsReason(existing?.reason || '');
  }, [reelsDate, reelsMap]);

  const toggleHabit = async (habitId: number, date: string) => {
    await apiFetch(`/api/habits/${habitId}/toggle`, {
      method: 'POST',
      body: JSON.stringify({ date }),
    });
    onRefresh();
  };

  const deleteHabit = async (habitId: number) => {
    await apiFetch(`/api/habits/${habitId}`, { method: 'DELETE' });
    onRefresh();
  };

  const submitReels = async (skip: boolean) => {
    await apiFetch('/api/reels', {
      method: 'POST',
      body: JSON.stringify(
        skip
          ? { date: reelsDate, status: 'skipped', app: reelsApp, reason: reelsReason }
          : { date: reelsDate, minutes_watched: Number(reelsInput) || 0, app: reelsApp, reason: reelsReason }
      ),
    });
    onRefresh();
  };

  const recent14 = Array.from({ length: 14 }, (_, i) => addDaysIST(todayIST, -13 + i));
  const selectedReelsLog = reelsMap.get(reelsDate);

  return (
    <div className="space-y-6 pb-24 animate-enter">
      {/* Reels Section */}
      <div className="card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <Clapperboard className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">Reels / Distraction Accountability</h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Rule: &lt;{analytics.reels.limitMinutes} min/day keeps your streak • Asked once daily in IST • Skip option available
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="text-xl font-extrabold">{analytics.reels.currentStreak}d Streak</div>
              <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Best: {analytics.reels.longestStreak}d
              </div>
            </div>
          </div>
        </div>

        <div className="subtle-box p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="font-bold flex items-center gap-2">
                <span>Date:</span>
                <input
                  type="date"
                  max={todayIST}
                  value={reelsDate}
                  onChange={(e) => setReelsDate(e.target.value || todayIST)}
                  className="px-2.5 py-1 rounded-xl border text-xs outline-none"
                  style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
                />
              </label>
              {selectedReelsLog ? (
                <span
                  className="font-semibold uppercase"
                  style={{
                    color:
                      selectedReelsLog.status === 'kept'
                        ? 'var(--rising)'
                        : selectedReelsLog.status === 'broken'
                        ? 'var(--falling)'
                        : 'var(--amber)',
                  }}
                >
                  {selectedReelsLog.status}
                  {selectedReelsLog.minutes_watched !== null ? ` (${selectedReelsLog.minutes_watched}m)` : ''}
                  {selectedReelsLog.app ? ` • ${selectedReelsLog.app}` : ''}
                </span>
              ) : (
                <span style={{ color: 'var(--text-muted)' }}>No entry for this day</span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="number"
                min={0}
                value={reelsInput}
                onChange={(e) => setReelsInput(e.target.value)}
                className="w-20 px-2.5 py-1.5 rounded-xl border text-xs outline-none"
                style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
              />
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>min</span>
              <button
                onClick={() => submitReels(false)}
                className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: Number(reelsInput) < analytics.reels.limitMinutes ? 'var(--rising)' : 'var(--falling)' }}
              >
                Save Log
              </button>
              <button
                onClick={() => submitReels(true)}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer"
                style={{ borderColor: 'var(--border-soft)', color: 'var(--text-muted)' }}
              >
                <SkipForward className="w-3.5 h-3.5" /> Skip
              </button>
            </div>
          </div>

          <ReelsAppReasonFields
            app={reelsApp}
            reason={reelsReason}
            onChangeApp={setReelsApp}
            onChangeReason={setReelsReason}
            compact
          />
        </div>

        {/* 14-Day Reels Strip (Click any day to edit) */}
        <div className="space-y-1">
          <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Last 14 days — click any day to edit minutes, app &amp; reason:
          </div>
          <div className="grid grid-cols-7 sm:grid-cols-14 gap-1.5">
            {recent14.map((d) => {
              const rl = reelsMap.get(d);
              const bg =
                rl?.status === 'kept'
                  ? 'var(--rising)'
                  : rl?.status === 'broken'
                  ? 'var(--falling)'
                  : rl?.status === 'skipped'
                  ? 'var(--amber)'
                  : 'var(--bg-subtle)';
              const isSelected = d === reelsDate;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setReelsDate(d)}
                  className="p-1.5 rounded-lg text-center text-[10px] font-semibold cursor-pointer transition-transform hover:scale-105"
                  style={{
                    backgroundColor: bg,
                    color: rl ? '#ffffff' : 'var(--text-muted)',
                    outline: isSelected ? '2px solid var(--accent)' : 'none',
                    outlineOffset: '1px',
                  }}
                  title={`${d}: ${rl ? `${rl.status} (${rl.minutes_watched ?? '-'}m)${rl.app ? ` • ${rl.app}` : ''}${rl.reason ? ` — ${rl.reason}` : ''}` : 'No entry (click to log)'}`}
                >
                  {d.slice(8)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Editable History of Previous Reels Days */}
        {reelsLogs.length > 0 && (
          <div className="space-y-2 pt-1">
            <div className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>
              Logged Reels History (Click Edit to update any previous day)
            </div>
            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {reelsLogs.map((rl) => (
                <div
                  key={rl.date}
                  className="subtle-box px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="font-mono font-semibold">{rl.date}</span>
                    <span
                      className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase"
                      style={{
                        backgroundColor: 'var(--bg-card)',
                        color:
                          rl.status === 'kept'
                            ? 'var(--rising)'
                            : rl.status === 'broken'
                            ? 'var(--falling)'
                            : 'var(--amber)',
                      }}
                    >
                      {rl.status}
                      {rl.minutes_watched !== null ? ` • ${rl.minutes_watched}m` : ''}
                    </span>
                    {rl.app && (
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-semibold"
                        style={{ backgroundColor: 'var(--orchid-soft)', color: 'var(--orchid)' }}
                      >
                        {rl.app}
                      </span>
                    )}
                    {rl.reason && (
                      <span className="truncate" style={{ color: 'var(--text-muted)' }}>
                        — {rl.reason}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setReelsDate(rl.date)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer"
                    style={{
                      borderColor: rl.date === reelsDate ? 'var(--accent)' : 'var(--border-soft)',
                      color: rl.date === reelsDate ? 'var(--accent)' : 'var(--text-main)',
                    }}
                  >
                    Edit
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Custom Habits Section */}
      <div className="card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold">Daily Habit Checklist & Analytics</h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Track lifelong or specific-day habits, missed days, and completion %.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex gap-1 p-1 rounded-xl" style={{ backgroundColor: 'var(--bg-subtle)' }}>
              {(['weekly', 'monthly'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setGridMode(m)}
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold capitalize cursor-pointer"
                  style={{ backgroundColor: gridMode === m ? 'var(--bg-card)' : 'transparent' }}
                >
                  {m}
                </button>
              ))}
            </div>
            <button
              onClick={onNewHabit}
              className="flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Plus className="w-3.5 h-3.5" /> New Habit
            </button>
          </div>
        </div>

        {/* Habit List & Daily Checklist */}
        <div className="space-y-2.5">
          {habits.map((h) => {
            const stat = analytics.habitStats.find((s) => s.habitId === h.id);
            const doneToday = habitLogMap.get(`${h.id}:${todayIST}`) === 'done';
            return (
              <div key={h.id} className="subtle-box p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <button onClick={() => toggleHabit(h.id, todayIST)} className="cursor-pointer shrink-0">
                    {doneToday ? (
                      <CheckCircle2 className="w-5 h-5" style={{ color: 'var(--rising)' }} />
                    ) : (
                      <Circle className="w-5 h-5" style={{ color: 'var(--text-muted)' }} />
                    )}
                  </button>
                  <div className="min-w-0">
                    <div className="text-sm font-bold flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: h.color }} />
                      <span className="truncate">{h.title}</span>
                    </div>
                    <div className="text-[11px] flex flex-wrap gap-2 mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      <span className="font-semibold flex items-center gap-1" style={{ color: 'var(--accent)' }}>
                        <Flame className="w-3 h-3" /> {stat?.currentStreak || 0}d (Best {stat?.longestStreak || 0}d)
                      </span>
                      <span>Completion: <strong>{stat?.completionPct || 0}%</strong></span>
                      <span>Missed: <strong style={{ color: 'var(--falling)' }}>{stat?.missedCount || 0}</strong></span>
                      <span>
                        {h.streak_mode === 'lifelong' ? 'Lifelong' : `Target: ${h.target_days || 30}d`}
                      </span>
                      {h.reminder_time && <span>Reminder: {h.reminder_time}</span>}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setSelectedHabitId(selectedHabitId === h.id ? 'all' : h.id)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer"
                    style={{ borderColor: 'var(--border-soft)' }}
                  >
                    History
                  </button>
                  <button onClick={() => onEditHabit(h)} className="p-1.5 cursor-pointer" style={{ color: 'var(--text-muted)' }}>
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => deleteHabit(h.id)} className="p-1.5 cursor-pointer" style={{ color: 'var(--falling)' }}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Weekly or Monthly Habit Grid */}
        {gridMode === 'weekly' ? (
          <div className="overflow-x-auto pt-2">
            <table className="w-full text-xs">
              <thead>
                <tr style={{ color: 'var(--text-muted)' }}>
                  <th className="text-left py-2 pr-3">Habit (This Week)</th>
                  {weekDates.map((d) => (
                    <th key={d} className="text-center py-2 px-1.5">{d.slice(8)}/{d.slice(5, 7)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {habits.map((h) => (
                  <tr key={h.id} className="border-t" style={{ borderColor: 'var(--border-soft)' }}>
                    <td className="py-2 pr-3 font-semibold">{h.title}</td>
                    {weekDates.map((d) => {
                      const done = habitLogMap.get(`${h.id}:${d}`) === 'done';
                      return (
                        <td key={d} className="text-center py-2">
                          <button
                            onClick={() => toggleHabit(h.id, d)}
                            className="w-6 h-6 rounded-lg inline-flex items-center justify-center cursor-pointer"
                            style={{
                              backgroundColor: done ? h.color : 'var(--bg-subtle)',
                              color: done ? '#fff' : 'var(--text-muted)',
                            }}
                          >
                            {done ? '✓' : '·'}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold">{MONTH_NAMES[monthIdx]} {yearNum} Habit Calendar</span>
              <select
                value={selectedHabitId}
                onChange={(e) => setSelectedHabitId(e.target.value === 'all' ? 'all' : Number(e.target.value))}
                className="px-2.5 py-1 rounded-lg border text-xs outline-none"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
              >
                <option value="all">All Habits Combined</option>
                {habits.map((h) => (
                  <option key={h.id} value={h.id}>{h.title}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {monthDays.map((c) => {
                const relevantHabits = selectedHabitId === 'all' ? habits : habits.filter((h) => h.id === selectedHabitId);
                const doneCount = relevantHabits.filter((h) => habitLogMap.get(`${h.id}:${c.date}`) === 'done').length;
                const allDone = relevantHabits.length > 0 && doneCount === relevantHabits.length;
                const someDone = doneCount > 0;
                return (
                  <button
                    key={c.date}
                    onClick={() => {
                      if (selectedHabitId !== 'all') toggleHabit(selectedHabitId, c.date);
                    }}
                    className="p-2 rounded-xl border text-center cursor-pointer"
                    style={{
                      borderColor: c.date === todayIST ? 'var(--accent)' : 'var(--border-soft)',
                      backgroundColor: allDone
                        ? 'rgba(58,139,104,0.18)'
                        : someDone
                        ? 'rgba(201,146,75,0.15)'
                        : 'transparent',
                    }}
                  >
                    <div className="text-xs font-bold">{c.dayNum}</div>
                    <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      {doneCount}/{relevantHabits.length}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
