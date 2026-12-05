import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { apiFetch } from '../utils/api';
import type { Category, Habit } from '../types';

interface HabitModalProps {
  open: boolean;
  habit: Habit | null;
  categories: Category[];
  onClose: () => void;
  onSaved: () => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const HabitModal: React.FC<HabitModalProps> = ({ open, habit, categories, onClose, onSaved }) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [streakMode, setStreakMode] = useState<'lifelong' | 'specific'>('lifelong');
  const [targetDays, setTargetDays] = useState('30');
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([]);
  const [reminderTime, setReminderTime] = useState('');
  const [color, setColor] = useState('#4F7D6E');

  useEffect(() => {
    if (!open) return;
    if (habit) {
      setTitle(habit.title);
      setDescription(habit.description);
      setCategoryId(habit.category_id ? String(habit.category_id) : '');
      setStreakMode(habit.streak_mode);
      setTargetDays(String(habit.target_days || 30));
      setDaysOfWeek(habit.days_of_week || []);
      setReminderTime(habit.reminder_time || '');
      setColor(habit.color || '#4F7D6E');
    } else {
      setTitle('');
      setDescription('');
      setCategoryId(categories[0] ? String(categories[0].id) : '');
      setStreakMode('lifelong');
      setTargetDays('30');
      setDaysOfWeek([]);
      setReminderTime('08:00');
      setColor('#4F7D6E');
    }
  }, [open, habit]);

  if (!open) return null;

  const toggleDow = (d: number) => {
    setDaysOfWeek((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const payload = {
      title: title.trim(),
      description,
      category_id: categoryId ? Number(categoryId) : null,
      streak_mode: streakMode,
      target_days: streakMode === 'specific' ? Number(targetDays) || 30 : null,
      days_of_week: daysOfWeek,
      reminder_time: reminderTime,
      color,
    };
    if (habit) {
      await apiFetch(`/api/habits/${habit.id}`, { method: 'PUT', body: JSON.stringify(payload) });
    } else {
      await apiFetch('/api/habits', { method: 'POST', body: JSON.stringify(payload) });
    }
    onSaved();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs">
      <form onSubmit={handleSubmit} className="card modal-pop w-full max-w-md p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">{habit ? 'Edit Habit' : 'Create Custom Habit'}</h2>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg cursor-pointer" style={{ color: 'var(--text-muted)' }}>
            <X className="w-4 h-4" />
          </button>
        </div>

        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Habit name (e.g. Morning Polity Revision)"
          className="w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none"
          style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
        />

        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Short description"
          className="w-full px-3.5 py-2 rounded-xl border text-xs outline-none"
          style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
        />

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>Streak Mode</label>
            <select
              value={streakMode}
              onChange={(e) => setStreakMode(e.target.value as any)}
              className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
            >
              <option value="lifelong">Lifelong Streak</option>
              <option value="specific">Specific-Day Target</option>
            </select>
          </div>
          {streakMode === 'specific' ? (
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>Target Days</label>
              <input
                type="number"
                min={1}
                value={targetDays}
                onChange={(e) => setTargetDays(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>Reminder (IST)</label>
              <input
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
              />
            </div>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-muted)' }}>
            Schedule Days (leave empty for Everyday)
          </label>
          <div className="flex flex-wrap gap-1.5">
            {WEEKDAYS.map((day, idx) => {
              const active = daysOfWeek.includes(idx);
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => toggleDow(idx)}
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'var(--bg-subtle)',
                    color: active ? '#fff' : 'var(--text-muted)',
                    borderColor: 'var(--border-soft)',
                  }}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="w-9 h-9 rounded-lg cursor-pointer border-0" />
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-xs font-semibold border cursor-pointer" style={{ borderColor: 'var(--border-soft)', color: 'var(--text-muted)' }}>
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer" style={{ backgroundColor: 'var(--accent)' }}>
              Save Habit
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
