import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Briefcase,
  CheckCircle2,
  ClipboardList,
  RefreshCw,
  Users,
} from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import StatCard from '../../components/ui/StatCard';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import DistributionCard from '../../components/analytics/DistributionCard';
import DashboardSkeleton from '../../components/analytics/DashboardSkeleton';
import {
  getAdminAnalyticsOverview,
  getAdminDepartmentAnalytics,
  getAdminJobAnalytics,
} from '../../services/analyticsService';
import { extractApiError } from '../../services/authService';
import { formatIstDate } from '../../utils/dateUtils';
import { formatDomainLabel, getStatusVariant } from '../../utils/statusStyles';

export default function PlacementAnalytics() {
  const [overview, setOverview] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [jobAnalytics, setJobAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [overviewRes, deptRes, jobRes] = await Promise.all([
        getAdminAnalyticsOverview({ limit: 5 }),
        getAdminDepartmentAnalytics(),
        getAdminJobAnalytics({ limit: 5 }),
      ]);
      setOverview(overviewRes);
      setDepartments(deptRes.departments || []);
      setJobAnalytics(jobRes);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load placement analytics.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const summary = overview?.summary || {};
  const breakdown = overview?.applicationStatusBreakdown || {};
  const jobTypeDist = jobAnalytics?.jobTypeDistribution || {};
  const workModeDist = jobAnalytics?.workModeDistribution || {};
  const topAppliedJobs = jobAnalytics?.topAppliedJobs || [];

  const selectionRate =
    summary.totalApplications > 0
      ? `${Math.round((summary.selectedApplications / summary.totalApplications) * 100)}%`
      : '0%';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Placement Analytics"
        description="Live department conversion metrics, job distributions, and top-applied campus drives."
        actions={
          <Button
            variant="outline"
            size="sm"
            icon={RefreshCw}
            onClick={loadAnalytics}
            disabled={loading}
          >
            Refresh
          </Button>
        }
      />

      {error && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
          <Button variant="outline" size="sm" onClick={loadAnalytics}>
            Retry
          </Button>
        </div>
      )}

      {loading ? (
        <DashboardSkeleton cardCount={4} />
      ) : (
        overview && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                title="Registered Students"
                value={summary.totalStudents ?? 0}
                subtitle="Across all departments"
                icon={Users}
                tone="indigo"
              />
              <StatCard
                title="Active Open Drives"
                value={summary.openJobs ?? 0}
                subtitle={`Out of ${summary.totalJobs ?? 0} non-deleted jobs`}
                icon={Briefcase}
                tone="blue"
              />
              <StatCard
                title="Total Applications"
                value={summary.totalApplications ?? 0}
                subtitle={`${summary.shortlistedApplications ?? 0} shortlisted`}
                icon={ClipboardList}
                tone="amber"
              />
              <StatCard
                title="Offer Selection Rate"
                value={selectionRate}
                subtitle={`${summary.selectedApplications ?? 0} selected out of ${summary.totalApplications ?? 0}`}
                icon={CheckCircle2}
                tone="emerald"
              />
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
              <DistributionCard
                title="Application Status Breakdown"
                description="Live candidate pipeline distribution"
                items={[
                  { label: 'Applied (Pending)', count: breakdown.applied || 0, tone: 'blue' },
                  { label: 'Shortlisted', count: breakdown.shortlisted || 0, tone: 'indigo' },
                  { label: 'Selected', count: breakdown.selected || 0, tone: 'emerald' },
                  { label: 'Rejected', count: breakdown.rejected || 0, tone: 'rose' },
                ]}
              />

              <DistributionCard
                title="Job Type Distribution"
                description="Full-time vs internship drives"
                items={[
                  { label: 'Full-Time', count: jobTypeDist.fullTime || 0, tone: 'blue' },
                  { label: 'Internship', count: jobTypeDist.internship || 0, tone: 'indigo' },
                ]}
              />

              <DistributionCard
                title="Work Mode Distribution"
                description="On-site, hybrid, and remote postings"
                items={[
                  { label: 'On-Site', count: workModeDist.onSite || 0, tone: 'blue' },
                  { label: 'Hybrid', count: workModeDist.hybrid || 0, tone: 'indigo' },
                  { label: 'Remote', count: workModeDist.remote || 0, tone: 'emerald' },
                ]}
              />
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Department-Wise Application Statistics</CardTitle>
                  <CardDescription>
                    Registered students, average CGPA, and application outcomes per department
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                  {departments.length === 0 ? (
                    <p className="px-6 py-10 text-center text-sm text-slate-500">
                      No department records available yet.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                          <tr>
                            <th className="px-5 py-3">Department</th>
                            <th className="px-5 py-3">Students</th>
                            <th className="px-5 py-3">Avg CGPA</th>
                            <th className="px-5 py-3">Apps</th>
                            <th className="px-5 py-3">Shortlisted</th>
                            <th className="px-5 py-3">Selected</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {departments.map((dept) => (
                            <tr key={dept.department} className="hover:bg-slate-50/60">
                              <td className="px-5 py-3.5 font-semibold text-slate-900">
                                {dept.department}
                              </td>
                              <td className="px-5 py-3.5 text-slate-700">{dept.studentsCount}</td>
                              <td className="px-5 py-3.5 text-slate-700">
                                {dept.avgCgpa ? dept.avgCgpa.toFixed(2) : '—'}
                              </td>
                              <td className="px-5 py-3.5 font-medium text-slate-800">
                                {dept.totalApplications}
                              </td>
                              <td className="px-5 py-3.5 text-indigo-700">{dept.shortlisted}</td>
                              <td className="px-5 py-3.5 font-semibold text-emerald-700">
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

              <Card>
                <CardHeader>
                  <CardTitle>Most Applied Job Postings</CardTitle>
                  <CardDescription>
                    Non-deleted jobs ranked by total student applications
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                  {topAppliedJobs.length === 0 ? (
                    <p className="px-6 py-10 text-center text-sm text-slate-500">
                      No job postings created yet.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                          <tr>
                            <th className="px-5 py-3">Role &amp; Company</th>
                            <th className="px-5 py-3">Applicants</th>
                            <th className="px-5 py-3">Deadline (IST)</th>
                            <th className="px-5 py-3">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {topAppliedJobs.map((job) => (
                            <tr key={job._id} className="hover:bg-slate-50/60">
                              <td className="px-5 py-3.5">
                                <Link
                                  to={`/admin/jobs/${job._id}`}
                                  className="font-semibold text-slate-900 hover:text-indigo-600"
                                >
                                  {job.title}
                                </Link>
                                <p className="text-xs text-slate-500">
                                  {job.company} • {job.salary}
                                </p>
                              </td>
                              <td className="px-5 py-3.5 font-semibold text-slate-900">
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
            </div>
          </>
        )
      )}
    </div>
  );
}
