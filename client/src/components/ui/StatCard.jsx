import React from 'react';
import { Card, CardContent } from './Card';

const ICON_TONES = {
  blue: 'bg-blue-50 text-blue-900',
  indigo: 'bg-indigo-50 text-indigo-600',
  emerald: 'bg-emerald-50 text-emerald-700',
  amber: 'bg-amber-50 text-amber-700',
};

/**
 * Clean KPI summary card for student and admin dashboards.
 */
export default function StatCard({ title, value, subtitle, icon: Icon, tone = 'blue' }) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-slate-500">{title}</p>
            <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{value}</p>
            {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
          </div>
          {Icon && (
            <div className={`rounded-lg p-2.5 ${ICON_TONES[tone] || ICON_TONES.blue}`}>
              <Icon className="h-5 w-5" />
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

