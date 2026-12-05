import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, X } from 'lucide-react';
import type { DashboardBundle, Habit, Task } from './types';
import { apiFetch, setStoredToken } from './utils/api';
import { AuthGate } from './components/AuthGate';
import { TopBar } from './components/TopBar';
import { applyPaletteToDocument } from './utils/palettes';
import { BottomDock, type AppTab } from './components/BottomDock';
import { HomeView } from './views/HomeView';
import { CalendarView } from './views/CalendarView';
import { FocusView } from './views/FocusView';
import { HabitsReelsView } from './views/HabitsReelsView';
import { InsightsView } from './views/InsightsView';
import { TaskModal } from './components/TaskModal';
import { HabitModal } from './components/HabitModal';
import { DayEditorModal } from './components/DayEditorModal';
import { ReelsPromptModal } from './components/ReelsPromptModal';
import { SettingsModal } from './components/SettingsModal';

export function App() {
  const [authChecked, setAuthChecked] = useState(false);
  const [hasUser, setHasUser] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [username, setUsername] = useState('');

  const [bundle, setBundle] = useState<DashboardBundle | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>('home');

  // Modals
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [taskDefaultDate, setTaskDefaultDate] = useState<string | undefined>(undefined);

  const [habitModalOpen, setHabitModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);

  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [reelsModalOpen, setReelsModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [remindersOpen, setRemindersOpen] = useState(false);

  const promptedReelsDateRef = useRef<string | null>(null);
  const notifiedRemindersRef = useRef<Set<string>>(new Set());

  const checkAuth = useCallback(async () => {
    const status = await apiFetch<{ hasUser: boolean; authenticated: boolean; user?: { username: string } }>('/api/auth/status');
    setHasUser(status.hasUser);
    setAuthenticated(status.authenticated);
    setUsername(status.user?.username || '');
    setAuthChecked(true);
  }, []);

  const loadDashboard = useCallback(async () => {
    const data = await apiFetch<DashboardBundle>('/api/dashboard');
    setBundle(data);
    // Apply full palette & theme
    applyPaletteToDocument(
      data.settings.theme,
      data.settings.palette_id || 'twilight',
      data.settings.custom_palette?.baseHex
        ? {
            baseHex: data.settings.custom_palette.baseHex,
            primary: data.settings.custom_palette.primary,
            secondary: data.settings.custom_palette.secondary,
            bgTint: data.settings.custom_palette.bgTint,
            cardTint: data.settings.custom_palette.cardTint,
          }
        : null,
      data.settings.palette_id === 'custom' ? undefined : data.settings.accent_color
    );
    // Ask Reels check-in once per IST day if not yet answered
    if (!data.analytics.reels.todayLog && promptedReelsDateRef.current !== data.analytics.todayIST) {
      promptedReelsDateRef.current = data.analytics.todayIST;
      setReelsModalOpen(true);
    }
  }, []);

  useEffect(() => {
    checkAuth().catch(() => setAuthChecked(true));
  }, [checkAuth]);

  useEffect(() => {
    if (authenticated) {
      loadDashboard().catch(() => {
        setStoredToken(null);
        setAuthenticated(false);
      });
    }
  }, [authenticated, loadDashboard]);

  // Reminder checker every 30s (IST)
  useEffect(() => {
    if (!bundle) return;
    const checkReminders = () => {
      const nowIST = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(new Date());
      const todayIST = bundle.analytics.todayIST;

      bundle.tasks.forEach((t) => {
        if (t.occursToday && !t.completedToday && t.scheduled_time === nowIST) {
          const key = `task:${t.id}:${todayIST}:${nowIST}`;
          if (!notifiedRemindersRef.current.has(key)) {
            notifiedRemindersRef.current.add(key);
            if ('Notification' in window && Notification.permission === 'granted') {
              new Notification(`Streak Task Reminder (${nowIST} IST)`, { body: t.title });
            }
          }
        }
      });

      bundle.habits.forEach((h) => {
        if (h.reminder_time === nowIST) {
          const key = `habit:${h.id}:${todayIST}:${nowIST}`;
          if (!notifiedRemindersRef.current.has(key)) {
            notifiedRemindersRef.current.add(key);
            if ('Notification' in window && Notification.permission === 'granted') {
              new Notification(`Streak Habit Reminder (${nowIST} IST)`, { body: h.title });
            }
          }
        }
      });
    };

    const id = setInterval(checkReminders, 30000);
    return () => clearInterval(id);
  }, [bundle]);

  const handleToggleTheme = async () => {
    if (!bundle) return;
    const next = bundle.settings.theme === 'dark' ? 'light' : 'dark';
    await apiFetch('/api/settings', { method: 'PUT', body: JSON.stringify({ theme: next }) });
    loadDashboard();
  };

  const handleLogout = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setStoredToken(null);
    setAuthenticated(false);
    setBundle(null);
    checkAuth().catch(() => {});
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm" style={{ color: 'var(--text-muted)' }}>
        Loading Streak...
      </div>
    );
  }

  if (!authenticated) {
    return (
      <AuthGate
        hasUser={hasUser}
        onAuthenticated={(u) => {
          setUsername(u);
          setAuthenticated(true);
        }}
      />
    );
  }

  if (!bundle) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm" style={{ color: 'var(--text-muted)' }}>
        Syncing your IST records...
      </div>
    );
  }

  const upcomingReminders = [
    ...bundle.tasks
      .filter((t) => t.occursToday && !t.completedToday && t.scheduled_time)
      .map((t) => ({ id: `t-${t.id}`, title: t.title, time: t.scheduled_time, kind: 'Task' })),
    ...bundle.habits
      .filter((h) => h.reminder_time)
      .map((h) => ({ id: `h-${h.id}`, title: h.title, time: h.reminder_time, kind: 'Habit' })),
  ].sort((a, b) => a.time.localeCompare(b.time));

  return (
    <div className="min-h-screen" style={{ backgroundColor: 'var(--bg-app)', color: 'var(--text-main)' }}>
      <TopBar
        username={username}
        dailyStreak={bundle.analytics.dailyStreak.current}
        reelsStreak={bundle.analytics.reels.currentStreak}
        theme={bundle.settings.theme}
        reminderCount={upcomingReminders.length}
        onToggleTheme={handleToggleTheme}
        onQuickAddTask={() => {
          setEditingTask(null);
          setTaskDefaultDate(bundle.analytics.todayIST);
          setTaskModalOpen(true);
        }}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenReminders={() => {
          if ('Notification' in window && Notification.permission === 'default') {
            Notification.requestPermission().catch(() => {});
          }
          setRemindersOpen((r) => !r);
        }}
        onLogout={handleLogout}
      />

      {remindersOpen && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-3">
          <div className="card p-4 space-y-2">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold flex items-center gap-1.5">
                <Bell className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                <span>Today’s Scheduled Reminders (IST)</span>
              </div>
              <button onClick={() => setRemindersOpen(false)} className="cursor-pointer" style={{ color: 'var(--text-muted)' }}>
                <X className="w-4 h-4" />
              </button>
            </div>
            {upcomingReminders.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                No timed tasks or habit reminders set for today.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {upcomingReminders.map((r) => (
                  <div key={r.id} className="subtle-box px-3 py-2 text-xs flex justify-between">
                    <span className="truncate font-medium">[{r.kind}] {r.title}</span>
                    <span className="font-mono font-bold ml-2">{r.time}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-5">
        {activeTab === 'home' && (
          <HomeView
            bundle={bundle}
            onRefresh={loadDashboard}
            onSelectDate={(d) => setSelectedDay(d)}
            onEditTask={(t) => {
              setEditingTask(t);
              setTaskModalOpen(true);
            }}
            onNewTask={(d) => {
              setEditingTask(null);
              setTaskDefaultDate(d || bundle.analytics.todayIST);
              setTaskModalOpen(true);
            }}
            onOpenReelsModal={() => setReelsModalOpen(true)}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}

        {activeTab === 'calendar' && (
          <CalendarView
            bundle={bundle}
            onRefresh={loadDashboard}
            onSelectDate={(d) => setSelectedDay(d)}
            onEditTask={(t) => {
              setEditingTask(t);
              setTaskModalOpen(true);
            }}
            onNewTask={(d) => {
              setEditingTask(null);
              setTaskDefaultDate(d || bundle.analytics.todayIST);
              setTaskModalOpen(true);
            }}
          />
        )}

        {activeTab === 'focus' && <FocusView bundle={bundle} onRefresh={loadDashboard} />}

        {activeTab === 'habits' && (
          <HabitsReelsView
            bundle={bundle}
            onRefresh={loadDashboard}
            onNewHabit={() => {
              setEditingHabit(null);
              setHabitModalOpen(true);
            }}
            onEditHabit={(h) => {
              setEditingHabit(h);
              setHabitModalOpen(true);
            }}
          />
        )}

        {activeTab === 'insights' && (
          <InsightsView bundle={bundle} onSelectDate={(d) => setSelectedDay(d)} />
        )}
      </main>

      <BottomDock activeTab={activeTab} onSelectTab={setActiveTab} />

      {/* Modals */}
      <TaskModal
        open={taskModalOpen}
        task={editingTask}
        defaultDate={taskDefaultDate}
        categories={bundle.categories}
        onClose={() => setTaskModalOpen(false)}
        onSaved={loadDashboard}
      />

      <HabitModal
        open={habitModalOpen}
        habit={editingHabit}
        categories={bundle.categories}
        onClose={() => setHabitModalOpen(false)}
        onSaved={loadDashboard}
      />

      <DayEditorModal
        date={selectedDay}
        categories={bundle.categories}
        honestyQuote={bundle.settings.honesty_quote}
        reelsLimit={bundle.settings.reels_limit_minutes}
        onClose={() => setSelectedDay(null)}
        onChanged={loadDashboard}
        onAddTaskForDate={(d) => {
          setSelectedDay(null);
          setEditingTask(null);
          setTaskDefaultDate(d);
          setTaskModalOpen(true);
        }}
      />

      <ReelsPromptModal
        open={reelsModalOpen}
        date={bundle.analytics.todayIST}
        limitMinutes={bundle.settings.reels_limit_minutes}
        currentStreak={bundle.analytics.reels.currentStreak}
        reelsLogs={bundle.reelsLogs}
        onClose={() => setReelsModalOpen(false)}
        onSaved={loadDashboard}
      />

      <SettingsModal
        open={settingsOpen}
        settings={bundle.settings}
        categories={bundle.categories}
        username={username}
        onClose={() => setSettingsOpen(false)}
        onSaved={loadDashboard}
        onUsernameUpdated={(u) => setUsername(u)}
      />
    </div>
  );
}

export default App;
