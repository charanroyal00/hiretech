import React from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Briefcase,
  CalendarCheck2,
  CheckCircle2,
  GraduationCap,
  ShieldCheck,
} from 'lucide-react';
import Button from '../../components/ui/Button';
import { Card, CardContent } from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import { useAuth } from '../../context/AuthContext';
import { useBackendHealth } from '../../hooks/useBackendHealth';

const STUDENT_FEATURES = [
  'Instant CGPA, branch, and backlog eligibility checks per job drive.',
  'Track every application from submission through final offer.',
  'Centralized interview schedules with round details and timings.',
];

const ADMIN_FEATURES = [
  'Publish and manage campus recruitment drives with clear criteria.',
  'Review student applications and update recruitment stages cleanly.',
  'Monitor department-wise placement rates and recruiter hiring metrics.',
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Build Academic Profile',
    description: 'Students maintain verified CGPA, branch, skills, and resume links in one place.',
    icon: GraduationCap,
  },
  {
    step: '02',
    title: 'Discover Eligible Drives',
    description: 'Automatic eligibility filtering highlights suitable full-time and internship roles.',
    icon: Briefcase,
  },
  {
    step: '03',
    title: 'Coordinate Interviews',
    description: 'Placement teams schedule rounds and update application progress transparently.',
    icon: CalendarCheck2,
  },
  {
    step: '04',
    title: 'Track Placement Outcomes',
    description: 'Real-time analytics give coordinators clear visibility into campus hiring.',
    icon: BarChart3,
  },
];

export default function LandingPage() {
  const health = useBackendHealth();
  const { isAuthenticated, user } = useAuth();

  const dashboardPath = user?.role === 'admin' ? '/admin' : '/student';
  const exploreDashboardTo = isAuthenticated ? dashboardPath : '/login';
  const studentEntryTo =
    isAuthenticated && user?.role === 'student' ? '/student' : '/student/login';
  const adminEntryTo =
    isAuthenticated && user?.role === 'admin' ? '/admin' : '/admin/login';

  return (
    <div>
      {/* Hero Section */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-medium text-indigo-700">
              <span>Campus Placement &amp; Job Application Workspace</span>
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">
              Streamline Campus Placements with <span className="text-blue-900">HireTrack</span>
            </h1>

            <p className="mt-5 text-base leading-relaxed text-slate-600 sm:text-lg">
              A unified job application and placement management platform built for college students
              and placement coordinators—from eligibility discovery to final offer tracking.
            </p>

            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row sm:flex-wrap">
              <Link to={exploreDashboardTo} className="w-full sm:w-auto">
                <Button variant="primary" size="lg" className="w-full sm:w-auto">
                  Explore Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to={studentEntryTo} className="w-full sm:w-auto">
                <Button variant="outline" size="lg" className="w-full sm:w-auto">
                  Student Login
                </Button>
              </Link>
              <Link to={adminEntryTo} className="w-full sm:w-auto">
                <Button variant="secondary" size="lg" className="w-full sm:w-auto">
                  Admin Login
                </Button>
              </Link>
            </div>

            {/* Live Backend Health Verification Pill */}
            <div className="mt-8 inline-flex flex-wrap items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-600">
              <Activity className="h-3.5 w-3.5 text-indigo-600" />
              <span>API Status:</span>
              {health.loading ? (
                <Badge variant="neutral">Checking /api/health...</Badge>
              ) : health.reachable ? (
                <>
                  <Badge variant="success">API Online</Badge>
                  <span className="text-slate-500">
                    DB: {health.data?.database?.configured ? health.data.database.state : 'Not Configured'}
                  </span>
                </>
              ) : (
                <Badge variant="warning">API Offline</Badge>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Dual Role Section */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mb-10 text-center">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Designed for Both Sides of Campus Hiring
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Dedicated portals keep student workflows focused while giving placement officers complete operational clarity.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardContent className="p-7">
              <div className="mb-4 inline-flex rounded-lg bg-blue-50 p-2.5 text-blue-900">
                <GraduationCap className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-semibold text-slate-900">For College Students</h3>
              <p className="mt-1.5 text-sm text-slate-600">
                Discover matching drives, verify academic eligibility upfront, and stay ahead of interview schedules.
              </p>
              <ul className="mt-5 space-y-2.5">
                {STUDENT_FEATURES.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-slate-700">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-6">
                <Link to={studentEntryTo}>
                  <Button variant="primary" size="sm">
                    {isAuthenticated && user?.role === 'student'
                      ? 'Open Student Workspace'
                      : 'Student Login'}
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-7">
              <div className="mb-4 inline-flex rounded-lg bg-indigo-50 p-2.5 text-indigo-600">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-semibold text-slate-900">For Placement Administrators</h3>
              <p className="mt-1.5 text-sm text-slate-600">
                Organize recruiter drives, screen applicants consistently, and monitor placement analytics across branches.
              </p>
              <ul className="mt-5 space-y-2.5">
                {ADMIN_FEATURES.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-slate-700">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-6">
                <Link to={adminEntryTo}>
                  <Button variant="secondary" size="sm">
                    {isAuthenticated && user?.role === 'admin'
                      ? 'Open Admin Workspace'
                      : 'Admin Login'}
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Workflow Overview */}
      <section className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="mb-10 max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              End-to-End Placement Workflow
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Structured stages replace scattered spreadsheets and missed announcements.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.step} className="bg-slate-50/50">
                  <CardContent className="p-5">
                    <div className="flex items-center justify-between">
                      <div className="rounded-lg bg-white p-2 text-blue-900 shadow-xs border border-slate-200">
                        <Icon className="h-4 w-4" />
                      </div>
                      <span className="text-xs font-semibold text-slate-400">{item.step}</span>
                    </div>
                    <h3 className="mt-4 text-sm font-semibold text-slate-900">{item.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.description}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
