import React from 'react';
import { BriefcaseBusiness } from 'lucide-react';

/**
 * Consistent HireTrack wordmark used across public and dashboard navigation.
 */
export default function BrandLogo({ compact = false }) {
  return (
    <div className="inline-flex items-center gap-2.5">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-900 text-white shadow-xs">
        <BriefcaseBusiness className="h-5 w-5" />
      </div>
      {!compact && (
        <div className="leading-tight">
          <span className="block text-base font-bold tracking-tight text-slate-900">HireTrack</span>
          <span className="block text-[11px] font-medium text-slate-500">Placement Suite</span>
        </div>
      )}
    </div>
  );
}

