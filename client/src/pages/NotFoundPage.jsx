import React from 'react';
import { Link } from 'react-router-dom';
import Button from '../components/ui/Button';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
      <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600">404</p>
      <h1 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">Page not found</h1>
      <p className="mt-2 max-w-md text-sm text-slate-600">
        The route you requested does not exist in HireTrack. Return to the home page or open a workspace.
      </p>
      <div className="mt-6 flex gap-3">
        <Link to="/">
          <Button variant="primary" size="sm">
            Go to Home
          </Button>
        </Link>
        <Link to="/student">
          <Button variant="outline" size="sm">
            Student Portal
          </Button>
        </Link>
      </div>
    </div>
  );
}

