import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, FileText } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import { Card, CardContent } from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import Pagination from '../../components/ui/Pagination';
import { getStudentApplications } from '../../services/applicationService';
import { extractApiError } from '../../services/authService';
import { formatIstDate } from '../../utils/dateUtils';
import { formatDomainLabel, getStatusVariant } from '../../utils/statusStyles';

const STATUS_TABS = [
  { value: 'all', label: 'All' },
  { value: 'applied', label: 'Applied' },
  { value: 'shortlisted', label: 'Shortlisted' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'selected', label: 'Selected' },
];

const PAGE_SIZE = 8;

export default function MyApplications() {
  const [applications, setApplications] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadApplications = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: PAGE_SIZE };
      if (statusFilter !== 'all') params.status = statusFilter;

      const data = await getStudentApplications(params);
      setApplications(data.applications || []);
      setPagination(data.pagination || { total: 0, page: 1, totalPages: 1 });
    } catch (err) {
      setError(extractApiError(err, 'Unable to load your application history.'));
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Applications"
        description="Track every job application you have submitted and review its current recruitment status."
        actions={
          <Link to="/student/jobs">
            <Button variant="primary" size="sm">
              Browse Open Jobs
            </Button>
          </Link>
        }
      />

      {error && (
        <div className="flex items-center gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => {
              setStatusFilter(tab.value);
              setPage(1);
            }}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
              statusFilter === tab.value
                ? 'bg-blue-900 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-slate-500">
            Loading your applications...
          </CardContent>
        </Card>
      ) : applications.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No applications found"
          description={
            statusFilter === 'all'
              ? 'You have not applied to any campus jobs yet. Browse open drives to get started.'
              : `You have no applications with status "${formatDomainLabel(statusFilter)}".`
          }
          action={
            <Link to="/student/jobs">
              <Button variant="primary" size="sm">
                Browse Open Jobs
              </Button>
            </Link>
          }
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-6 py-3.5">Role &amp; Company</th>
                    <th className="px-6 py-3.5">Location &amp; Mode</th>
                    <th className="px-6 py-3.5">Type &amp; Salary</th>
                    <th className="px-6 py-3.5">Applied On (IST)</th>
                    <th className="px-6 py-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {applications.map((app) => {
                    const job = app.job;
                    const isOpenForDetails =
                      job && !job.isDeleted && job.status === 'open';

                    return (
                      <tr key={app._id} className="hover:bg-slate-50/60">
                        <td className="px-6 py-4">
                          {isOpenForDetails ? (
                            <Link
                              to={`/student/jobs/${job._id}`}
                              className="font-semibold text-slate-900 hover:text-indigo-600"
                            >
                              {job.title}
                            </Link>
                          ) : (
                            <p className="font-semibold text-slate-900">
                              {job?.title || 'Job Posting'}
                            </p>
                          )}
                          <p className="text-xs text-slate-500">
                            {job?.company || '—'}
                            {job?.isDeleted
                              ? ' • Archived posting'
                              : job?.status === 'closed'
                                ? ' • Closed'
                                : ''}
                          </p>
                        </td>
                        <td className="px-6 py-4">
                          <p className="text-slate-700">{job?.location || '—'}</p>
                          <p className="text-xs text-slate-500">
                            {formatDomainLabel(job?.workMode)}
                          </p>
                        </td>
                        <td className="px-6 py-4">
                          <p className="font-medium text-slate-800">{job?.salary || '—'}</p>
                          <p className="text-xs text-slate-500">
                            {formatDomainLabel(job?.jobType)}
                          </p>
                        </td>
                        <td className="px-6 py-4 text-slate-600">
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
          </CardContent>
        </Card>
      )}

      <Pagination
        page={pagination.page}
        totalPages={pagination.totalPages}
        totalItems={pagination.total}
        onPageChange={setPage}
      />
    </div>
  );
}
