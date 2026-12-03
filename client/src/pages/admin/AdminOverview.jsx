import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  BarChart3,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  FolderCheck,
  FolderClosed,
  RefreshCw,
  UserCheck,
  Users,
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
import { getAdminAnalyticsOverview } from '../../services/analyticsService';
import { extractApiError } from '../../services/authService';
import { formatIstDate } from '../../utils/dateUtils';
import { formatDomainLabel, getStatusVariant } from '../../utils/statusStyles';

export default function AdminOverview() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await getAdminAnalyticsOverview({ limit: 5 });
      setData(response);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load placement analytics overview.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const summary = data?.summary || {};
  const breakdown = data?.applicationStatusBreakdown || {};
  const jobTypeDist = data?.jobTypeDistribution || {};
  const departmentStats = data?.departmentStats || [];
  const recentJobs = data?.recentJobs || [];
  const recentApplications = data?.recentApplications || [];
  const recentInterviews = data?.recentInterviews || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Placement Overview — ${user?.name || 'Administrator'}`}
        description="Live placement metrics, job distributions, and student application activity from MongoDB."
        actions={
          <>
            <Button variant="outline" size="sm" icon={RefreshCw} onClick={loadOverview} disabled={loading}>
              Refresh
            </Button>
            <Link to="/admin/interviews">
              <Button variant="outline" size="sm" icon={CalendarClock}>
                Manage Interviews
              </Button>
            </Link>
            <Link to="/admin/jobs">
              <Button variant="primary" size="sm" icon={Briefcase}>
                Manage Jobs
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
        <DashboardSkeleton cardCount={8} />
      ) : (
        data && (
          <>
            {/* Platform & Job KPIs */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                title="Registered Students"
                value={summary.totalStudents ?? 0}
                subtitle="Active student accounts"
                icon={Users}
                tone="indigo"
              />
              <StatCard
                title="Total Jobs"
                value={summary.totalJobs ?? 0}
                subtitle={`${summary.draftJobs ?? 0} draft posting(s)`}
                icon={Briefcase}
                tone="blue"
              />
              <StatCard
                title="Open Jobs"
                value={summary.openJobs ?? 0}
                subtitle="Currently accepting applications"
                icon={FolderCheck}
                tone="emerald"
              />
              <StatCard
                title="Closed Jobs"
                value={summary.closedJobs ?? 0}
                subtitle="Completed or closed drives"
                icon={FolderClosed}
                tone="amber"
              />
            </div>

            {/* Application Pipeline KPIs */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                title="Total Applications"
                value={summary.totalApplications ?? 0}
                subtitle={`${summary.pendingApplications ?? 0} pending review`}
                icon={ClipboardList}
                tone="blue"
              />
              <StatCard
                title="Shortlisted"
                value={summary.shortlistedApplications ?? 0}
                subtitle="Moved forward in hiring"
                icon={UserCheck}
                tone="indigo"
              />
              <StatCard
                title="Selected"
                value={summary.selectedApplications ?? 0}
                subtitle="Final offers extended"
                icon={CheckCircle2}
                tone="emerald"
              />
              <StatCard
                title="Rejected"
                value={summary.rejectedApplications ?? 0}
                subtitle="Not selected"
                icon={XCircle}
                tone="amber"
              />
            </div>

            {/* Breakdowns & Department Analytics */}
            <div className="grid gap-6 lg:grid-cols-3">
              <DistributionCard
                title="Application Status Breakdown"
                description="Distribution across all submitted applications"
                emptyText="No student applications submitted yet."
                items={[
                  { label: 'Applied (Pending)', count: breakdown.applied || 0, tone: 'blue' },
                  { label: 'Shortlisted', count: breakdown.shortlisted || 0, tone: 'indigo' },
                  { label: 'Selected', count: breakdown.selected || 0, tone: 'emerald' },
                  { label: 'Rejected', count: breakdown.rejected || 0, tone: 'rose' },
                ]}
              />

              <DistributionCard
                title="Job Type Distribution"
                description="Active and closed non-deleted job postings"
                emptyText="No job postings created yet."
                items={[
                  { label: 'Full-Time Roles', count: jobTypeDist.fullTime || 0, tone: 'blue' },
                  { label: 'Internships', count: jobTypeDist.internship || 0, tone: 'indigo' },
                ]}
              />

              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle>Department Statistics</CardTitle>
                    <CardDescription>Students and applications by branch</CardDescription>
                  </div>
                  <BarChart3 className="h-4 w-4 text-slate-400" />
                </CardHeader>
                <CardContent className="p-0">
                  {departmentStats.length === 0 ? (
                    <p className="px-6 py-8 text-center text-xs text-slate-500">
                      No department student or application records yet.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-100 bg-slate-50/70 font-semibold uppercase tracking-wider text-slate-500">
                          <tr>
                            <th className="px-4 py-2.5">Dept</th>
                            <th className="px-4 py-2.5">Students</th>
                            <th className="px-4 py-2.5">Apps</th>
                            <th className="px-4 py-2.5">Selected</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {departmentStats.map((dept) => (
                            <tr key={dept.department} className="hover:bg-slate-50/60">
                              <td className="px-4 py-2.5 font-semibold text-slate-900">
                                {dept.department}
                              </td>
                              <td className="px-4 py-2.5 text-slate-600">{dept.studentsCount}</td>
                              <td className="px-4 py-2.5 font-medium text-slate-800">
                                {dept.totalApplications}
                              </td>
                              <td className="px-4 py-2.5 font-semibold text-emerald-700">
                                {dept.selected}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Recent Jobs & Recent Applications */}
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle>Recent Jobs</CardTitle>
                    <CardDescription>Latest non-deleted campus job postings</CardDescription>
                  </div>
                  <Link
                    to="/admin/jobs"
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-500"
                  >
                    Manage all
                  </Link>
                </CardHeader>
                <CardContent className="p-0">
                  {recentJobs.length === 0 ? (
                    <div className="p-6">
                      <EmptyState
                        icon={Briefcase}
                        title="No job postings yet"
                        description="Post your first job drive to begin tracking campus applications."
                      />
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                          <tr>
                            <th className="px-5 py-3">Role &amp; Company</th>
                            <th className="px-5 py-3">Apps</th>
                            <th className="px-5 py-3">Deadline (IST)</th>
                            <th className="px-5 py-3">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {recentJobs.map((job) => (
                            <tr key={job._id} className="hover:bg-slate-50/60">
                              <td className="px-5 py-3.5">
                                <Link
                                  to={`/admin/jobs/${job._id}`}
                                  className="font-medium text-slate-900 hover:text-indigo-600"
                                >
                                  {job.title}
                                </Link>
                                <p className="text-xs text-slate-500">
                                  {job.company} • {formatDomainLabel(job.jobType)}
                                </p>
                              </td>
                              <td className="px-5 py-3.5 font-medium text-slate-700">
                                {job.applicantsCount ?? 0}
                              </td>
                              <td className="px-5 py-3.5 text-xs text-slate-600">
                                {formatIstDate(job.applicationDeadline)}
                              </td>
                              <td className="px-5 py-3.5">
                                <Badge variant={getStatusVariant(job.status)}>
                                  {formatDomainLabel(job.status)}
                                </Badge>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle>Recent Applications</CardTitle>
                    <CardDescription>Latest candidate submissions across drives</CardDescription>
                  </div>
                  <Link
                    to="/admin/analytics"
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-500"
                  >
                    Full analytics
                  </Link>
                </CardHeader>
                <CardContent className="p-0">
                  {recentApplications.length === 0 ? (
                    <div className="p-6">
                      <EmptyState
                        icon={ClipboardList}
                        title="No applications yet"
                        description="Applications submitted by students will appear here in real time."
                      />
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                          <tr>
                            <th className="px-5 py-3">Student</th>
                            <th className="px-5 py-3">Job &amp; Company</th>
                            <th className="px-5 py-3">Applied (IST)</th>
                            <th className="px-5 py-3">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {recentApplications.map((app) => (
                            <tr key={app._id} className="hover:bg-slate-50/60">
                              <td className="px-5 py-3.5">
                                <p className="font-medium text-slate-900">
                                  {app.student?.name || 'Student'}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {app.student?.email || '—'}
                                </p>
                              </td>
                              <td className="px-5 py-3.5">
                                <p className="font-medium text-slate-800">
                                  {app.job?.title || 'Job Posting'}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {app.job?.company || '—'}
                                </p>
                              </td>
                              <td className="px-5 py-3.5 text-xs text-slate-600">
                                {formatIstDate(app.appliedAt || app.createdAt)}
                              </td>
                              <td className="px-5 py-3.5">
                                <Badge variant={getStatusVariant(app.status)}>
                                  {formatDomainLabel(app.status)}
                                </Badge>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Upcoming Interviews */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div className="flex items-center gap-3">
                  <div>
                    <CardTitle>Upcoming Scheduled Interviews</CardTitle>
                    <CardDescription>
                      {summary.upcomingInterviewsCount ?? 0} upcoming interview(s) on calendar
                    </CardDescription>
                  </div>
                </div>
                <Link
                  to="/admin/interviews"
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-500"
                >
                  Manage interviews
                </Link>
              </CardHeader>
              <CardContent className="p-0">
                {recentInterviews.length === 0 ? (
                  <div className="p-6">
                    <EmptyState
                      icon={CalendarClock}
                      title="No upcoming interviews scheduled"
                      description="Schedule interviews from shortlisted or active applications in Manage Interviews."
                      action={
                        <Link to="/admin/interviews">
                          <Button variant="outline" size="sm">
                            Go to Manage Interviews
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
                          <th className="px-5 py-3">Candidate</th>
                          <th className="px-5 py-3">Role &amp; Company</th>
                          <th className="px-5 py-3">Schedule (IST)</th>
                          <th className="px-5 py-3">Mode</th>
                          <th className="px-5 py-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {recentInterviews.map((interview) => (
                          <tr key={interview._id} className="hover:bg-slate-50/60">
                            <td className="px-5 py-3.5">
                              <p className="font-medium text-slate-900">
                                {interview.student?.name || 'Student'}
                              </p>
                              <p className="text-xs text-slate-500">
                                {interview.student?.email || '—'}
                              </p>
                            </td>
                            <td className="px-5 py-3.5">
                              <p className="font-medium text-slate-800">
                                {interview.job?.title || 'Job Posting'}
                              </p>
                              <p className="text-xs text-slate-500">
                                {interview.job?.company || '—'}
                              </p>
                            </td>
                            <td className="px-5 py-3.5 text-xs text-slate-600">
                              <span className="font-medium text-slate-800">
                                {formatIstDate(interview.interviewDate)}
                              </span>{' '}
                              · {interview.interviewTime}
                            </td>
                            <td className="px-5 py-3.5">
                              <Badge variant={getStatusVariant(interview.interviewMode)}>
                                {formatDomainLabel(interview.interviewMode)}
                              </Badge>
                            </td>
                            <td className="px-5 py-3.5">
                              <Badge variant={getStatusVariant(interview.status)}>
                                {formatDomainLabel(interview.status)}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )
      )}
    </div>
  );
}
