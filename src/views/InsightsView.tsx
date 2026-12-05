import React, { useState } from 'react';
import { Award, BarChart3, CheckCircle2, Flame, TrendingUp } from 'lucide-react';
import type { DashboardBundle } from '../types';
import { RisingFallingChart } from '../components/RisingFallingChart';
import { formatShortDate } from '../utils/ist';

interface InsightsViewProps {
  bundle: DashboardBundle;
  onSelectDate: (date: string) => void;
}

export const InsightsView: React.FC<InsightsViewProps> = ({ bundle, onSelectDate }) => {
  const { analytics, settings, tasks } = bundle;
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('weekly');

  const completedCount = tasks.filter((t) => t.status === 'completed' || t.completedToday).length;
  const pendingCount = tasks.filter((t) => t.status === 'todo' && !t.completedToday).length;
  const totalTasks = completedCount + pendingCount;
  const completionPct = totalTasks > 0 ? Math.round((completedCount / totalTasks) * 100) : 0;

  const totalCatHours = analytics.categoryStreaks.reduce((a, b) => a + b.totalHours90d, 0);
  const recentHistory = [...analytics.risingFallingSeries].reverse();

  return (
    <div className="space-y-6 pb-24 animate-enter">
      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card p-4 space-y-1">
          <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>30-Day Consistency</div>
          <div className="text-2xl font-extrabold flex items-center gap-2">
            <span>{analytics.totals.consistencyPct30d}%</span>
            <Award className="w-5 h-5" style={{ color: 'var(--accent)' }} />
          </div>
          <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Current Streak: {analytics.dailyStreak.current}d • Best: {analytics.dailyStreak.longest}d
          </div>
        </div>

        <div className="card p-4 space-y-1">
          <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>Task Completion</div>
          <div className="text-2xl font-extrabold flex items-center gap-2">
            <span>{completionPct}%</span>
            <CheckCircle2 className="w-5 h-5" style={{ color: 'var(--rising)' }} />
          </div>
          <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {completedCount} completed • {pendingCount} pending
          </div>
        </div>

        <div className="card p-4 space-y-1">
          <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>30-Day Study Hours</div>
          <div className="text-2xl font-extrabold" style={{ color: 'var(--rising)' }}>
            {analytics.totals.totalFocusHours30d}h
          </div>
          <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Avg {(analytics.totals.totalFocusHours30d / 30).toFixed(2)}h / day
          </div>
        </div>

        <div className="card p-4 space-y-1">
          <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>30-Day Wasted Time</div>
          <div className="text-2xl font-extrabold" style={{ color: 'var(--falling)' }}>
            {analytics.totals.totalWastedHours30d}h
          </div>
          <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Reels Streak: {analytics.reels.currentStreak}d (Best {analytics.reels.longestStreak}d)
          </div>
        </div>
      </div>

      {/* Period Progress Selector + Rising & Falling Graph */}
      <div className="card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold flex items-center gap-2">
              <TrendingUp className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              <span>Productivity & Rising/Falling Analysis</span>
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Measured against your {settings.ideal_focus_hours}h ideal daily focus target.
            </p>
          </div>
          <div className="flex gap-1 p-1 rounded-xl" style={{ backgroundColor: 'var(--bg-subtle)' }}>
            {(['daily', 'weekly', 'monthly'] as const).map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className="px-3 py-1 rounded-lg text-xs font-semibold capitalize cursor-pointer"
                style={{ backgroundColor: period === p ? 'var(--bg-card)' : 'transparent' }}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {period === 'daily' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="subtle-box p-4">
              <div style={{ color: 'var(--text-muted)' }}>Today Focus</div>
              <div className="text-xl font-bold mt-1">{analytics.today.focusHours}h</div>
            </div>
            <div className="subtle-box p-4">
              <div style={{ color: 'var(--text-muted)' }}>Today Task Progress</div>
              <div className="text-xl font-bold mt-1">{analytics.today.taskPct}%</div>
            </div>
            <div className="subtle-box p-4">
              <div style={{ color: 'var(--text-muted)' }}>Delta vs Ideal</div>
              <div
                className="text-xl font-bold mt-1"
                style={{ color: analytics.today.deltaFromIdeal >= 0 ? 'var(--rising)' : 'var(--falling)' }}
              >
                {analytics.today.deltaFromIdeal >= 0 ? '+' : ''}{analytics.today.deltaFromIdeal}h
              </div>
            </div>
          </div>
        )}

        {period === 'weekly' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
            {analytics.thisWeek.days.map((d) => (
              <div
                key={d.date}
                onClick={() => onSelectDate(d.date)}
                className="subtle-box p-3 text-center cursor-pointer space-y-1"
              >
                <div className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                  {formatShortDate(d.date)}
                </div>
                <div className="text-sm font-bold" style={{ color: 'var(--rising)' }}>{d.investedHours}h</div>
                <div className="text-[10px]" style={{ color: 'var(--falling)' }}>-{d.wastedHours}h</div>
              </div>
            ))}
          </div>
        )}

        <RisingFallingChart
          data={analytics.risingFallingSeries}
          yearlyData={analytics.yearlySeries}
          idealHours={settings.ideal_focus_hours}
          height={240}
          onSelectDate={onSelectDate}
        />
      </div>

      {/* Category Time Division + Goal Streaks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="card p-5 space-y-3">
          <h3 className="text-base font-bold flex items-center gap-2">
            <BarChart3 className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <span>Focus Time Division & Goal Streaks (90d)</span>
          </h3>
          <div className="space-y-3">
            {analytics.categoryStreaks.map((cs) => {
              const sharePct = totalCatHours > 0 ? Math.round((cs.totalHours90d / totalCatHours) * 100) : 0;
              return (
                <div key={cs.categoryId} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 font-semibold">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: cs.color }} />
                      <span>{cs.name}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1 font-bold" style={{ color: cs.color }}>
                        <Flame className="w-3.5 h-3.5" /> {cs.currentStreak}d (Best {cs.longestStreak}d)
                      </span>
                      <span style={{ color: 'var(--text-muted)' }}>
                        {cs.totalHours90d}h ({sharePct}%)
                      </span>
                    </div>
                  </div>
                  <div className="w-full h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                    <div className="h-full rounded-full" style={{ width: `${sharePct}%`, backgroundColor: cs.color }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Daily Activity History */}
        <div className="card p-5 space-y-3">
          <h3 className="text-base font-bold">Daily Activity History (Click to Edit)</h3>
          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {recentHistory.map((row) => (
              <div
                key={row.date}
                onClick={() => onSelectDate(row.date)}
                className="subtle-box px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs cursor-pointer hover:opacity-90"
              >
                <div>
                  <span className="font-mono font-bold">{row.date}</span>
                  <span className="ml-2" style={{ color: 'var(--text-muted)' }}>
                    Tasks: {row.taskPct}%
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold" style={{ color: 'var(--rising)' }}>{row.focusHours}h</span>
                  <span style={{ color: 'var(--falling)' }}>-{row.wastedHours}h</span>
                  <span
                    className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                    style={{
                      backgroundColor: row.streakQualified ? 'rgba(58,139,104,0.16)' : 'rgba(201,115,91,0.14)',
                      color: row.streakQualified ? 'var(--rising)' : 'var(--falling)',
                    }}
                  >
                    {row.streakQualified ? 'Streak ✓' : 'Missed'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
