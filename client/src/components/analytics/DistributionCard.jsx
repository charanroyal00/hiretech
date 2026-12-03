import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/Card';

const BAR_COLORS = {
  blue: 'bg-blue-900',
  indigo: 'bg-indigo-600',
  emerald: 'bg-emerald-600',
  amber: 'bg-amber-500',
  rose: 'bg-rose-600',
  slate: 'bg-slate-500',
};

/**
 * Reusable proportional horizontal bar chart card driven by real API counts.
 */
export default function DistributionCard({
  title,
  description = '',
  items = [],
  emptyText = 'No data recorded yet.',
}) {
  const total = items.reduce((sum, item) => sum + (item.count || 0), 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>
        {total === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">{emptyText}</p>
        ) : (
          <div className="space-y-4">
            {items.map((item) => {
              const count = item.count || 0;
              const pct = total > 0 ? Math.round((count / total) * 100) : 0;
              return (
                <div key={item.label}>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{item.label}</span>
                    <span className="font-semibold text-slate-900">
                      {count} <span className="font-normal text-slate-500">({pct}%)</span>
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${BAR_COLORS[item.tone] || BAR_COLORS.indigo}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

