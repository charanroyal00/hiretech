import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Award,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileText,
  RefreshCw,
  UserCheck,
  XCircle,
} from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import StatCard from '../../components/ui/StatCard';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import DistributionCard from '../../components/analytics/DistributionCard';
import DashboardSkeleton from '../../components/analytics/DashboardSkeleton';
import { useAuth } from '../../context/AuthContext';
import { getStudentAnalyticsOverview } from '../../services/analyticsService';
import { extractApiError } from '../../services/authService';
import { formatIstDate } from '../../utils/dateUtils';
import { formatDomainLabel, getStatusVariant } from '../../utils/statusStyles';

export default function StudentOverview() {
  const { user, studentProfile } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await getStudentAnalyticsOverview({ limit: 5 });
      setData(response);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load your placement dashboard.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const firstName = user?.name?.split(' ')[0] || 'Student';
  const cgpaValue =
    studentProfile?.CGPA !== undefined ? Number(studentProfile.CGPA).toFixed(2) : '—';
  const backlogsCount = studentProfile?.backlogs ?? 0;

  const summary = data?.summary || {};
  const breakdown = data?.applicationStatusBreakdown || {};
  const recentlyApplied = data?.recentlyAppliedJobs || [];
  const recentlyUpdated = data?.recentlyUpdatedStatuses || [];
  const eligibleOpenJobs = data?.eligibleOpenJobs || [];
  const nextUpcomingInterview = data?.nextUpcomingInterview || null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${firstName}`}
        description="Track your live application statuses, eligible campus drives, and placement progress."
        actions={
          <>
            <Button variant="outline" size="sm" icon={RefreshCw} onClick={loadOverview} disabled={loading}>
              Refresh
            </Button>
            <Link to="/student/jobs">
              <Button variant="primary" size="sm" icon={Briefcase}>
                Browse Jobs
              </Button>
            </Link>
          </>
        }
      />

      {error && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
          <Button variant="outline" size="sm" onClick={loadOverview}>
            Retry
          </Button>
        </div>
      )}

      {loading ? (
        <DashboardSkeleton cardCount={4} />
      ) : (
        data && (
          <>
            {/* Application & Academic KPI Grid */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <StatCard
                title="Total Applications"
                value={summary.totalApplications ?? 0}
                subtitle={`${summary.pendingApplications ?? 0} pending • ${summary.rejectedApplications ?? 0} rejected`}
                icon={FileText}
                tone="blue"
              />
              <StatCard
                title="Pending Review"
                value={summary.pendingApplications ?? 0}
                subtitle="Awaiting coordinator review"
                icon={Clock}
                tone="amber"
              />
              <StatCard
                title="Shortlisted"
                value={summary.shortlistedApplications ?? 0}
                subtitle="Active shortlists"
                icon={UserCheck}
                tone="indigo"
              />
              <StatCard
                title="Selected Offers"
                value={summary.selectedApplications ?? 0}
                subtitle="Final offers received"
                icon={CheckCircle2}
                tone="emerald"
              />
              <StatCard
                title="Rejected"
                value={summary.rejectedApplications ?? 0}
                subtitle="Closed applications"
                icon={XCircle}
                tone="amber"
              />
              <StatCard
                title="Eligible Open Jobs"
                value={summary.eligibleOpenJobsCount ?? 0}
                subtitle={`Out of ${summary.openJobsCount ?? 0} open • CGPA ${cgpaValue} (${backlogsCount} backlogs)`}
                icon={Award}
                tone="blue"
              />
            </div>

            {/* Upcoming Interview Highlight */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <CalendarClock className="h-4 w-4 text-indigo-600" />
                    Upcoming Interviews ({summary.upcomingInterviewsCount ?? 0})
                  </CardTitle>
                  <CardDescription>
                    Your next scheduled interview round and joining details
                  </CardDescription>
                </div>
                <Link
                  to="/student/interviews"
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-500"
                >
                  View schedule
                </Link>
              </CardHeader>
              <CardContent>
                {nextUpcomingInterview ? (
                  <div className="flex flex-col justify-between gap-3 rounded-xl border border-indigo-100 bg-indigo-50/40 p-4 sm:flex-row sm:items-center">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900">
                          {nextUpcomingInterview.job?.title || 'Scheduled Interview'}
                        </p>
                        <Badge variant={getStatusVariant(nextUpcomingInterview.interviewMode)}>
                          {formatDomainLabel(nextUpcomingInterview.interviewMode)}
                        </Badge>
                        <Badge variant={getStatusVariant(nextUpcomingInterview.status)}>
                          {formatDomainLabel(nextUpcomingInterview.status)}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        {nextUpcomingInterview.job?.company || 'Recruiting Company'} ·{' '}
                        <span className="font-medium text-slate-800">
                          {formatIstDate(nextUpcomingInterview.interviewDate)} at{' '}
                          {nextUpcomingInterview.interviewTime}
                        </span>
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {nextUpcomingInterview.meetingLink || nextUpcomingInterview.venue}
                      </p>
                    </div>
                    <Link to="/student/interviews">
                      <Button variant="outline" size="sm">
                        Open Schedule
                      </Button>
                    </Link>
                  </div>
                ) : (
                  <p className="py-2 text-xs text-slate-500">
                    No upcoming interviews scheduled right now. Keep applying to eligible drives!
                  </p>
                )}
              </CardContent>
            </Card>

            <div className="grid gap-6 lg:grid-cols-3">
              {/* Recently Applied Jobs */}
              <Card className="lg:col-span-2">
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle>Recently Applied Jobs</CardTitle>
                    <CardDescription>Your latest campus job applications</CardDescription>
                  </div>
                  <Link
                    to="/student/applications"
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-500"
                  >
                    View all
                  </Link>
                </CardHeader>
                <CardContent className="p-0">
                  {recentlyApplied.length === 0 ? (
                    <div className="p-6">
                      <EmptyState
                        icon={FileText}
                        title="No applications yet"
                        description="Apply to eligible open drives to track your placement progress here."
                        action={
                          <Link to="/student/jobs">
                            <Button variant="primary" size="sm">
                              Browse Open Jobs
                            </Button>
                          </Link>
                        }
                      />
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                          <tr>
                            <th className="px-6 py-3">Role &amp; Company</th>
                            <th className="px-6 py-3">Applied On (IST)</th>
                            <th className="px-6 py-3">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {recentlyApplied.map((app) => {
                            const job = app.job;
                            const linkable = job && !job.isDeleted && job.status === 'open';
                            return (
                              <tr key={app._id} className="hover:bg-slate-50/60">
                                <td className="px-6 py-4">
                                  {linkable ? (
                                    <Link
                                      to={`/student/jobs/${job._id}`}
                                      className="font-medium text-slate-900 hover:text-indigo-600"
                                    >
                                      {job.title}
                                    </Link>
                                  ) : (
                                    <p className="font-medium text-slate-900">
                                      {job?.title || 'Job Posting'}
                                    </p>
                                  )}
                                  <p className="text-xs text-slate-500">
                                    {job?.company || '—'} • {job?.salary || '—'}
                                  </p>
                                </td>
                                <td className="px-6 py-4 text-xs text-slate-600">
                                  {formatIstDate(app.appliedAt || app.createdAt)}
                                </td>
                                <td className="px-6 py-4">
                                  <Badge variant={getStatusVariant(app.status)}>
                                    {formatDomainLabel(app.status)}
                                  </Badge>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Student Application Breakdown */}
              <DistributionCard
                title="Application Breakdown"
                description="Your current application status distribution"
                emptyText="Submit your first application to see status distribution."
                items={[
                  { label: 'Pending (Applied)', count: breakdown.applied || 0, tone: 'blue' },
                  { label: 'Shortlisted', count: breakdown.shortlisted || 0, tone: 'indigo' },
                  { label: 'Selected', count: breakdown.selected || 0, tone: 'emerald' },
                  { label: 'Rejected', count: breakdown.rejected || 0, tone: 'rose' },
                ]}
              />
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              {/* Recently Updated Statuses */}
              <Card>
                <CardHeader>
                  <CardTitle>Recently Updated Statuses</CardTitle>
                  <CardDescription>Latest status updates on your applications</CardDescription>
                </CardHeader>
                <CardContent>
                  {recentlyUpdated.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-500">
                      No application status updates yet.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {recentlyUpdated.map((app) => (
                        <div
                          key={app._id}
                          className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/50 p-3.5"
                        >
                          <div>
                            <p className="text-sm font-semibold text-slate-900">
                              {app.job?.title || 'Job Posting'}
                            </p>
                            <p className="text-xs text-slate-500">
                              {app.job?.company || '—'} • Updated {formatIstDate(app.updatedAt)}
                            </p>
                          </div>
                          <Badge variant={getStatusVariant(app.status)}>
                            {formatDomainLabel(app.status)}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Eligible Open Jobs */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle>Eligible Open Jobs</CardTitle>
                    <CardDescription>Drives matching your academic profile</CardDescription>
                  </div>
                  <Link
                    to="/student/jobs"
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-500"
                  >
                    See all
                  </Link>
                </CardHeader>
                <CardContent>
                  {eligibleOpenJobs.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-500">
                      No eligible open drives available at the moment.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {eligibleOpenJobs.map((job) => (
                        <div
                          key={job._id}
                          className="flex flex-col justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/50 p-3.5 sm:flex-row sm:items-center"
                        >
                          <div>
                            <Link
                              to={`/student/jobs/${job._id}`}
                              className="text-sm font-semibold text-slate-900 hover:text-indigo-600"
                            >
                              {job.title}
                            </Link>
                            <p className="text-xs text-slate-500">
                              {job.company} • {job.salary} • Due {formatIstDate(job.applicationDeadline)}
                            </p>
                          </div>
                          {job.hasApplied ? (
                            <Badge variant={getStatusVariant(job.applicationStatus || 'applied')}>
                              Applied ({formatDomainLabel(job.applicationStatus || 'applied')})
                            </Badge>
                          ) : (
                            <Link to={`/student/jobs/${job._id}`}>
                              <Button variant="outline" size="sm">
                                View &amp; Apply
                              </Button>
                            </Link>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </>
        )
      )}
    </div>
  );
}
