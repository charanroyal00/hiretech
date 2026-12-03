import React from 'react';
import { Card, CardContent } from '../ui/Card';

/**
 * Minimal SaaS loading skeleton grid for dashboard overview pages.
 */
export default function DashboardSkeleton({ cardCount = 4 }) {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: cardCount }).map((_, idx) => (
          <Card key={idx}>
            <CardContent className="p-5">
              <div className="h-3.5 w-28 rounded bg-slate-200" />
              <div className="mt-3 h-7 w-16 rounded bg-slate-200" />
              <div className="mt-2 h-3 w-32 rounded bg-slate-100" />
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {[0, 1].map((idx) => (
          <Card key={idx}>
            <CardContent className="space-y-3 p-6">
              <div className="h-4 w-40 rounded bg-slate-200" />
              <div className="h-24 rounded-lg bg-slate-100" />
              <div className="h-24 rounded-lg bg-slate-100" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

