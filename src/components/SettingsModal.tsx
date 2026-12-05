import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Download, KeyRound, Palette, Plus, Trash2, Upload, User, X } from 'lucide-react';
import { apiFetch, downloadIcsCalendar } from '../utils/api';
import type { Category, Settings } from '../types';
import { PasswordInput } from './PasswordInput';
import {
  PALETTE_PRESETS,
  applyPaletteToDocument,
  generateSimilarSwatches,
  type CustomPaletteConfig,
} from '../utils/palettes';

interface SettingsModalProps {
  open: boolean;
  settings: Settings;
  categories: Category[];
  username: string;
  onClose: () => void;
  onSaved: () => void;
  onUsernameUpdated: (u: string) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  categories,
  username,
  onClose,
  onSaved,
  onUsernameUpdated,
}) => {
  const [idealHours, setIdealHours] = useState(String(settings.ideal_focus_hours));
  const [ruleMode, setRuleMode] = useState<'OR' | 'AND'>(settings.streak_rule_mode);
  const [taskPct, setTaskPct] = useState(String(settings.streak_task_pct));
  const [focusFloor, setFocusFloor] = useState(String(settings.streak_focus_hours));
  const [considerCore, setConsiderCore] = useState(settings.consider_core_goals);
  const [reelsLimit, setReelsLimit] = useState(String(settings.reels_limit_minutes));
  const [accent, setAccent] = useState(settings.accent_color);
  const [paletteId, setPaletteId] = useState(settings.palette_id || 'twilight');
  const [customBaseHex, setCustomBaseHex] = useState(settings.custom_palette?.baseHex || '#4470AD');
  const [customSecondary, setCustomSecondary] = useState(settings.custom_palette?.secondary || '');
  const [customBgTint, setCustomBgTint] = useState(settings.custom_palette?.bgTint || '');
  const [quote, setQuote] = useState(settings.honesty_quote);
  const [icsFeedUrl, setIcsFeedUrl] = useState(settings.ics_feed_url || '');

  // New category
  const [newCatName, setNewCatName] = useState('');
  const [newCatHours, setNewCatHours] = useState('1.5');
  const [newCatColor, setNewCatColor] = useState('#4F7D6E');

  // Profile & Credentials
  const [curPw, setCurPw] = useState('');
  const [nextUser, setNextUser] = useState(username);
  const [nextPw, setNextPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [forgotPwMode, setForgotPwMode] = useState(false);
  const [savingName, setSavingName] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (open) {
      setNextUser(username);
      setForgotPwMode(false);
      setProfileFeedback(null);
      setMsg('');
    }
  }, [open, username]);

  if (!open) return null;

  const buildCustomCfg = (
    baseHex = customBaseHex,
    secondary = customSecondary,
    bgTint = customBgTint
  ): CustomPaletteConfig => ({
    baseHex,
    primary: baseHex,
    secondary: secondary || undefined,
    bgTint: bgTint || undefined,
  });

  const selectPresetPalette = (id: string) => {
    const preset = PALETTE_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    setPaletteId(id);
    setAccent(preset.light.accent);
    applyPaletteToDocument(settings.theme, id, null, preset.light.accent);
  };

  const updateCustomPalette = (nextBase: string, nextSec = customSecondary, nextBg = customBgTint) => {
    setPaletteId('custom');
    setCustomBaseHex(nextBase);
    setCustomSecondary(nextSec);
    setCustomBgTint(nextBg);
    setAccent(nextBase);
    applyPaletteToDocument(settings.theme, 'custom', buildCustomCfg(nextBase, nextSec, nextBg));
  };

  const saveSettings = async () => {
    await apiFetch('/api/settings', {
      method: 'PUT',
      body: JSON.stringify({
        ideal_focus_hours: Number(idealHours) || 8,
        streak_rule_mode: ruleMode,
        streak_task_pct: Number(taskPct) || 60,
        streak_focus_hours: Number(focusFloor) || 6,
        consider_core_goals: considerCore,
        reels_limit_minutes: Number(reelsLimit) || 10,
        accent_color: accent,
        palette_id: paletteId,
        custom_palette: paletteId === 'custom' ? buildCustomCfg() : {},
        honesty_quote: quote,
        ics_feed_url: icsFeedUrl,
      }),
    });
    setMsg('Settings & color palette saved!');
    onSaved();
  };

  const addCategory = async () => {
    if (!newCatName.trim()) return;
    await apiFetch('/api/categories', {
      method: 'POST',
      body: JSON.stringify({
        name: newCatName.trim(),
        target_hours_daily: Number(newCatHours) || 1,
        color: newCatColor,
        is_core: false,
        has_separate_streak: true,
      }),
    });
    setNewCatName('');
    onSaved();
  };

  const moveCategory = async (idx: number, dir: -1 | 1) => {
    const next = [...categories];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    await apiFetch('/api/categories/reorder', {
      method: 'PUT',
      body: JSON.stringify({ orderedIds: next.map((c) => c.id) }),
    });
    onSaved();
  };

  const deleteCategory = async (id: number) => {
    await apiFetch(`/api/categories/${id}`, { method: 'DELETE' });
    onSaved();
  };

  const updateName = async () => {
    const clean = nextUser.trim();
    if (clean.length < 2) {
      setProfileFeedback({ type: 'error', text: 'Name must be at least 2 characters.' });
      return;
    }
    setSavingName(true);
    setProfileFeedback(null);
    try {
      const r = await apiFetch<{ username: string }>('/api/auth/change-credentials', {
        method: 'POST',
        body: JSON.stringify({ newUsername: clean }),
      });
      onUsernameUpdated(r.username);
      setProfileFeedback({ type: 'success', text: `Profile name updated to "${r.username}"!` });
    } catch (e: any) {
      setProfileFeedback({ type: 'error', text: e.message || 'Failed to update name.' });
    } finally {
      setSavingName(false);
    }
  };

  const updatePassword = async () => {
    if (!forgotPwMode && !curPw) {
      setProfileFeedback({ type: 'error', text: 'Please enter your current password.' });
      return;
    }
    if (nextPw.length < 4) {
      setProfileFeedback({ type: 'error', text: 'New password must be at least 4 characters.' });
      return;
    }
    if (nextPw !== confirmPw) {
      setProfileFeedback({ type: 'error', text: 'New password and confirm password do not match.' });
      return;
    }
    setSavingPw(true);
    setProfileFeedback(null);
    try {
      await apiFetch<{ username: string }>('/api/auth/change-credentials', {
        method: 'POST',
        body: JSON.stringify(
          forgotPwMode
            ? { forgotDirect: true, newPassword: nextPw }
            : { currentPassword: curPw, newPassword: nextPw }
        ),
      });
      setCurPw('');
      setNextPw('');
      setConfirmPw('');
      setForgotPwMode(false);
      setProfileFeedback({ type: 'success', text: 'Password updated successfully!' });
    } catch (e: any) {
      setProfileFeedback({ type: 'error', text: e.message || 'Failed to update password.' });
    } finally {
      setSavingPw(false);
    }
  };

  const handleIcsUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = await apiFetch<{ imported: number }>('/api/calendar/import-ics', {
      method: 'POST',
      body: JSON.stringify({ icsContent: text }),
    });
    setMsg(`Imported ${res.imported} calendar events!`);
    onSaved();
  };

  const syncIcsFeed = async () => {
    if (!icsFeedUrl.trim()) return;
    try {
      const res = await apiFetch<{ imported: number }>('/api/calendar/import-ics', {
        method: 'POST',
        body: JSON.stringify({ feedUrl: icsFeedUrl.trim() }),
      });
      setMsg(`Synced ${res.imported} new events from ICS feed.`);
      onSaved();
    } catch (e: any) {
      setMsg(e.message);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs">
      <div className="card modal-pop w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold">Customize Rules, Priorities & Account</h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              All calculations run in IST (Asia/Kolkata).
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg cursor-pointer" style={{ color: 'var(--text-muted)' }}>
            <X className="w-4 h-4" />
          </button>
        </div>

        {msg && (
          <div className="px-3.5 py-2 rounded-xl text-xs font-semibold" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}>
            {msg}
          </div>
        )}

        {/* Profile: Change Name & Change Password */}
        <section className="subtle-box p-4 space-y-4">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-extrabold text-white shrink-0"
              style={{ background: 'linear-gradient(135deg, var(--accent), var(--teal))' }}
            >
              {(username || 'U').slice(0, 1).toUpperCase()}
            </div>
            <div>
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                <User className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                <span>Profile</span>
              </h3>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Signed in as <strong>{username}</strong> • Change your name or password anytime
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
              Change Name / Username
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={nextUser}
                onChange={(e) => setNextUser(e.target.value)}
                placeholder="Your name / username"
                className="flex-1 min-w-[160px] px-3 py-2 rounded-xl border text-xs outline-none"
                style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
              />
              <button
                type="button"
                disabled={savingName}
                onClick={updateName}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-95 disabled:opacity-60"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                {savingName ? 'Saving...' : 'Change Name'}
              </button>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border-soft)' }}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                <KeyRound className="w-3.5 h-3.5" />
                <span>{forgotPwMode ? 'Set New Password Directly' : 'Change Password'}</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  setForgotPwMode((v) => !v);
                  setProfileFeedback(null);
                }}
                className="text-[11px] font-semibold underline cursor-pointer"
                style={{ color: 'var(--accent)' }}
              >
                {forgotPwMode ? 'Use current password instead' : 'Forgot current password?'}
              </button>
            </div>
            <div className={`grid grid-cols-1 ${forgotPwMode ? 'sm:grid-cols-2' : 'sm:grid-cols-3'} gap-2`}>
              {!forgotPwMode && (
                <PasswordInput
                  value={curPw}
                  onChange={setCurPw}
                  placeholder="Current password"
                  inputStyle={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
                />
              )}
              <PasswordInput
                value={nextPw}
                onChange={setNextPw}
                placeholder="New password"
                inputStyle={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
              />
              <PasswordInput
                value={confirmPw}
                onChange={setConfirmPw}
                placeholder="Confirm new password"
                inputStyle={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
              />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={savingPw}
                onClick={updatePassword}
                className="px-4 py-2 rounded-xl text-xs font-semibold border cursor-pointer disabled:opacity-60"
                style={{ borderColor: 'var(--border-soft)', backgroundColor: 'var(--bg-card)', color: 'var(--text-main)' }}
              >
                {savingPw ? 'Updating...' : forgotPwMode ? 'Set New Password' : 'Change Password'}
              </button>
              {profileFeedback && (
                <span
                  className="text-xs font-semibold px-2.5 py-1 rounded-lg"
                  style={{
                    backgroundColor:
                      profileFeedback.type === 'success' ? 'rgba(95, 168, 90, 0.14)' : 'rgba(222, 117, 104, 0.15)',
                    color: profileFeedback.type === 'success' ? 'var(--rising)' : 'var(--falling)',
                  }}
                >
                  {profileFeedback.text}
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Streak & Benchmark Formula */}
        <section className="space-y-3">
          <h3 className="text-sm font-bold">1. Streak Formula & Ideal Benchmark</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                Ideal Focus Hours / Day (Rising/Falling Line)
              </label>
              <input
                type="number"
                step="0.5"
                value={idealHours}
                onChange={(e) => setIdealHours(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                Daily Streak Condition Mode
              </label>
              <select
                value={ruleMode}
                onChange={(e) => setRuleMode(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
              >
                <option value="OR">Either Condition (Tasks ≥ {taskPct}% OR Focus ≥ {focusFloor}h)</option>
                <option value="AND">Both Conditions (Tasks ≥ {taskPct}% AND Focus ≥ {focusFloor}h)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                Daily Task Completion Target (%)
              </label>
              <input
                type="number"
                min={10}
                max={100}
                value={taskPct}
                onChange={(e) => setTaskPct(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                Minimum Focus Hours for Streak (h)
              </label>
              <input
                type="number"
                step="0.5"
                value={focusFloor}
                onChange={(e) => setFocusFloor(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                Reels Streak Limit (minutes/day)
              </label>
              <input
                type="number"
                min={1}
                value={reelsLimit}
                onChange={(e) => setReelsLimit(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
              />
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold pt-5 cursor-pointer">
              <input type="checkbox" checked={considerCore} onChange={(e) => setConsiderCore(e.target.checked)} />
              <span>Weight Core Goals (UPSC & LeetCode) in Today Target</span>
            </label>
          </div>
        </section>

        {/* Color Palette & Honesty Quote */}
        <section className="space-y-4 pt-3 border-t" style={{ borderColor: 'var(--border-soft)' }}>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <Palette className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              <span>2. Color Palette & Custom Similar Shades</span>
            </h3>
            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Click any palette to preview live
            </span>
          </div>

          {/* Preset Palettes Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {PALETTE_PRESETS.map((p) => {
              const selected = paletteId === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => selectPresetPalette(p.id)}
                  className="p-3 rounded-xl border text-left space-y-2 cursor-pointer transition-all"
                  style={{
                    borderColor: selected ? 'var(--accent)' : 'var(--border-soft)',
                    backgroundColor: selected ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                  }}
                >
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>{p.name}</span>
                    {selected && <span style={{ color: 'var(--accent)' }}>Active</span>}
                  </div>
                  <div className="h-5 w-full rounded-lg overflow-hidden flex border" style={{ borderColor: 'var(--border-soft)' }}>
                    {p.swatches.map((hex) => (
                      <div key={hex} className="flex-1 h-full" style={{ backgroundColor: hex }} title={hex} />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Custom Color -> Auto Similar Palette Generator */}
          <div className="subtle-box p-3.5 space-y-3 border" style={{ borderColor: paletteId === 'custom' ? 'var(--accent)' : 'transparent' }}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold">Custom Color Palette (Auto Similar Shades)</div>
                <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Pick any color and the whole app adapts to matching lighter & deeper shades.
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={customBaseHex}
                  onChange={(e) => updateCustomPalette(e.target.value, '', '')}
                  className="w-8 h-8 rounded-lg cursor-pointer border-0 bg-transparent"
                  title="Pick Base Color"
                />
                <input
                  type="text"
                  value={customBaseHex}
                  onChange={(e) => {
                    const v = e.target.value;
                    setCustomBaseHex(v);
                    if (/^#[0-9A-Fa-f]{6}$/.test(v)) updateCustomPalette(v, '', '');
                  }}
                  className="w-20 px-2 py-1 rounded-lg border text-xs font-mono outline-none"
                  style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
                />
              </div>
            </div>

            {/* Generated 5-shade similar palette strip */}
            <div className="space-y-1.5">
              <div className="h-6 w-full rounded-lg overflow-hidden flex border" style={{ borderColor: 'var(--border-soft)' }}>
                {generateSimilarSwatches(customBaseHex).map((hex, i) => (
                  <div key={`${hex}-${i}`} className="flex-1 h-full flex items-center justify-center text-[9px] font-mono font-bold" style={{ backgroundColor: hex, color: i < 2 ? '#ffffff' : '#222222' }}>
                    {hex.toUpperCase()}
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <span>Secondary:</span>
                  <input
                    type="color"
                    value={customSecondary || generateSimilarSwatches(customBaseHex)[2]}
                    onChange={(e) => updateCustomPalette(customBaseHex, e.target.value, customBgTint)}
                    className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                  />
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <span>Background Tint:</span>
                  <input
                    type="color"
                    value={customBgTint || generateSimilarSwatches(customBaseHex)[4]}
                    onChange={(e) => updateCustomPalette(customBaseHex, customSecondary, e.target.value)}
                    className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => updateCustomPalette(customBaseHex, '', '')}
                  className="underline cursor-pointer"
                  style={{ color: 'var(--accent)' }}
                >
                  Auto-match similar shades
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
              Honesty Confirmation Quote
            </label>
            <textarea
              rows={2}
              value={quote}
              onChange={(e) => setQuote(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
            />
          </div>
          <button onClick={saveSettings} className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer" style={{ backgroundColor: 'var(--accent)' }}>
            Save Rule & Theme Settings
          </button>
        </section>

        {/* Dynamic Priorities */}
        <section className="space-y-3 pt-3 border-t" style={{ borderColor: 'var(--border-soft)' }}>
          <h3 className="text-sm font-bold">3. Dynamic Priorities & Focus Categories</h3>
          <div className="space-y-1.5">
            {categories.map((cat, idx) => (
              <div key={cat.id} className="subtle-box px-3 py-2 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: cat.color }} />
                  <span className="font-semibold">#{idx + 1} {cat.name}</span>
                  <span style={{ color: 'var(--text-muted)' }}>
                    {cat.name.toLowerCase().includes('leetcode') || cat.name.toLowerCase().includes('dsa')
                      ? '(1Q/day)'
                      : `(${cat.target_hours_daily}h/day)`}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => moveCategory(idx, -1)} className="p-1 cursor-pointer"><ArrowUp className="w-3.5 h-3.5" /></button>
                  <button onClick={() => moveCategory(idx, 1)} className="p-1 cursor-pointer"><ArrowDown className="w-3.5 h-3.5" /></button>
                  <button onClick={() => deleteCategory(cat.id)} className="p-1 cursor-pointer" style={{ color: 'var(--falling)' }}><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="New priority (e.g. Mock Interviews)"
              className="flex-1 px-3 py-2 rounded-xl border text-xs outline-none"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
            />
            <input
              type="number"
              step="0.5"
              value={newCatHours}
              onChange={(e) => setNewCatHours(e.target.value)}
              className="w-20 px-2.5 py-2 rounded-xl border text-xs outline-none"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
            />
            <input type="color" value={newCatColor} onChange={(e) => setNewCatColor(e.target.value)} className="w-9 h-9 rounded-lg cursor-pointer" />
            <button onClick={addCategory} className="px-3 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer flex items-center gap-1" style={{ backgroundColor: 'var(--accent)' }}>
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>
        </section>

        {/* Calendar Sync */}
        <section className="space-y-3 pt-3 border-t" style={{ borderColor: 'var(--border-soft)' }}>
          <h3 className="text-sm font-bold">4. Calendar Synchronization (.ics)</h3>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void downloadIcsCalendar()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
              style={{ borderColor: 'var(--border-soft)', color: 'var(--accent)' }}
            >
              <Download className="w-3.5 h-3.5" /> Export Schedule (.ics)
            </button>
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer" style={{ borderColor: 'var(--border-soft)' }}>
              <Upload className="w-3.5 h-3.5" /> Import .ics File
              <input type="file" accept=".ics,text/calendar" onChange={handleIcsUpload} className="hidden" />
            </label>
          </div>
          <div className="flex gap-2">
            <input
              type="url"
              value={icsFeedUrl}
              onChange={(e) => setIcsFeedUrl(e.target.value)}
              placeholder="Paste external Google/Apple .ics feed URL..."
              className="flex-1 px-3 py-2 rounded-xl border text-xs outline-none"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-soft)', color: 'var(--text-main)' }}
            />
            <button onClick={syncIcsFeed} className="px-3 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer" style={{ backgroundColor: 'var(--accent)' }}>
              Sync Feed
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
