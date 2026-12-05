import React, { useEffect, useState } from 'react';
import { CheckCircle2, Circle, Clock, Plus, Trash2, X } from 'lucide-react';
import { apiFetch } from '../utils/api';
import { formatISTPrettyDate } from '../utils/ist';
import type { Category, FocusLog, ReelsLog } from '../types';
import { HonestyModal } from './HonestyModal';
import { ReelsAppReasonFields } from './ReelsAppReasonFields';

interface DayEditorModalProps {
  date: string | null;
  categories: Category[];
  honestyQuote: string;
  reelsLimit: number;
  onClose: () => void;
  onChanged: () => void;
  onAddTaskForDate: (date: string) => void;
}

interface DayDetail {
  date: string;
  tasks: Array<{
    id: number;
    title: string;
    priority: string;
    category_id: number | null;
    completedOnDate: boolean;
  }>;
  focusLogs: FocusLog[];
  dayLog: { date: string; wasted_minutes: number; notes: string; mood: string };
  reelsLog: ReelsLog | null;
  leetcodeLog?: { date: string; questions_solved: number; submissions: number; notes: string };
}

export const DayEditorModal: React.FC<DayEditorModalProps> = ({
  date,
  categories,
  honestyQuote,
  reelsLimit,
  onClose,
  onChanged,
  onAddTaskForDate,
}) => {
  const [detail, setDetail] = useState<DayDetail | null>(null);
  const [loading, setLoading] = useState(false);

  // Add focus block state
  const [catId, setCatId] = useState<string>('');
  const [manualLabel, setManualLabel] = useState('');
  const [focusHours, setFocusHours] = useState('1.5');
  const [focusNote, setFocusNote] = useState('');
  const [wastedMins, setWastedMins] = useState('0');
  const [dayNotes, setDayNotes] = useState('');
  const [reelsMins, setReelsMins] = useState('0');
  const [reelsApp, setReelsApp] = useState('');
  const [reelsReason, setReelsReason] = useState('');
  const [lcSolved, setLcSolved] = useState('0');
  const [lcSubs, setLcSubs] = useState('0');
  const [honestyOpen, setHonestyOpen] = useState(false);

  const loadDay = async (d: string) => {
    setLoading(true);
    try {
      const data = await apiFetch<DayDetail>(`/api/day/${d}`);
      setDetail(data);
      setWastedMins(String(data.dayLog.wasted_minutes || 0));
      setDayNotes(data.dayLog.notes || '');
      setReelsMins(data.reelsLog?.minutes_watched !== null && data.reelsLog?.minutes_watched !== undefined ? String(data.reelsLog.minutes_watched) : '0');
      setReelsApp(data.reelsLog?.app || '');
      setReelsReason(data.reelsLog?.reason || '');
      setLcSolved(String(data.leetcodeLog?.questions_solved ?? 0));
      setLcSubs(String(data.leetcodeLog?.submissions ?? 0));
      if (!catId && categories.length > 0) setCatId(String(categories[0].id));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (date) loadDay(date);
  }, [date]);

  if (!date) return null;

  const totalFocusMins = detail?.focusLogs.reduce((a, b) => a + b.minutes, 0) || 0;
  const catMap = new Map(categories.map((c) => [c.id, c]));

  const toggleTask = async (taskId: number) => {
    await apiFetch(`/api/tasks/${taskId}/toggle`, {
      method: 'POST',
      body: JSON.stringify({ date }),
    });
    await loadDay(date);
    onChanged();
  };

  const confirmAndSaveFocus = async () => {
    const mins = Math.round((Number(focusHours) || 0) * 60);
    if (mins <= 0) return;
    const isManualEntry = catId === 'manual_work' || catMap.get(Number(catId))?.name.toLowerCase() === 'manual work';
    await apiFetch('/api/focus', {
      method: 'POST',
      body: JSON.stringify({
        date,
        category_id: isManualEntry ? 'manual_work' : (catId ? Number(catId) : null),
        manual_work_label: manualLabel.trim(),
        save_as_category: Boolean(manualLabel.trim()),
        minutes: mins,
        notes: focusNote,
        source: 'manual',
        honesty_confirmed: true,
      }),
    });
    setHonestyOpen(false);
    setFocusNote('');
    setManualLabel('');
    await loadDay(date);
    onChanged();
  };

  const deleteFocus = async (id: number) => {
    await apiFetch(`/api/focus/${id}`, { method: 'DELETE' });
    await loadDay(date);
    onChanged();
  };

  const saveDayNotesAndWasted = async () => {
    await apiFetch(`/api/day/${date}`, {
      method: 'PUT',
      body: JSON.stringify({
        wasted_minutes: Number(wastedMins) || 0,
        notes: dayNotes,
      }),
    });
    onChanged();
  };

  const saveReelsForDate = async (skip = false) => {
    await apiFetch('/api/reels', {
      method: 'POST',
      body: JSON.stringify(
        skip
          ? { date, status: 'skipped', app: reelsApp, reason: reelsReason }
          : { date, minutes_watched: Number(reelsMins) || 0, app: reelsApp, reason: reelsReason }
      ),
    });
    await loadDay(date);
    onChanged();
  };

  const saveLeetCodeForDate = async () => {
    await apiFetch('/api/leetcode', {
      method: 'POST',
      body: JSON.stringify({
        date,
        questions_solved: Number(lcSolved) || 0,
        submissions: Number(lcSubs) || 0,
      }),
    });
    await loadDay(date);
    onChanged();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs">
      <div className="card modal-pop w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
              IST Day Log & Editor
            </span>
            <h2 className="text-xl font-bold mt-0.5">{formatISTPrettyDate(date)}</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Total Focused: <strong>{(totalFocusMins / 60).toFixed(2)}h</strong> • Tasks Done:{' '}
              <strong>
                {detail?.tasks.filter((t) => t.completedOnDate).length || 0}/{detail?.tasks.length || 0}
              </strong>
            </p>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl border cursor-pointer" style={{ borderColor: 'var(--border-soft)' }}>
            <X className="w-4 h-4" />
          </button>
        </div>

        {loading && !detail ? (
          <div className="py-10 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
            Loading day records...
          </div>
        ) : (
          <>
            {/* Tasks for this day */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">Tasks on this Day</h3>
                <button
                  onClick={() => onAddTaskForDate(date)}
                  className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg cursor-pointer"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Task for {date.slice(5)}
                </button>
              </div>
              {detail && detail.tasks.length === 0 ? (
                <div className="subtle-box p-3 text-xs" style={{ color: 'var(--text-muted)' }}>
                  No tasks scheduled or logged on {date}.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {detail?.tasks.map((t) => {
                    const cat = t.category_id ? catMap.get(t.category_id) : undefined;
                    return (
                      <div
                        key={t.id}
                        onClick={() => toggleTask(t.id)}
                        className="subtle-box px-3 py-2 flex items-center justify-between gap-2 cursor-pointer hover:opacity-90"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {t.completedOnDate ? (
                            <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--rising)' }} />
                          ) : (
                            <Circle className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
                          )}
                          <span className={`text-sm truncate ${t.completedOnDate ? 'line-through opacity-60' : ''}`}>
                            {t.title}
                          </span>
                        </div>
                        {cat && (
                          <span
                            className="text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0"
                            style={{ backgroundColor: `${cat.color}20`, color: cat.color }}
                          >
                            {cat.name}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Focus Time & Category Dividation */}
            <div className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--border-soft)' }}>
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                <Clock className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                <span>Log / Edit Focus Hours & Division</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <select
                  value={catId}
                  onChange={(e) => setCatId(e.target.value)}
                  className="px-3 py-2 rounded-xl border text-xs outline-none sm:col-span-2"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                  <option value="manual_work">+ Enter Custom Manual Work</option>
                </select>
                <input
                  type="number"
                  step="0.25"
                  min="0.25"
                  value={focusHours}
                  onChange={(e) => setFocusHours(e.target.value)}
                  placeholder="Hours (e.g. 2.5)"
                  className="px-3 py-2 rounded-xl border text-xs outline-none"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
                />
                <button
                  onClick={() => setHonestyOpen(true)}
                  className="px-3 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-95"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  + Add Focus
                </button>
              </div>
              {(catId === 'manual_work' || catMap.get(Number(catId))?.name.toLowerCase() === 'manual work') && (
                <input
                  type="text"
                  value={manualLabel}
                  onChange={(e) => setManualLabel(e.target.value)}
                  placeholder="Enter manual work name (e.g. Lab Report, Extra Reading)..."
                  className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
                />
              )}
              <input
                type="text"
                value={focusNote}
                onChange={(e) => setFocusNote(e.target.value)}
                placeholder="What did you study/solve in this block? (e.g. Polity Laxmikanth Ch 4, 3 LeetCode Graphs)"
                className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
              />

              {detail && detail.focusLogs.length > 0 && (
                <div className="space-y-1.5">
                  {detail.focusLogs.map((fl) => {
                    const cat = fl.category_id ? catMap.get(fl.category_id) : undefined;
                    return (
                      <div key={fl.id} className="subtle-box px-3 py-2 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <span className="font-bold">{(fl.minutes / 60).toFixed(2)}h</span>{' '}
                          <span style={{ color: cat?.color || 'var(--accent)' }} className="font-semibold">
                            • {cat?.name || 'General'}
                          </span>
                          {fl.notes && <span style={{ color: 'var(--text-muted)' }}> — {fl.notes}</span>}
                        </div>
                        <button
                          onClick={() => deleteFocus(fl.id)}
                          className="p-1 rounded hover:opacity-75 cursor-pointer"
                          style={{ color: 'var(--falling)' }}
                          title="Delete focus entry"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Reels + Wasted Time + Notes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t" style={{ borderColor: 'var(--border-soft)' }}>
              <div className="space-y-2">
                <label className="block text-xs font-bold">Reels / Shorts Status (&lt;{reelsLimit}m)</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    value={reelsMins}
                    onChange={(e) => setReelsMins(e.target.value)}
                    className="w-24 px-3 py-2 rounded-xl border text-xs outline-none"
                    style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
                  />
                  <button
                    onClick={() => saveReelsForDate(false)}
                    className="px-3 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    Save
                  </button>
                  <button
                    onClick={() => saveReelsForDate(true)}
                    className="px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
                    style={{ borderColor: 'var(--border-soft)', color: 'var(--text-muted)' }}
                  >
                    Skip
                  </button>
                </div>
                {detail?.reelsLog && (
                  <div className="text-[11px] space-y-0.5" style={{ color: 'var(--text-muted)' }}>
                    <div>
                      Current status: <strong className="uppercase">{detail.reelsLog.status}</strong>
                      {detail.reelsLog.minutes_watched !== null ? ` (${detail.reelsLog.minutes_watched} min)` : ''}
                      {detail.reelsLog.app ? ` • ${detail.reelsLog.app}` : ''}
                    </div>
                    {detail.reelsLog.reason && <div>Reason: {detail.reelsLog.reason}</div>}
                  </div>
                )}
                <ReelsAppReasonFields
                  app={reelsApp}
                  reason={reelsReason}
                  onChangeApp={setReelsApp}
                  onChangeReason={setReelsReason}
                  compact
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold">Other Wasted Time (minutes)</label>
                <input
                  type="number"
                  min={0}
                  value={wastedMins}
                  onChange={(e) => setWastedMins(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
                />
              </div>
            </div>

            {/* LeetCode Questions Solved & Submissions */}
            <div className="subtle-box p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold" style={{ color: 'var(--teal)' }}>
                  LeetCode Log (Streak counts if Solved ≥ 1 OR Submissions ≥ 1)
                </span>
                <span className="text-[11px] font-semibold" style={{ color: (Number(lcSolved) >= 1 || Number(lcSubs) >= 1) ? 'var(--rising)' : 'var(--text-muted)' }}>
                  {(Number(lcSolved) >= 1 || Number(lcSubs) >= 1) ? 'Streak Qualified ✓' : 'Not counted yet'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="text-xs flex items-center gap-1.5">
                  <span>Solved:</span>
                  <input
                    type="number"
                    min={0}
                    value={lcSolved}
                    onChange={(e) => setLcSolved(e.target.value)}
                    className="w-20 px-2.5 py-1.5 rounded-xl border text-xs outline-none"
                    style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
                  />
                </label>
                <label className="text-xs flex items-center gap-1.5">
                  <span>Submissions:</span>
                  <input
                    type="number"
                    min={0}
                    value={lcSubs}
                    onChange={(e) => setLcSubs(e.target.value)}
                    className="w-20 px-2.5 py-1.5 rounded-xl border text-xs outline-none"
                    style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
                  />
                </label>
                <button
                  type="button"
                  onClick={saveLeetCodeForDate}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
                  style={{ backgroundColor: 'var(--teal)' }}
                >
                  Save LeetCode
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold">Daily Reflection / What You Did</label>
              <textarea
                rows={3}
                value={dayNotes}
                onChange={(e) => setDayNotes(e.target.value)}
                placeholder="Write anything about how this day went, topics covered, or mistakes to fix..."
                className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
              />
              <div className="flex justify-end">
                <button
                  onClick={saveDayNotesAndWasted}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  Save Day Log & Notes
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <HonestyModal
        open={honestyOpen}
        summaryText={`Logging ${focusHours}h on ${date}`}
        quote={honestyQuote}
        onCancel={() => setHonestyOpen(false)}
        onConfirm={confirmAndSaveFocus}
      />
    </div>
  );
};
