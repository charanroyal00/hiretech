import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import {
  BarChart3,
  Briefcase,
  CalendarClock,
  ClipboardCheck,
  FileText,
  LayoutDashboard,
  UserCircle2,
  Users,
} from 'lucide-react';
import Sidebar from '../components/navigation/Sidebar';
import DashboardTopbar from '../components/navigation/DashboardTopbar';

const STUDENT_NAV = [
  { label: 'Overview', to: '/student', icon: LayoutDashboard, end: true },
  { label: 'Browse Jobs', to: '/student/jobs', icon: Briefcase },
  { label: 'My Applications', to: '/student/applications', icon: FileText },
  { label: 'Interview Schedule', to: '/student/interviews', icon: CalendarClock },
  { label: 'My Profile', to: '/student/profile', icon: UserCircle2 },
];

const ADMIN_NAV = [
  { label: 'Overview', to: '/admin', icon: LayoutDashboard, end: true },
  { label: 'Manage Jobs', to: '/admin/jobs', icon: Briefcase },
  { label: 'Manage Applications', to: '/admin/applications', icon: ClipboardCheck },
  { label: 'Manage Interviews', to: '/admin/interviews', icon: CalendarClock },
  { label: 'Students', to: '/admin/students', icon: Users },
  { label: 'Placement Analytics', to: '/admin/analytics', icon: BarChart3 },
];

/**
 * Reusable dashboard shell separating Student and Admin navigation cleanly.
 */
export default function DashboardLayout({ role = 'student' }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navItems = role === 'admin' ? ADMIN_NAV : STUDENT_NAV;

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar
        role={role}
        navItems={navItems}
        mobileOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <DashboardTopbar role={role} onOpenSidebar={() => setSidebarOpen(true)} />
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

