import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Compass, GraduationCap, Lock, Mail, ShieldCheck } from 'lucide-react';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import { useAuth } from '../../context/AuthContext';
import { extractApiError } from '../../services/authService';

const PORTAL_COPY = {
  student: {
    badge: 'Student Portal',
    badgeVariant: 'indigo',
    title: 'Student Login',
    description: 'Sign in with your student account to browse jobs, apply, and track interviews.',
    emailPlaceholder: 'student@campus.edu',
    submitLabel: 'Sign In as Student',
    icon: GraduationCap,
  },
  admin: {
    badge: 'Placement Admin Portal',
    badgeVariant: 'primary',
    title: 'Admin Login',
    description:
      'Sign in with your placement coordinator credentials to manage drives, applicants, and analytics.',
    emailPlaceholder: 'admin@campus.edu',
    submitLabel: 'Sign In as Admin',
    icon: ShieldCheck,
  },
  general: {
    badge: 'Explore Dashboard',
    badgeVariant: 'neutral',
    title: 'Sign in to HireTrack',
    description: 'Select your portal role or sign in with your HireTrack credentials.',
    emailPlaceholder: 'you@campus.edu',
    submitLabel: 'Sign In',
    icon: Compass,
  },
};

export default function LoginPage({ mode = 'general' }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [mismatchTarget, setMismatchTarget] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Clear errors cleanly when switching between /login, /student/login, and /admin/login
  useEffect(() => {
    setError('');
    setMismatchTarget('');
  }, [mode]);

  const activeMode = mode === 'student' || mode === 'admin' ? mode : 'general';
  const copy = PORTAL_COPY[activeMode];
  const PortalIcon = copy.icon;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setMismatchTarget('');

    if (!email.trim() || !password) {
      setError('Please enter both your email and password.');
      return;
    }

    const expectedRole = activeMode === 'general' ? null : activeMode;

    setSubmitting(true);
    try {
      const data = await login({ email: email.trim(), password }, expectedRole);
      const role = data.user?.role;
      const defaultPath = role === 'admin' ? '/admin' : '/student';
      const requestedPath = location.state?.from?.pathname || '';
      const canReturnToRequested =
        requestedPath &&
        ((role === 'admin' && requestedPath.startsWith('/admin')) ||
          (role === 'student' && requestedPath.startsWith('/student')));

      navigate(canReturnToRequested ? requestedPath : defaultPath, { replace: true });
    } catch (err) {
      if (err?.code === 'ROLE_PORTAL_MISMATCH') {
        setError(err.message);
        setMismatchTarget(err.actualRole === 'admin' ? '/admin/login' : '/student/login');
      } else {
        setError(extractApiError(err, 'Unable to sign in. Check your credentials.'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-8rem)] max-w-md items-center px-4 py-12 sm:px-6">
      <Card className="w-full">
        <CardHeader>
          <div className="mb-2 flex items-center justify-between gap-2">
            <Badge variant={copy.badgeVariant} className="inline-flex items-center gap-1.5">
              <PortalIcon className="h-3.5 w-3.5" />
              {copy.badge}
            </Badge>
            {activeMode !== 'general' && (
              <Link
                to="/login"
                className="text-xs font-medium text-slate-500 hover:text-slate-800 hover:underline"
              >
                All portals
              </Link>
            )}
          </div>
          <CardTitle className="text-xl">{copy.title}</CardTitle>
          <CardDescription>{copy.description}</CardDescription>

          {/* Role selection tabs for general Explore Dashboard /login flow */}
          {activeMode === 'general' && (
            <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-1">
              <Link
                to="/student/login"
                className="flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold text-indigo-700 transition-colors hover:bg-white hover:shadow-xs"
              >
                <GraduationCap className="h-3.5 w-3.5" />
                Student Login
              </Link>
              <Link
                to="/admin/login"
                className="flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold text-blue-900 transition-colors hover:bg-white hover:shadow-xs"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Admin Login
              </Link>
            </div>
          )}
        </CardHeader>

        <CardContent>
          {error && (
            <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <div>
                <span>{error}</span>
                {mismatchTarget && (
                  <p className="mt-1">
                    <Link
                      to={mismatchTarget}
                      className="font-semibold text-rose-800 underline hover:text-rose-900"
                    >
                      Switch to {mismatchTarget === '/admin/login' ? 'Admin Login' : 'Student Login'}
                    </Link>
                  </p>
                )}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Institutional Email"
              name="email"
              type="email"
              icon={Mail}
              placeholder={copy.emailPlaceholder}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />

            <Input
              label="Password"
              name="password"
              type="password"
              icon={Lock}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />

            <Button type="submit" variant="primary" className="w-full" disabled={submitting}>
              {submitting ? 'Signing in...' : copy.submitLabel}
            </Button>
          </form>

          <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-center text-xs text-slate-600">
            {activeMode !== 'admin' && (
              <p>
                New student to HireTrack?{' '}
                <Link to="/register" className="font-semibold text-indigo-600 hover:text-indigo-500">
                  Create a student account
                </Link>
              </p>
            )}

            {activeMode === 'student' && (
              <p>
                Placement coordinator?{' '}
                <Link to="/admin/login" className="font-semibold text-blue-900 hover:underline">
                  Go to Admin Login
                </Link>
              </p>
            )}

            {activeMode === 'admin' && (
              <p>
                Looking for the student portal?{' '}
                <Link to="/student/login" className="font-semibold text-indigo-600 hover:underline">
                  Go to Student Login
                </Link>
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
