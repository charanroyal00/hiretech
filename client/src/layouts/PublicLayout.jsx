import React from 'react';
import { Outlet } from 'react-router-dom';
import Navbar from '../components/navigation/Navbar';

/**
 * Shared layout for public pages (Landing, Login, Register).
 */
export default function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} HireTrack — College Placement &amp; Job Application System.</p>
          <p>Phase 1 Foundation • React, Vite, Tailwind CSS, Express &amp; MongoDB</p>
        </div>
      </footer>
    </div>
  );
}

