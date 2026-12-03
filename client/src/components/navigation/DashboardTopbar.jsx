import React from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, Menu } from 'lucide-react';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import { useAuth } from '../../context/AuthContext';

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'HT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Top bar inside Student and Admin dashboards displaying authenticated user info and logout.
 */
export default function DashboardTopbar({ role, onOpenSidebar }) {
  const { user, studentProfile, logout } = useAuth();
  const navigate = useNavigate();

  const displayName = user?.name || 'Authenticated User';
  const metaText =
    role === 'student'
      ? [studentProfile?.department, studentProfile?.rollNumber].filter(Boolean).join(' • ') ||
        user?.email
      : user?.email || 'Placement Administrator';

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white px-4 sm:px-6 lg:px-8">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenSidebar}
          aria-label="Open navigation sidebar"
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <Badge variant={role === 'admin' ? 'primary' : 'indigo'}>
          {role === 'admin' ? 'Admin Session' : 'Student Session'}
        </Badge>
      </div>

      <div className="flex items-center gap-3 sm:gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-900 text-xs font-semibold text-white">
            {getInitials(displayName)}
          </div>
          <div className="hidden sm:block">
            <p className="text-sm font-semibold leading-none text-slate-900">{displayName}</p>
            <p className="mt-1 text-xs leading-none text-slate-500">{metaText}</p>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          icon={LogOut}
          onClick={handleLogout}
          className="border-slate-200"
        >
          <span className="hidden sm:inline">Logout</span>
        </Button>
      </div>
    </header>
  );
}
