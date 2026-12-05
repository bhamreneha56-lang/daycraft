import React, { useEffect, useMemo, useState } from 'react';
import { Clapperboard, Flame, SkipForward, X } from 'lucide-react';
import { apiFetch } from '../utils/api';
import type { ReelsLog } from '../types';
import { ReelsAppReasonFields } from './ReelsAppReasonFields';

interface ReelsPromptModalProps {
  open: boolean;
  date: string;
  limitMinutes: number;
  currentStreak: number;
  reelsLogs?: ReelsLog[];
  onClose: () => void;
  onSaved: () => void;
}

export const ReelsPromptModal: React.FC<ReelsPromptModalProps> = ({
  open,
  date,
  limitMinutes,
  currentStreak,
  reelsLogs = [],
  onClose,
  onSaved,
}) => {
  const [selectedDate, setSelectedDate] = useState(date);
  const [minutes, setMinutes] = useState('0');
  const [app, setApp] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const logsByDate = useMemo(() => new Map(reelsLogs.map((r) => [r.date, r])), [reelsLogs]);

  useEffect(() => {
    if (open) {
      setSelectedDate(date);
    }
  }, [open, date]);

  useEffect(() => {
    if (!open) return;
    const existing = logsByDate.get(selectedDate);
    setMinutes(
      existing?.minutes_watched !== null && existing?.minutes_watched !== undefined
        ? String(existing.minutes_watched)
        : '0'
    );
    setApp(existing?.app || '');
    setReason(existing?.reason || '');
  }, [open, selectedDate, logsByDate]);

  if (!open) return null;

  const existingForDay = logsByDate.get(selectedDate);

  const submit = async (mode: 'submit' | 'skip') => {
    setSaving(true);
    try {
      await apiFetch('/api/reels', {
        method: 'POST',
        body: JSON.stringify(
          mode === 'skip'
            ? { date: selectedDate, status: 'skipped', app, reason }
            : { date: selectedDate, minutes_watched: Number(minutes) || 0, app, reason }
        ),
      });
      onSaved();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs">
      <div className="card modal-pop w-full max-w-md max-h-[90vh] overflow-y-auto p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <Clapperboard className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold">Reels / Shorts Check-In</h3>
              <p className="text-xs flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                <Flame className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                <span>Current Reels Streak: {currentStreak}d • Limit: &lt;{limitMinutes} min</span>
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg cursor-pointer" style={{ color: 'var(--text-muted)' }}>
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex-1">
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
              Date (Edit Today or Any Previous Day)
            </label>
            <input
              type="date"
              max={date}
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value || date)}
              className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
            />
          </div>
          {existingForDay && (
            <div className="pt-5">
              <span
                className="px-2.5 py-1 rounded-full text-[11px] font-bold uppercase"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  color:
                    existingForDay.status === 'kept'
                      ? 'var(--rising)'
                      : existingForDay.status === 'broken'
                      ? 'var(--falling)'
                      : 'var(--amber)',
                }}
              >
                {existingForDay.status}
              </span>
            </div>
          )}
        </div>

        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          Watching under <strong>{limitMinutes} minutes</strong> keeps your Reels Streak alive.
        </p>

        <div className="space-y-3">
          <div className="flex items-center gap-2">
            {[0, 5, 9, 15, 30].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setMinutes(String(preset))}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer"
                style={{
                  borderColor: Number(minutes) === preset ? 'var(--accent)' : 'var(--border-soft)',
                  backgroundColor: Number(minutes) === preset ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                  color: Number(minutes) === preset ? 'var(--accent)' : 'var(--text-main)',
                }}
              >
                {preset}m
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
              Exact Minutes Watched
            </label>
            <input
              type="number"
              min={0}
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border text-sm outline-none"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
            />
          </div>

          <ReelsAppReasonFields
            app={app}
            reason={reason}
            onChangeApp={setApp}
            onChangeReason={setReason}
          />
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            disabled={saving}
            onClick={() => submit('skip')}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
            style={{ borderColor: 'var(--border-soft)', color: 'var(--text-muted)' }}
          >
            <SkipForward className="w-3.5 h-3.5" />
            <span>Skip Day</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => submit('submit')}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-95"
            style={{ backgroundColor: Number(minutes) < limitMinutes ? 'var(--rising)' : 'var(--falling)' }}
          >
            {Number(minutes) < limitMinutes ? 'Save & Keep Streak' : 'Log & Reset Streak'}
          </button>
        </div>
      </div>
    </div>
  );
};
