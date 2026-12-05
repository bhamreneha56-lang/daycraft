import React from 'react';
import { BarChart3, CalendarDays, CheckSquare, Clock, Home } from 'lucide-react';

export type AppTab = 'home' | 'calendar' | 'focus' | 'habits' | 'insights';

interface BottomDockProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
}

const ITEMS: Array<{ id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'focus', label: 'Focus', icon: Clock },
  { id: 'habits', label: 'Habits & Reels', icon: CheckSquare },
  { id: 'insights', label: 'Insights', icon: BarChart3 },
];

export const BottomDock: React.FC<BottomDockProps> = ({ activeTab, onSelectTab }) => {
  return (
    <nav className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 px-2 w-auto max-w-[96vw]">
      <div className="glass-dock rounded-full px-2 py-1.5 flex items-center gap-1 sm:gap-2">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className="flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer hover:scale-[1.03]"
              style={{
                background: active ? 'linear-gradient(135deg, var(--accent), var(--teal))' : 'transparent',
                color: active ? '#ffffff' : 'var(--text-muted)',
                boxShadow: active ? '0 4px 14px rgba(91, 87, 153, 0.28)' : 'none',
              }}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className={active ? 'inline' : 'hidden sm:inline'}>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
