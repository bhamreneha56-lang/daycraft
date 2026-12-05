import React, { useEffect, useState } from 'react';
import { Clock, Edit3, Pause, Play, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import type { DashboardBundle, FocusLog } from '../types';
import { apiFetch } from '../utils/api';
import { HonestyModal } from '../components/HonestyModal';

interface FocusViewProps {
  bundle: DashboardBundle;
  onRefresh: () => void;
}

export const FocusView: React.FC<FocusViewProps> = ({ bundle, onRefresh }) => {
  const { analytics, categories, focusLogs, settings } = bundle;
  const todayIST = analytics.todayIST;
  const catMap = new Map(categories.map((c) => [c.id, c]));

  // Live Timer
  const [timerMode, setTimerMode] = useState<'stopwatch' | 'pomodoro'>('stopwatch');
  const [running, setRunning] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [timerCatId, setTimerCatId] = useState<string>(categories[0] ? String(categories[0].id) : '');
  const [timerNotes, setTimerNotes] = useState('');

  // Manual Past/Today Focus Logger
  const [logDate, setLogDate] = useState(todayIST);
  const [logCatId, setLogCatId] = useState<string>(categories[0] ? String(categories[0].id) : 'manual_work');
  const [manualLabel, setManualLabel] = useState('');
  const [saveAsCategory, setSaveAsCategory] = useState(true);
  const [logHours, setLogHours] = useState('2');
  const [logWastedMins, setLogWastedMins] = useState('0');
  const [logNotes, setLogNotes] = useState('');

  // Edit existing log
  const [editingLog, setEditingLog] = useState<FocusLog | null>(null);
  const [honestyPending, setHonestyPending] = useState<null | {
    summary: string;
    payload: Record<string, any>;
    isTimer?: boolean;
  }>(null);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  const formatTimer = (totalSec: number) => {
    const displaySec = timerMode === 'pomodoro' ? Math.max(0, 50 * 60 - totalSec) : totalSec;
    const h = Math.floor(displaySec / 3600);
    const m = Math.floor((displaySec % 3600) / 60);
    const s = displaySec % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const requestSaveTimer = () => {
    const mins = Math.max(1, Math.round(seconds / 60));
    const catName = timerCatId === 'manual_work' ? 'Manual Work' : (catMap.get(Number(timerCatId))?.name || 'General');
    setHonestyPending({
      summary: `Saving ${(mins / 60).toFixed(2)}h (${mins}m) of live timer focus in ${catName}`,
      payload: {
        date: todayIST,
        category_id: timerCatId === 'manual_work' ? 'manual_work' : (timerCatId ? Number(timerCatId) : null),
        minutes: mins,
        notes: timerNotes,
        source: 'timer',
        honesty_confirmed: true,
      },
      isTimer: true,
    });
  };

  const requestSaveManual = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Math.round((Number(logHours) || 0) * 60);
    const wasted = Math.round(Number(logWastedMins) || 0);
    const isManualEntry = logCatId === 'manual_work' || catMap.get(Number(logCatId))?.name.toLowerCase() === 'manual work';
    const catName = isManualEntry
      ? (manualLabel.trim() ? `Manual Work: ${manualLabel.trim()}` : 'Manual Work')
      : (catMap.get(Number(logCatId))?.name || 'General');
    setHonestyPending({
      summary: `Logging ${(mins / 60).toFixed(2)}h focus (${catName}) on ${logDate}`,
      payload: {
        date: logDate,
        category_id: isManualEntry ? 'manual_work' : (logCatId ? Number(logCatId) : null),
        manual_work_label: manualLabel.trim(),
        save_as_category: saveAsCategory,
        minutes: mins,
        wasted_minutes: wasted,
        notes: logNotes,
        source: 'manual',
        honesty_confirmed: true,
      },
    });
  };

  const confirmAndCommit = async () => {
    if (!honestyPending) return;
    await apiFetch('/api/focus', {
      method: 'POST',
      body: JSON.stringify(honestyPending.payload),
    });
    if (honestyPending.isTimer) {
      setRunning(false);
      setSeconds(0);
      setTimerNotes('');
    } else {
      setLogNotes('');
      setManualLabel('');
      setLogWastedMins('0');
    }
    setHonestyPending(null);
    onRefresh();
  };

  const saveEditLog = async () => {
    if (!editingLog) return;
    await apiFetch(`/api/focus/${editingLog.id}`, {
      method: 'PUT',
      body: JSON.stringify(editingLog),
    });
    setEditingLog(null);
    onRefresh();
  };

  const deleteLog = async (id: number) => {
    await apiFetch(`/api/focus/${id}`, { method: 'DELETE' });
    onRefresh();
  };

  return (
    <div className="space-y-6 pb-24 animate-enter">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Live Focus Timer */}
        <div className="card p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold flex items-center gap-2">
                <Clock className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                <span>Live Focus Session</span>
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Track deep work in real time for UPSC, LeetCode, or Placement Prep.
              </p>
            </div>
            <div className="flex gap-1 p-1 rounded-xl" style={{ backgroundColor: 'var(--bg-subtle)' }}>
              {(['stopwatch', 'pomodoro'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => {
                    setRunning(false);
                    setSeconds(0);
                    setTimerMode(m);
                  }}
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold capitalize cursor-pointer"
                  style={{ backgroundColor: timerMode === m ? 'var(--bg-card)' : 'transparent' }}
                >
                  {m === 'pomodoro' ? '50m Deep' : 'Stopwatch'}
                </button>
              ))}
            </div>
          </div>

          <div
            className={`subtle-box py-8 text-center transition-all ${running ? 'breathe-ring' : ''}`}
            style={{
              background: running
                ? 'linear-gradient(135deg, var(--teal-soft), var(--accent-soft))'
                : 'var(--bg-subtle)',
            }}
          >
            <div className="text-5xl font-mono font-extrabold tracking-tight">{formatTimer(seconds)}</div>
            <div className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>
              Today total: <strong>{analytics.today.focusHours}h</strong> / {settings.ideal_focus_hours}h ideal
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={timerCatId}
              onChange={(e) => setTimerCatId(e.target.value)}
              className="px-3 py-2 rounded-xl border text-xs outline-none"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
              {!categories.some((c) => c.name.toLowerCase() === 'manual work') && (
                <option value="manual_work">Manual Work</option>
              )}
            </select>
            <input
              type="text"
              value={timerNotes}
              onChange={(e) => setTimerNotes(e.target.value)}
              placeholder="Session topic / target..."
              className="px-3 py-2 rounded-xl border text-xs outline-none"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => setRunning((r) => !r)}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
              style={{ backgroundColor: running ? 'var(--amber)' : 'var(--accent)' }}
            >
              {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{running ? 'Pause' : 'Start Focus'}</span>
            </button>

            <button
              onClick={() => {
                setRunning(false);
                setSeconds(0);
              }}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer"
              style={{ borderColor: 'var(--border-soft)' }}
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>

            {seconds >= 60 && (
              <button
                onClick={requestSaveTimer}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--rising)' }}
              >
                <Save className="w-3.5 h-3.5" /> Save Session
              </button>
            )}
          </div>
        </div>

        {/* Manual Focus Logger (Today or Previous Days) */}
        <form onSubmit={requestSaveManual} className="card p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold flex items-center gap-2">
              <Plus className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              <span>Manual Focus & Past-Day Logger</span>
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Add or divide hours for today or any previous date. Requires honesty confirmation.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>Date (IST)</label>
              <input
                type="date"
                value={logDate}
                onChange={(e) => setLogDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>Category / Division</label>
                <button
                  type="button"
                  onClick={() => setLogCatId('manual_work')}
                  className="text-[11px] font-semibold cursor-pointer"
                  style={{ color: 'var(--accent)' }}
                >
                  + Enter Manual Work
                </button>
              </div>
              <select
                value={logCatId}
                onChange={(e) => setLogCatId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
                <option value="manual_work">+ Enter Custom Manual Work</option>
              </select>
            </div>

            {(logCatId === 'manual_work' || catMap.get(Number(logCatId))?.name.toLowerCase() === 'manual work') && (
              <div className="sm:col-span-2 space-y-2">
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                    Enter Manual Work
                  </label>
                  <input
                    type="text"
                    value={manualLabel}
                    onChange={(e) => setManualLabel(e.target.value)}
                    placeholder="Type what you worked on (e.g. Lab Assignment, Resume Update, Reading)"
                    className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
                    style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
                  />
                </div>
                <label className="flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--text-muted)' }}>
                  <input
                    type="checkbox"
                    checked={saveAsCategory}
                    onChange={(e) => setSaveAsCategory(e.target.checked)}
                  />
                  <span>Save this work name as a trackable category in Division</span>
                </label>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>Focused Hours</label>
              <input
                type="number"
                step="0.25"
                min="0"
                value={logHours}
                onChange={(e) => setLogHours(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>Time Wasted (minutes)</label>
              <input
                type="number"
                min="0"
                value={logWastedMins}
                onChange={(e) => setLogWastedMins(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>What did you do?</label>
            <textarea
              rows={2}
              value={logNotes}
              onChange={(e) => setLogNotes(e.target.value)}
              placeholder="e.g. Modern History Spectrum Ch 5-7, 3 Tree problems on LeetCode"
              className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-95"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            Log Focus Hours (With Honesty Check)
          </button>
        </form>
      </div>

      {/* Editable Focus History */}
      <div className="card p-5 space-y-3">
        <h3 className="text-base font-bold">Stored Focus History (Editable Anytime)</h3>
        {focusLogs.length === 0 ? (
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>No focus logs recorded yet.</p>
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
            {focusLogs.map((fl) => {
              const cat = fl.category_id ? catMap.get(fl.category_id) : undefined;
              const isEditing = editingLog?.id === fl.id;
              return (
                <div key={fl.id} className="subtle-box p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  {isEditing ? (
                    <div className="flex flex-wrap items-center gap-2 w-full">
                      <input
                        type="date"
                        value={editingLog.date}
                        onChange={(e) => setEditingLog({ ...editingLog, date: e.target.value })}
                        className="px-2 py-1 rounded border text-xs"
                      />
                      <input
                        type="number"
                        value={editingLog.minutes}
                        onChange={(e) => setEditingLog({ ...editingLog, minutes: Number(e.target.value) })}
                        className="w-20 px-2 py-1 rounded border text-xs"
                      />
                      <span style={{ color: 'var(--text-muted)' }}>min</span>
                      <input
                        type="text"
                        value={editingLog.notes}
                        onChange={(e) => setEditingLog({ ...editingLog, notes: e.target.value })}
                        className="flex-1 px-2 py-1 rounded border text-xs"
                      />
                      <button onClick={saveEditLog} className="px-3 py-1 rounded bg-emerald-700 text-white font-semibold cursor-pointer">Save</button>
                      <button onClick={() => setEditingLog(null)} className="px-2 py-1 rounded border cursor-pointer">Cancel</button>
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0">
                        <span className="font-mono font-semibold">{fl.date}</span>
                        <span className="mx-2 font-bold">{(fl.minutes / 60).toFixed(2)}h</span>
                        <span className="font-semibold" style={{ color: cat?.color || 'var(--accent)' }}>
                          {cat?.name || 'General'}
                        </span>
                        {fl.wasted_minutes > 0 && (
                          <span className="ml-2" style={{ color: 'var(--falling)' }}>({fl.wasted_minutes}m wasted)</span>
                        )}
                        {fl.notes && <span style={{ color: 'var(--text-muted)' }}> — {fl.notes}</span>}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button onClick={() => setEditingLog(fl)} className="p-1 cursor-pointer" style={{ color: 'var(--text-muted)' }}>
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => deleteLog(fl.id)} className="p-1 cursor-pointer" style={{ color: 'var(--falling)' }}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <HonestyModal
        open={Boolean(honestyPending)}
        summaryText={honestyPending?.summary || ''}
        quote={settings.honesty_quote}
        onCancel={() => setHonestyPending(null)}
        onConfirm={confirmAndCommit}
      />
    </div>
  );
};
