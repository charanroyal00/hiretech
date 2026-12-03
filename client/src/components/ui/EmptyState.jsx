import React from 'react';
import { Card, CardContent } from './Card';

/**
 * Consistent empty state card for filtered lists, tables, and missing data views.
 */
export default function EmptyState({
  icon: Icon = null,
  title = 'No results found',
  description = '',
  action = null,
}) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center px-6 py-12 text-center">
        {Icon && (
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500">
            <Icon className="h-5 w-5" />
          </div>
        )}
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {description && <p className="mt-1 max-w-md text-xs text-slate-500">{description}</p>}
        {action && <div className="mt-4">{action}</div>}
      </CardContent>
    </Card>
  );
}

