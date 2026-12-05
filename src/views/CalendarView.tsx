import React, { useState } from 'react';
import {
  AlertTriangle,
  Calendar as CalIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Edit3,
  GripVertical,
  Plus,
} from 'lucide-react';
import type { DashboardBundle, Task } from '../types';
import {
  MONTH_NAMES,
  MONTH_SHORT,
  addDaysIST,
  formatISTPrettyDate,
  formatShortDate,
  getMonthDaysGrid,
  getWeekDatesFrom,
} from '../utils/ist';
import { apiFetch, downloadIcsCalendar } from '../utils/api';

interface CalendarViewProps {
  bundle: DashboardBundle;
  onRefresh: () => void;
  onSelectDate: (date: string) => void;
  onEditTask: (task: Task) => void;
  onNewTask: (date?: string) => void;
}

const HOURS = Array.from({ length: 18 }, (_, i) => i + 5); // 05:00 to 22:00 IST

export const CalendarView: React.FC<CalendarViewProps> = ({
  bundle,
  onRefresh,
  onSelectDate,
  onEditTask,
  onNewTask,
}) => {
  const { analytics, tasks, categories } = bundle;
  const todayIST = analytics.todayIST;
  const [view, setView] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('daily');
  const [cursorDate, setCursorDate] = useState(todayIST);
  const [draggedTaskId, setDraggedTaskId] = useState<number | null>(null);

  const catMap = new Map(categories.map((c) => [c.id, c]));

  const rescheduleTask = async (taskId: number, date: string, time?: string) => {
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;
    await apiFetch(`/api/tasks/${taskId}`, {
      method: 'PUT',
      body: JSON.stringify({
        scheduled_date: date,
        due_date: task.due_date || date,
        scheduled_time: time !== undefined ? time : task.scheduled_time,
      }),
    });
    setDraggedTaskId(null);
    onRefresh();
  };

  const toggleTask = async (taskId: number, date: string) => {
    await apiFetch(`/api/tasks/${taskId}/toggle`, {
      method: 'POST',
      body: JSON.stringify({ date }),
    });
    onRefresh();
  };

  const overdueTasks = tasks.filter(
    (t) => t.status === 'todo' && t.recurrence === 'none' && t.due_date && t.due_date < todayIST
  );
  const upcomingTasks = tasks
    .filter((t) => t.status === 'todo' && ((t.scheduled_date || t.due_date) >= todayIST))
    .slice(0, 12);
  const unscheduledTasks = tasks.filter(
    (t) => t.status === 'todo' && (!t.scheduled_time || t.scheduled_date === '')
  );

  const weekDates = getWeekDatesFrom(cursorDate);
  const yearNum = Number(cursorDate.slice(0, 4));
  const monthIdx = Number(cursorDate.slice(5, 7)) - 1;
  const monthCells = getMonthDaysGrid(yearNum, monthIdx);

  const shiftCursor = (dir: -1 | 1) => {
    if (view === 'daily') setCursorDate(addDaysIST(cursorDate, dir));
    else if (view === 'weekly') setCursorDate(addDaysIST(cursorDate, dir * 7));
    else if (view === 'monthly') {
      const d = new Date(Date.UTC(yearNum, monthIdx + dir, 1));
      setCursorDate(d.toISOString().slice(0, 10));
    } else {
      const d = new Date(Date.UTC(yearNum + dir, monthIdx, 1));
      setCursorDate(d.toISOString().slice(0, 10));
    }
  };

  return (
    <div className="space-y-5 pb-24 animate-enter">
      {/* Header Controls */}
      <div className="card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button onClick={() => shiftCursor(-1)} className="p-2 rounded-xl border cursor-pointer" style={{ borderColor: 'var(--border-soft)' }}>
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button onClick={() => setCursorDate(todayIST)} className="px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer" style={{ borderColor: 'var(--border-soft)' }}>
            Today
          </button>
          <button onClick={() => shiftCursor(1)} className="p-2 rounded-xl border cursor-pointer" style={{ borderColor: 'var(--border-soft)' }}>
            <ChevronRight className="w-4 h-4" />
          </button>
          <div className="ml-2">
            <div className="text-sm font-bold">
              {view === 'daily' && formatISTPrettyDate(cursorDate)}
              {view === 'weekly' && `${formatShortDate(weekDates[0])} – ${formatShortDate(weekDates[6])}`}
              {view === 'monthly' && `${MONTH_NAMES[monthIdx]} ${yearNum}`}
              {view === 'yearly' && `${yearNum} Yearly Calendar`}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-xl" style={{ backgroundColor: 'var(--bg-subtle)' }}>
            {(['daily', 'weekly', 'monthly', 'yearly'] as const).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer"
                style={{
                  backgroundColor: view === v ? 'var(--bg-card)' : 'transparent',
                  color: view === v ? 'var(--text-main)' : 'var(--text-muted)',
                }}
              >
                {v}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void downloadIcsCalendar()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
            style={{ borderColor: 'var(--border-soft)', color: 'var(--accent)' }}
          >
            <Download className="w-3.5 h-3.5" /> .ics Sync
          </button>
        </div>
      </div>

      {/* Main Layout: Left Planner/Calendar + Right Drag Queue / Overdue / Upcoming */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
        <div className="lg:col-span-3 space-y-4">
          {view === 'daily' && (
            <div className="card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold">Daily Planner (IST Time-Blocked)</h3>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Drag tasks from the right panel onto any hour slot to schedule them.
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => onSelectDate(cursorDate)}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer"
                    style={{ borderColor: 'var(--border-soft)' }}
                  >
                    Open Day Log
                  </button>
                  <button
                    onClick={() => onNewTask(cursorDate)}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold text-white cursor-pointer flex items-center gap-1"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Task
                  </button>
                </div>
              </div>

              <div className="space-y-1.5 max-h-[600px] overflow-y-auto pr-1">
                {HOURS.map((hr) => {
                  const hourLabel = `${String(hr).padStart(2, '0')}:00`;
                  const slotTasks = tasks.filter(
                    (t) =>
                      (t.scheduled_date === cursorDate || (t.recurrence === 'daily' && t.scheduled_time)) &&
                      t.scheduled_time.startsWith(String(hr).padStart(2, '0'))
                  );
                  return (
                    <div
                      key={hr}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (draggedTaskId) rescheduleTask(draggedTaskId, cursorDate, hourLabel);
                      }}
                      className="flex items-stretch gap-3 min-h-[48px] rounded-xl p-1.5 border transition-colors"
                      style={{ borderColor: 'var(--border-soft)', backgroundColor: slotTasks.length > 0 ? 'var(--bg-subtle)' : 'transparent' }}
                    >
                      <div className="w-14 shrink-0 text-xs font-mono font-semibold pt-1" style={{ color: 'var(--text-muted)' }}>
                        {hourLabel}
                      </div>
                      <div className="flex-1 flex flex-wrap gap-2">
                        {slotTasks.map((t) => {
                          const cat = t.category_id ? catMap.get(t.category_id) : undefined;
                          return (
                            <div
                              key={t.id}
                              draggable
                              onDragStart={() => setDraggedTaskId(t.id)}
                              className="px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-grab shadow-xs"
                              style={{ backgroundColor: 'var(--bg-card)', border: `1px solid ${cat?.color || 'var(--accent)'}` }}
                            >
                              <button onClick={() => toggleTask(t.id, cursorDate)} className="cursor-pointer">
                                <CheckCircle2 className="w-3.5 h-3.5" style={{ color: t.status === 'completed' ? 'var(--rising)' : 'var(--text-muted)' }} />
                              </button>
                              <span className={t.status === 'completed' ? 'line-through opacity-60' : ''}>{t.title}</span>
                              <span style={{ color: 'var(--text-muted)' }}>
                                ({Number((t.duration_minutes / 60).toFixed(2))}h)
                              </span>
                              <button onClick={() => onEditTask(t)} className="cursor-pointer" style={{ color: 'var(--text-muted)' }}>
                                <Edit3 className="w-3 h-3" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {view === 'weekly' && (
            <div className="card p-5 space-y-3">
              <h3 className="text-base font-bold">Weekly Schedule (Drag & Drop Between Days)</h3>
              <div className="grid grid-cols-1 sm:grid-cols-7 gap-2">
                {weekDates.map((d) => {
                  const dayTasks = tasks.filter((t) => t.scheduled_date === d || t.due_date === d);
                  const info = analytics.dailyMap[d];
                  return (
                    <div
                      key={d}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (draggedTaskId) rescheduleTask(draggedTaskId, d);
                      }}
                      className="subtle-box p-2.5 min-h-[220px] flex flex-col gap-2 border"
                      style={{ borderColor: d === todayIST ? 'var(--accent)' : 'transparent' }}
                    >
                      <button
                        onClick={() => onSelectDate(d)}
                        className="text-left w-full pb-1 border-b cursor-pointer"
                        style={{ borderColor: 'var(--border-soft)' }}
                      >
                        <div className="text-xs font-bold">{formatShortDate(d)}</div>
                        <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                          {info?.focusHours || 0}h focus
                        </div>
                      </button>

                      <div className="space-y-1.5 flex-1">
                        {dayTasks.map((t) => (
                          <div
                            key={t.id}
                            draggable
                            onDragStart={() => setDraggedTaskId(t.id)}
                            onClick={() => onEditTask(t)}
                            className="p-2 rounded-lg text-[11px] font-medium cursor-grab"
                            style={{ backgroundColor: 'var(--bg-card)' }}
                          >
                            <div className={t.status === 'completed' ? 'line-through opacity-60' : ''}>{t.title}</div>
                            {t.scheduled_time && (
                              <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{t.scheduled_time}</div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {view === 'monthly' && (
            <div className="card p-3 sm:p-5 space-y-3">
              <h3 className="text-sm sm:text-base font-bold">{MONTH_NAMES[monthIdx]} {yearNum} (Drop Tasks or Click Any Date)</h3>
              <div className="grid grid-cols-7 gap-1 text-center text-[10px] sm:text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d}>{d}</div>)}
              </div>
              <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                {monthCells.map((cell) => {
                  const dayTasks = tasks.filter((t) => t.scheduled_date === cell.date || t.due_date === cell.date);
                  const info = analytics.dailyMap[cell.date];
                  return (
                    <div
                      key={cell.date}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (draggedTaskId) rescheduleTask(draggedTaskId, cell.date);
                      }}
                      onClick={() => onSelectDate(cell.date)}
                      className="p-1 sm:p-2 rounded-xl border min-h-[58px] sm:min-h-[82px] cursor-pointer flex flex-col justify-between"
                      style={{
                        opacity: cell.inMonth ? 1 : 0.35,
                        borderColor: cell.date === todayIST ? 'var(--accent)' : 'var(--border-soft)',
                        backgroundColor: info?.streakQualified ? 'rgba(58,139,104,0.1)' : 'transparent',
                      }}
                    >
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-bold">{cell.dayNum}</span>
                        {info && info.focusHours > 0 && (
                          <span className="text-[10px] font-semibold" style={{ color: 'var(--accent)' }}>{info.focusHours}h</span>
                        )}
                      </div>
                      <div className="space-y-0.5">
                        {dayTasks.slice(0, 2).map((t) => (
                          <div key={t.id} className="text-[10px] truncate px-1 py-0.5 rounded" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                            {t.title}
                          </div>
                        ))}
                        {dayTasks.length > 2 && (
                          <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>+{dayTasks.length - 2} more</div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {view === 'yearly' && (
            <div className="card p-5 space-y-4">
              <h3 className="text-base font-bold">{yearNum} Full Year Consistency & Focus Map</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {MONTH_SHORT.map((mName, mIdx) => {
                  const days = getMonthDaysGrid(yearNum, mIdx).filter((c) => c.inMonth);
                  return (
                    <div key={mName} className="subtle-box p-3 space-y-2">
                      <div className="text-xs font-bold">{mName} {yearNum}</div>
                      <div className="grid grid-cols-7 gap-1">
                        {days.map((d) => {
                          const info = analytics.dailyMap[d.date];
                          const bg = info?.streakQualified
                            ? 'var(--rising)'
                            : info && info.focusHours > 0
                            ? 'var(--amber)'
                            : 'var(--border-soft)';
                          return (
                            <button
                              key={d.date}
                              title={`${d.date}: ${info?.focusHours || 0}h`}
                              onClick={() => onSelectDate(d.date)}
                              className="w-4 h-4 rounded-xs text-[8px] flex items-center justify-center cursor-pointer"
                              style={{ backgroundColor: bg, color: info?.focusHours ? '#fff' : 'var(--text-muted)' }}
                            >
                              {d.dayNum}
                            </button>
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

        {/* Right Column: Drag-and-drop Pool + Overdue + Upcoming */}
        <div className="space-y-4">
          {/* Draggable Backlog */}
          <div className="card p-4 space-y-2.5">
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <Clock className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              <span>Drag to Schedule</span>
            </h3>
            <div className="space-y-1.5 max-h-56 overflow-y-auto">
              {(unscheduledTasks.length > 0 ? unscheduledTasks : upcomingTasks.slice(0, 6)).map((t) => (
                <div
                  key={t.id}
                  draggable
                  onDragStart={() => setDraggedTaskId(t.id)}
                  className="subtle-box px-2.5 py-2 flex items-center justify-between gap-2 text-xs cursor-grab"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <GripVertical className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
                    <span className="truncate font-medium">{t.title}</span>
                  </div>
                  <button onClick={() => onEditTask(t)} className="cursor-pointer shrink-0" style={{ color: 'var(--text-muted)' }}>
                    <Edit3 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Overdue */}
          <div className="card p-4 space-y-2.5">
            <h3 className="text-sm font-bold flex items-center gap-1.5" style={{ color: 'var(--falling)' }}>
              <AlertTriangle className="w-4 h-4" />
              <span>Overdue ({overdueTasks.length})</span>
            </h3>
            {overdueTasks.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Zero overdue tasks!</p>
            ) : (
              <div className="space-y-1.5 max-h-44 overflow-y-auto">
                {overdueTasks.map((t) => (
                  <div key={t.id} className="subtle-box px-2.5 py-2 text-xs flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium truncate">{t.title}</div>
                      <div className="text-[10px]" style={{ color: 'var(--falling)' }}>Due {t.due_date}</div>
                    </div>
                    <button onClick={() => toggleTask(t.id, todayIST)} className="text-[11px] font-semibold px-2 py-1 rounded-lg cursor-pointer" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}>
                      Done
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Upcoming */}
          <div className="card p-4 space-y-2.5">
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <CalIcon className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              <span>Upcoming ({upcomingTasks.length})</span>
            </h3>
            <div className="space-y-1.5 max-h-52 overflow-y-auto">
              {upcomingTasks.map((t) => (
                <div key={t.id} onClick={() => onEditTask(t)} className="subtle-box px-2.5 py-2 text-xs cursor-pointer hover:opacity-90">
                  <div className="font-medium truncate">{t.title}</div>
                  <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    {t.scheduled_date || t.due_date} {t.scheduled_time ? `@ ${t.scheduled_time}` : ''}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
