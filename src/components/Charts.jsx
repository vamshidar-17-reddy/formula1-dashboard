import React from 'react';
import { ResponsiveContainer } from 'recharts';

export const CHART_COLORS = ['#e8002d', '#27f4d2', '#ff8000', '#64c4ff', '#f5c451', '#b388ff', '#4ade80', '#ff6b81'];

export function ChartBox({ title, subtitle, action, children, height = 280, className = '' }) {
  return (
    <div className={`panel p-4 sm:p-5 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
        <div>
          {title && <div className="font-display font-bold text-sm sm:text-base uppercase tracking-wide">{title}</div>}
          {subtitle && <div className="muted text-[11px] mt-0.5">{subtitle}</div>}
        </div>
        {action}
      </div>
      <div style={{ height, width: '100%' }}>
        <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>
      </div>
    </div>
  );
}

export function ChartTooltip({ active, payload, label, formatter, labelPrefix = '' }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg px-3 py-2 text-xs shadow-xl" style={{ background: 'var(--surface-2)', border: '1px solid var(--border-strong)', color: 'var(--text)' }}>
      {label != null && <div className="font-display font-bold uppercase tracking-wide mb-1.5 text-[11px]">{labelPrefix}{label}</div>}
      {payload.slice(0, 8).map((p, i) => (
        <div key={i} className="flex items-center justify-between gap-4 py-0.5">
          <span className="flex items-center gap-1.5 muted">
            <span className="w-2 h-2 rounded-sm inline-block" style={{ background: p.color || p.fill || CHART_COLORS[i % CHART_COLORS.length] }} />
            {p.name}
          </span>
          <span className="font-num font-bold">{formatter ? formatter(p.value, p) : p.value}</span>
        </div>
      ))}
    </div>
  );
}

export const axisStyle = {
  tick: { fill: 'var(--muted)', fontSize: 11, fontFamily: 'Barlow Condensed, sans-serif' },
  axisLine: { stroke: 'var(--border)' },
  tickLine: false,
};

export const gridStyle = {
  stroke: 'var(--border)',
  strokeDasharray: '3 4',
  vertical: false,
};
