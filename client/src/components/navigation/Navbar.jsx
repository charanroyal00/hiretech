import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { LogOut, Menu, X } from 'lucide-react';
import BrandLogo from '../ui/BrandLogo';
import Button from '../ui/Button';
import { useAuth } from '../../context/AuthContext';

/**
 * Responsive public navigation bar adapting to authenticated vs guest state.
 */
export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();

  const dashboardPath = user?.role === 'admin' ? '/admin' : '/student';

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="focus:outline-none">
          <BrandLogo />
        </Link>

        {/* Desktop links */}
        <nav className="hidden items-center gap-6 md:flex">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `text-sm font-medium transition-colors ${
                isActive ? 'text-blue-900' : 'text-slate-600 hover:text-slate-900'
              }`
            }
          >
            Overview
          </NavLink>
          {isAuthenticated && (
            <NavLink
              to={dashboardPath}
              className={({ isActive }) =>
                `text-sm font-medium transition-colors ${
                  isActive ? 'text-blue-900' : 'text-slate-600 hover:text-slate-900'
                }`
              }
            >
              {user?.role === 'admin' ? 'Admin Dashboard' : 'Student Dashboard'}
            </NavLink>
          )}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {isAuthenticated ? (
            <>
              <Link to={dashboardPath}>
                <Button variant="primary" size="sm">
                  Open Workspace
                </Button>
              </Link>
              <Button variant="outline" size="sm" icon={LogOut} onClick={handleLogout}>
                Logout
              </Button>
            </>
          ) : (
            <>
              <Link to="/student/login">
                <Button variant="ghost" size="sm">
                  Student Login
                </Button>
              </Link>
              <Link to="/admin/login">
                <Button variant="outline" size="sm">
                  Admin Login
                </Button>
              </Link>
              <Link to="/register">
                <Button variant="primary" size="sm">
                  Get Started
                </Button>
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu trigger */}
        <button
          type="button"
          aria-label="Toggle navigation menu"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex items-center justify-center rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
          <nav className="flex flex-col gap-2">
            <NavLink
              to="/"
              end
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive ? 'bg-blue-50 text-blue-900' : 'text-slate-600 hover:bg-slate-50'
                }`
              }
            >
              Overview
            </NavLink>
            {isAuthenticated && (
              <NavLink
                to={dashboardPath}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm font-medium ${
                    isActive ? 'bg-blue-50 text-blue-900' : 'text-slate-600 hover:bg-slate-50'
                  }`
                }
              >
                {user?.role === 'admin' ? 'Admin Dashboard' : 'Student Dashboard'}
              </NavLink>
            )}
          </nav>
          <div className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-4">
            {isAuthenticated ? (
              <Button variant="outline" className="w-full" icon={LogOut} onClick={handleLogout}>
                Logout
              </Button>
            ) : (
              <>
                <Link to="/student/login" onClick={() => setMobileOpen(false)}>
                  <Button variant="outline" className="w-full">
                    Student Login
                  </Button>
                </Link>
                <Link to="/admin/login" onClick={() => setMobileOpen(false)}>
                  <Button variant="outline" className="w-full">
                    Admin Login
                  </Button>
                </Link>
                <Link to="/register" onClick={() => setMobileOpen(false)}>
                  <Button variant="primary" className="w-full">
                    Get Started
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
