import React, { useEffect, useState } from 'react';
import { Bell, Flame, LogOut, Moon, Plus, Settings as SettingsIcon, Sun } from 'lucide-react';
import { formatISTPrettyDate, getISTClockString, getISTDateString } from '../utils/ist';
import { StreakLogo } from './StreakLogo';

interface TopBarProps {
  username: string;
  dailyStreak: number;
  reelsStreak: number;
  theme: 'light' | 'dark';
  reminderCount: number;
  onToggleTheme: () => void;
  onQuickAddTask: () => void;
  onOpenSettings: () => void;
  onOpenReminders: () => void;
  onLogout: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  username,
  dailyStreak,
  reelsStreak,
  theme,
  reminderCount,
  onToggleTheme,
  onQuickAddTask,
  onOpenSettings,
  onOpenReminders,
  onLogout,
}) => {
  const [clock, setClock] = useState(getISTClockString());
  const [todayDate, setTodayDate] = useState(getISTDateString());

  useEffect(() => {
    const id = setInterval(() => {
      setClock(getISTClockString());
      setTodayDate(getISTDateString());
    }, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <header
      className="sticky top-0 z-30 border-b backdrop-blur-md"
      style={{
        backgroundColor: 'var(--bg-pill)',
        borderColor: 'var(--border-soft)',
      }}
    >
      <div
        className="h-[3px] w-full"
        style={{
          background: 'linear-gradient(90deg, var(--orchid), var(--accent), var(--teal), var(--green), var(--amber))',
        }}
      />
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: App Identity + Live IST Clock */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <StreakLogo size={38} />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm sm:text-base tracking-tight truncate">Streak</span>
              <span
                className="text-[11px] font-semibold px-2 py-0.5 rounded-full hidden sm:inline-block"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                {username}
              </span>
            </div>
            <div className="text-[11px] sm:text-xs flex items-center gap-1 sm:gap-1.5 truncate" style={{ color: 'var(--text-muted)' }}>
              <span className="hidden sm:inline">{formatISTPrettyDate(todayDate)}</span>
              <span className="hidden sm:inline">•</span>
              <span className="font-mono font-medium truncate">{clock} IST</span>
            </div>
          </div>
        </div>

        {/* Right: Quick Streak Pills & App Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div
            className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            title="Overall Daily Streak"
          >
            <Flame className="w-3.5 h-3.5 flame-pulse" />
            <span>{dailyStreak}d Daily</span>
          </div>

          <div
            className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold"
            style={{ backgroundColor: 'var(--orchid-soft)', color: 'var(--orchid)' }}
            title="Reels <10 min Streak"
          >
            <span>Reels: {reelsStreak}d</span>
          </div>

          <button
            onClick={onQuickAddTask}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white shadow-sm hover:opacity-95 cursor-pointer"
            style={{ background: 'linear-gradient(135deg, var(--accent), var(--teal))' }}
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Add Task</span>
          </button>

          <button
            onClick={onOpenReminders}
            className="relative p-2 rounded-xl border hover:opacity-80 cursor-pointer"
            style={{ borderColor: 'var(--border-soft)', backgroundColor: 'var(--bg-card)' }}
            title="Upcoming Reminders"
          >
            <Bell className="w-4 h-4" />
            {reminderCount > 0 && (
              <span
                className="absolute -top-1 -right-1 w-4 h-4 rounded-full text-[10px] font-bold text-white flex items-center justify-center"
                style={{ backgroundColor: 'var(--falling)' }}
              >
                {reminderCount}
              </span>
            )}
          </button>

          <button
            onClick={onToggleTheme}
            className="p-2 rounded-xl border hover:opacity-80 cursor-pointer"
            style={{ borderColor: 'var(--border-soft)', backgroundColor: 'var(--bg-card)' }}
            title="Switch Light / Dark Mode"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            onClick={onOpenSettings}
            className="p-2 rounded-xl border hover:opacity-80 cursor-pointer"
            style={{ borderColor: 'var(--border-soft)', backgroundColor: 'var(--bg-card)' }}
            title="Settings & Streak Rules"
          >
            <SettingsIcon className="w-4 h-4" />
          </button>

          <button
            onClick={onLogout}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold hover:opacity-80 cursor-pointer"
            style={{ borderColor: 'var(--border-soft)', backgroundColor: 'var(--bg-card)', color: 'var(--falling)' }}
            title="Sign Out"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden md:inline">Sign Out</span>
          </button>
        </div>
      </div>
    </header>
  );
};
