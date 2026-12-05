import React, { useState } from 'react';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { MONTH_SHORT, formatShortDate } from '../utils/ist';

export interface RisingPoint {
  date: string;
  label?: string;
  focusHours: number;
  totalHours?: number;
  wastedHours: number;
  idealHours: number;
  deltaFromIdeal: number;
  dayChange: number;
  trend: 'rising' | 'recovering' | 'falling';
  taskPct: number;
}

interface RisingFallingChartProps {
  data: RisingPoint[];
  yearlyData?: RisingPoint[];
  idealHours: number;
  height?: number;
  onSelectDate?: (date: string) => void;
}

export const RisingFallingChart: React.FC<RisingFallingChartProps> = ({
  data,
  yearlyData = [],
  idealHours,
  height = 220,
  onSelectDate,
}) => {
  const [range, setRange] = useState<'week' | 'month' | 'year'>('week');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const slice =
    range === 'week'
      ? data.slice(-7)
      : range === 'month'
      ? data.slice(-30)
      : yearlyData.length > 0
      ? yearlyData
      : data.slice(-30);

  const maxY = Math.max(idealHours + 2, ...slice.map((d) => d.focusHours), 10);
  const svgW = 640;
  const svgH = height;
  const padL = 36;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const yFor = (val: number) => padT + plotH - (Math.min(maxY, Math.max(0, val)) / maxY) * plotH;
  const idealY = yFor(idealHours);
  const barW = Math.max(8, Math.min(28, (plotW / Math.max(1, slice.length)) * 0.56));

  const points = slice.map((d, i) => {
    const x = padL + (slice.length === 1 ? plotW / 2 : (i / (slice.length - 1)) * plotW);
    const y = yFor(d.focusHours);
    return { x, y, d };
  });

  const linePath = points.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaPath =
    points.length > 1
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${yFor(0).toFixed(1)} L ${points[0].x.toFixed(1)} ${yFor(0).toFixed(1)} Z`
      : '';

  const safeIdx = hoverIdx !== null && hoverIdx < points.length ? hoverIdx : points.length - 1;
  const activePoint = points[safeIdx];
  const risingCount = slice.filter((d) => d.focusHours >= idealHours).length;
  const fallingCount = slice.length - risingCount;
  const unit = range === 'year' ? 'mo' : 'd';

  const formatPointLabel = (d: RisingPoint) => {
    if (range === 'year' && d.label) {
      const [yy, mm] = d.label.split('-');
      return `${MONTH_SHORT[Number(mm) - 1] || mm} ${yy}`;
    }
    return formatShortDate(d.date);
  };

  const formatAxisLabel = (d: RisingPoint) => {
    if (range === 'year' && d.label) {
      const mm = Number(d.label.split('-')[1]);
      return MONTH_SHORT[mm - 1] || d.label;
    }
    return `${d.date.slice(8)}/${d.date.slice(5, 7)}`;
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <span
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-semibold"
            style={{ backgroundColor: 'rgba(58,139,104,0.14)', color: 'var(--rising)' }}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            {risingCount}{unit} Rising (≥{idealHours}h)
          </span>
          <span
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-semibold"
            style={{ backgroundColor: 'rgba(201,115,91,0.14)', color: 'var(--falling)' }}
          >
            <TrendingDown className="w-3.5 h-3.5" />
            {fallingCount}{unit} Below Ideal
          </span>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl" style={{ backgroundColor: 'var(--bg-subtle)' }}>
          {(['week', 'month', 'year'] as const).map((r) => (
            <button
              key={r}
              onClick={() => {
                setHoverIdx(null);
                setRange(r);
              }}
              className="px-3 py-1 rounded-lg text-xs font-semibold capitalize cursor-pointer"
              style={{
                backgroundColor: range === r ? 'var(--bg-card)' : 'transparent',
                color: range === r ? 'var(--text-main)' : 'var(--text-muted)',
              }}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* Hover / Latest Inspector Bar */}
      {activePoint && (
        <div className="subtle-box px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold">{formatPointLabel(activePoint.d)}</span>
            <span style={{ color: 'var(--text-muted)' }}>
              {range === 'year' ? 'Avg/day:' : 'Focus:'}
            </span>
            <span className="font-bold">{activePoint.d.focusHours}h</span>
            {range === 'year' && activePoint.d.totalHours !== undefined && (
              <span style={{ color: 'var(--text-muted)' }}>
                (Total {activePoint.d.totalHours}h)
              </span>
            )}
            <span
              className="font-semibold"
              style={{ color: activePoint.d.deltaFromIdeal >= 0 ? 'var(--rising)' : 'var(--falling)' }}
            >
              ({activePoint.d.deltaFromIdeal >= 0 ? '+' : ''}
              {activePoint.d.deltaFromIdeal}h vs {idealHours}h ideal)
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span style={{ color: 'var(--text-muted)' }}>
              {range === 'year' ? 'Month-on-Month:' : 'Day-on-Day:'}{' '}
              <strong style={{ color: activePoint.d.dayChange >= 0 ? 'var(--rising)' : 'var(--falling)' }}>
                {activePoint.d.dayChange >= 0 ? '▲ +' : '▼ '}
                {activePoint.d.dayChange}h
              </strong>
            </span>
            <span style={{ color: 'var(--text-muted)' }}>
              Wasted: <strong style={{ color: 'var(--falling)' }}>{activePoint.d.wastedHours}h</strong>
            </span>
          </div>
        </div>
      )}

      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto min-w-[460px]">
          <defs>
            <linearGradient id="risingAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--teal)" stopOpacity="0.28" />
              <stop offset="60%" stopColor="var(--accent)" stopOpacity="0.1" />
              <stop offset="100%" stopColor="var(--orchid)" stopOpacity="0.01" />
            </linearGradient>
          </defs>
          {areaPath && <path d={areaPath} fill="url(#risingAreaGrad)" />}
          {[0, Math.round(maxY / 2), maxY].map((val) => {
            const y = yFor(val);
            return (
              <g key={val}>
                <line x1={padL} x2={svgW - padR} y1={y} y2={y} stroke="var(--border-soft)" strokeDasharray="3 3" />
                <text x={padL - 6} y={y + 4} textAnchor="end" fontSize="10" fill="var(--text-muted)">
                  {val}h
                </text>
              </g>
            );
          })}

          <line
            x1={padL}
            x2={svgW - padR}
            y1={idealY}
            y2={idealY}
            stroke="var(--amber)"
            strokeWidth="1.5"
            strokeDasharray="6 4"
          />
          <text x={svgW - padR} y={idealY - 5} textAnchor="end" fontSize="10" fontWeight="600" fill="var(--amber)">
            Ideal {idealHours}h
          </text>

          {points.map((p, i) => {
            const isAboveIdeal = p.d.focusHours >= idealHours;
            const isFallingDay = p.d.dayChange < 0 && !isAboveIdeal;
            const color = isAboveIdeal ? 'var(--rising)' : isFallingDay ? 'var(--falling)' : 'var(--accent)';
            const barH = Math.max(2, yFor(0) - p.y);
            return (
              <g
                key={p.d.label || p.d.date}
                className="cursor-pointer"
                onMouseEnter={() => setHoverIdx(i)}
                onClick={() => range !== 'year' && onSelectDate?.(p.d.date)}
              >
                <rect
                  x={p.x - barW / 2}
                  y={p.y}
                  width={barW}
                  height={barH}
                  rx={5}
                  fill={color}
                  opacity={safeIdx === i ? 0.9 : 0.28}
                />
                {(slice.length <= 14 || i % 3 === 0 || i === slice.length - 1) && (
                  <text x={p.x} y={svgH - 6} textAnchor="middle" fontSize="10" fill="var(--text-muted)">
                    {formatAxisLabel(p.d)}
                  </text>
                )}
              </g>
            );
          })}

          {points.length > 1 && (
            <path d={linePath} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" />
          )}

          {points.map((p, i) => {
            const isAbove = p.d.focusHours >= idealHours;
            const dotColor = isAbove ? 'var(--rising)' : p.d.dayChange < 0 ? 'var(--falling)' : 'var(--accent)';
            return (
              <circle
                key={`dot-${p.d.label || p.d.date}`}
                cx={p.x}
                cy={p.y}
                r={safeIdx === i ? 5.5 : 3.8}
                fill={dotColor}
                stroke="var(--bg-card)"
                strokeWidth="1.5"
                className="cursor-pointer"
                onMouseEnter={() => setHoverIdx(i)}
                onClick={() => range !== 'year' && onSelectDate?.(p.d.date)}
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
};
