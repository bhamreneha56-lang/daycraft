import React, { useEffect, useState } from 'react';
import { Link2, Paperclip, Plus, Trash2, X } from 'lucide-react';
import { apiFetch } from '../utils/api';
import { getISTDateString } from '../utils/ist';
import type { Category, Subtask, Task, TaskAttachment, TaskLink } from '../types';

interface TaskModalProps {
  open: boolean;
  task: Task | null;
  defaultDate?: string;
  categories: Category[];
  onClose: () => void;
  onSaved: () => void;
}

export const TaskModal: React.FC<TaskModalProps> = ({
  open,
  task,
  defaultDate,
  categories,
  onClose,
  onSaved,
}) => {
  const today = defaultDate || getISTDateString();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [priority, setPriority] = useState<'High' | 'Medium' | 'Low'>('Medium');
  const [categoryId, setCategoryId] = useState<string>('');
  const [isCustomCategory, setIsCustomCategory] = useState(false);
  const [customCategoryName, setCustomCategoryName] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState(today);
  const [scheduledDate, setScheduledDate] = useState(today);
  const [scheduledTime, setScheduledTime] = useState('');
  const [durationHours, setDurationHours] = useState('1');
  const [recurrence, setRecurrence] = useState<'none' | 'daily' | 'weekly' | 'monthly'>('none');
  const [streakMode, setStreakMode] = useState<'none' | 'lifelong' | 'specific'>('none');
  const [streakTargetDays, setStreakTargetDays] = useState('30');
  const [leetcodeSolved, setLeetcodeSolved] = useState('0');
  const [leetcodeSubmissions, setLeetcodeSubmissions] = useState('0');
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [newSubtask, setNewSubtask] = useState('');
  const [links, setLinks] = useState<TaskLink[]>([]);
  const [newLinkLabel, setNewLinkLabel] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [attachments, setAttachments] = useState<TaskAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (task) {
      setTitle(task.title);
      setDescription(task.description || '');
      setNotes(task.notes || '');
      setPriority(task.priority);
      setCategoryId(task.category_id ? String(task.category_id) : '');
      setIsCustomCategory(false);
      setCustomCategoryName('');
      setTagsText((task.tags || []).join(', '));
      setStartDate(task.start_date || '');
      setDueDate(task.due_date || today);
      setScheduledDate(task.scheduled_date || task.due_date || today);
      setScheduledTime(task.scheduled_time || '');
      setDurationHours(String(Number(((task.duration_minutes || 60) / 60).toFixed(2))));
      setRecurrence(task.recurrence || 'none');
      setStreakMode(task.streak_mode || 'none');
      setStreakTargetDays(String(task.streak_target_days || 30));
      setLeetcodeSolved(String(task.leetcode_solved ?? 0));
      setLeetcodeSubmissions(String(task.leetcode_submissions ?? 0));
      setSubtasks(task.subtasks || []);
      setLinks(task.links || []);
      setAttachments(task.attachments || []);
    } else {
      setTitle('');
      setDescription('');
      setNotes('');
      setPriority('Medium');
      setCategoryId(categories[0] ? String(categories[0].id) : '');
      setIsCustomCategory(false);
      setCustomCategoryName('');
      setTagsText('');
      setStartDate(today);
      setDueDate(today);
      setScheduledDate(today);
      setScheduledTime('');
      setDurationHours('1');
      setRecurrence('none');
      setStreakMode('none');
      setStreakTargetDays('30');
      setLeetcodeSolved('1');
      setLeetcodeSubmissions('1');
      setSubtasks([]);
      setLinks([]);
      setAttachments([]);
    }
  }, [open, task, defaultDate]);

  if (!open) return null;

  const selectedCatObj = categories.find((c) => String(c.id) === categoryId);
  const effectiveCatName = isCustomCategory ? customCategoryName : (selectedCatObj?.name || '');
  const isLeetCodeSelected =
    effectiveCatName.toLowerCase().includes('leetcode') || effectiveCatName.toLowerCase().includes('dsa');

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const uploaded = await apiFetch<TaskAttachment>('/api/upload', { method: 'POST', body: fd });
      setAttachments((prev) => [...prev, uploaded]);
    } finally {
      setUploading(false);
    }
  };

  const handleAddSubtask = () => {
    if (!newSubtask.trim()) return;
    setSubtasks((prev) => [...prev, { title: newSubtask.trim(), completed: false }]);
    setNewSubtask('');
  };

  const handleAddLink = () => {
    if (!newLinkUrl.trim()) return;
    setLinks((prev) => [
      ...prev,
      { label: newLinkLabel.trim() || newLinkUrl.trim(), url: newLinkUrl.trim() },
    ]);
    setNewLinkLabel('');
    setNewLinkUrl('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        description,
        notes,
        priority,
        category_id: !isCustomCategory && categoryId ? Number(categoryId) : null,
        custom_category_name: isCustomCategory ? customCategoryName.trim() : '',
        tags: tagsText.split(',').map((t) => t.trim()).filter(Boolean),
        start_date: startDate,
        due_date: dueDate,
        scheduled_date: scheduledDate || dueDate,
        scheduled_time: scheduledTime,
        duration_minutes: Math.max(15, Math.round((Number(durationHours) || 1) * 60)),
        recurrence,
        streak_mode: streakMode,
        streak_target_days: streakMode === 'specific' ? Number(streakTargetDays) || 30 : null,
        leetcode_solved: isLeetCodeSelected ? Math.max(0, Number(leetcodeSolved) || 0) : 0,
        leetcode_submissions: isLeetCodeSelected ? Math.max(0, Number(leetcodeSubmissions) || 0) : 0,
        subtasks,
        links,
        attachments,
      };
      if (task) {
        await apiFetch(`/api/tasks/${task.id}`, { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        await apiFetch('/api/tasks', { method: 'POST', body: JSON.stringify(payload) });
      }
      onSaved();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs">
      <form onSubmit={handleSubmit} className="card modal-pop w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">{task ? 'Edit Task' : 'Create New Task'}</h2>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg cursor-pointer" style={{ color: 'var(--text-muted)' }}>
            <X className="w-4 h-4" />
          </button>
        </div>

        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Task title (e.g. Solve 2 DP problems on LeetCode / Polity Ch 12)"
          className="w-full px-3.5 py-2.5 rounded-xl border text-sm font-medium outline-none"
          style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>Category / Goal</label>
              <button
                type="button"
                onClick={() => {
                  setIsCustomCategory((v) => !v);
                  if (!isCustomCategory) setCustomCategoryName('');
                }}
                className="text-[11px] font-semibold cursor-pointer"
                style={{ color: 'var(--accent)' }}
              >
                {isCustomCategory ? 'Choose from list' : '+ Type manually'}
              </button>
            </div>
            {isCustomCategory ? (
              <input
                type="text"
                autoFocus
                value={customCategoryName}
                onChange={(e) => setCustomCategoryName(e.target.value)}
                placeholder="Type category or goal name..."
                className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--accent)', color: 'var(--text-main)' }}
              />
            ) : (
              <select
                value={categoryId}
                onChange={(e) => {
                  if (e.target.value === '__custom__') {
                    setIsCustomCategory(true);
                    setCustomCategoryName('');
                  } else {
                    setCategoryId(e.target.value);
                  }
                }}
                className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
              >
                <option value="">General</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
                <option value="__custom__">+ Type Custom Category...</option>
              </select>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as any)}
              className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
            >
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>Tags (comma separated)</label>
            <input
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="UPSC, Prelims, DSA"
              className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
            />
          </div>
        </div>

        {isLeetCodeSelected && (
          <div className="subtle-box p-3.5 space-y-2 border" style={{ borderColor: 'var(--teal)' }}>
            <div className="flex flex-wrap items-center justify-between gap-1">
              <span className="text-xs font-bold" style={{ color: 'var(--teal)' }}>
                LeetCode Progress & Streak Rule
              </span>
              <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Streak counts if Questions Solved ≥ 1 OR Submissions ≥ 1
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                  Questions Solved
                </label>
                <input
                  type="number"
                  min={0}
                  value={leetcodeSolved}
                  onChange={(e) => setLeetcodeSolved(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
                  style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                  No. of Submissions
                </label>
                <input
                  type="number"
                  min={0}
                  value={leetcodeSubmissions}
                  onChange={(e) => setLeetcodeSubmissions(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
                  style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Dates & Scheduling */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-2.5 py-2 rounded-xl border text-xs outline-none"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>Due Date</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => {
                setDueDate(e.target.value);
                if (!scheduledDate) setScheduledDate(e.target.value);
              }}
              className="w-full px-2.5 py-2 rounded-xl border text-xs outline-none"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>Time (IST)</label>
            <input
              type="time"
              value={scheduledTime}
              onChange={(e) => setScheduledTime(e.target.value)}
              className="w-full px-2.5 py-2 rounded-xl border text-xs outline-none"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>Duration (hrs)</label>
            <input
              type="number"
              min={0.25}
              step={0.25}
              value={durationHours}
              onChange={(e) => setDurationHours(e.target.value)}
              className="w-full px-2.5 py-2 rounded-xl border text-xs outline-none"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
            />
          </div>
        </div>

        {/* Recurrence & Streak Type */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>Recurrence</label>
            <select
              value={recurrence}
              onChange={(e) => setRecurrence(e.target.value as any)}
              className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
            >
              <option value="none">One-time</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>Task Streak Type</label>
            <select
              value={streakMode}
              onChange={(e) => setStreakMode(e.target.value as any)}
              className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
            >
              <option value="none">No separate task streak</option>
              <option value="lifelong">Lifelong Streak</option>
              <option value="specific">Specific-Day Target Streak</option>
            </select>
          </div>
          {streakMode === 'specific' && (
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>Target Days</label>
              <input
                type="number"
                min={1}
                value={streakTargetDays}
                onChange={(e) => setStreakTargetDays(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
              />
            </div>
          )}
        </div>

        {/* Description & Notes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Syllabus topic or goal details..."
              className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Key formulas, approach notes, page numbers..."
              className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
            />
          </div>
        </div>

        {/* Subtasks */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>Subtasks</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={newSubtask}
              onChange={(e) => setNewSubtask(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddSubtask();
                }
              }}
              placeholder="Add a subtask..."
              className="flex-1 px-3 py-1.5 rounded-xl border text-xs outline-none"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
            />
            <button type="button" onClick={handleAddSubtask} className="px-3 py-1.5 rounded-xl text-xs font-semibold text-white cursor-pointer" style={{ backgroundColor: 'var(--accent)' }}>
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          {subtasks.map((s, idx) => (
            <div key={idx} className="subtle-box px-3 py-1.5 flex items-center justify-between text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={s.completed}
                  onChange={() =>
                    setSubtasks((prev) => prev.map((x, i) => (i === idx ? { ...x, completed: !x.completed } : x)))
                  }
                />
                <span className={s.completed ? 'line-through opacity-60' : ''}>{s.title}</span>
              </label>
              <button type="button" onClick={() => setSubtasks((prev) => prev.filter((_, i) => i !== idx))} className="cursor-pointer" style={{ color: 'var(--falling)' }}>
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        {/* Links & Attachments */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t" style={{ borderColor: 'var(--border-soft)' }}>
          <div className="space-y-2">
            <label className="block text-xs font-semibold flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
              <Link2 className="w-3.5 h-3.5" /> Links
            </label>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={newLinkLabel}
                onChange={(e) => setNewLinkLabel(e.target.value)}
                placeholder="Label"
                className="w-24 px-2 py-1.5 rounded-lg border text-xs outline-none"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
              />
              <input
                type="url"
                value={newLinkUrl}
                onChange={(e) => setNewLinkUrl(e.target.value)}
                placeholder="https://leetcode.com/..."
                className="flex-1 px-2 py-1.5 rounded-lg border text-xs outline-none"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
              />
              <button type="button" onClick={handleAddLink} className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer" style={{ backgroundColor: 'var(--accent)' }}>
                +
              </button>
            </div>
            {links.map((l, idx) => (
              <div key={idx} className="text-xs flex items-center justify-between subtle-box px-2.5 py-1">
                <a href={l.url} target="_blank" rel="noreferrer" className="underline truncate" style={{ color: 'var(--accent)' }}>
                  {l.label}
                </a>
                <button type="button" onClick={() => setLinks((p) => p.filter((_, i) => i !== idx))} className="cursor-pointer" style={{ color: 'var(--falling)' }}>
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
              <Paperclip className="w-3.5 h-3.5" /> File Attachments
            </label>
            <input type="file" onChange={handleFileUpload} className="text-xs w-full" />
            {uploading && <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Uploading...</div>}
            {attachments.map((a, idx) => (
              <div key={a.id || idx} className="text-xs flex items-center justify-between subtle-box px-2.5 py-1">
                <a href={a.path} target="_blank" rel="noreferrer" className="underline truncate" style={{ color: 'var(--accent)' }}>
                  {a.name}
                </a>
                <button type="button" onClick={() => setAttachments((p) => p.filter((_, i) => i !== idx))} className="cursor-pointer" style={{ color: 'var(--falling)' }}>
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-xs font-semibold border cursor-pointer" style={{ borderColor: 'var(--border-soft)', color: 'var(--text-muted)' }}>
            Cancel
          </button>
          <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-95" style={{ backgroundColor: 'var(--accent)' }}>
            {saving ? 'Saving...' : task ? 'Save Changes' : 'Create Task'}
          </button>
        </div>
      </form>
    </div>
  );
};
