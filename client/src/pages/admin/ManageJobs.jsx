import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Briefcase,
  CheckCircle2,
  Eye,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import { Card, CardContent } from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import EmptyState from '../../components/ui/EmptyState';
import Pagination from '../../components/ui/Pagination';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import JobFormModal from '../../components/jobs/JobFormModal';
import {
  createAdminJob,
  deleteAdminJob,
  getAdminJobs,
  updateAdminJob,
  updateAdminJobStatus,
} from '../../services/jobService';
import { extractApiError } from '../../services/authService';
import { formatIstDate } from '../../utils/dateUtils';
import { formatDomainLabel, getStatusVariant } from '../../utils/statusStyles';

const PAGE_SIZE = 8;

export default function ManageJobs() {
  const [jobs, setJobs] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Filters & search
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [modeFilter, setModeFilter] = useState('all');
  const [page, setPage] = useState(1);

  // Modals & row action states
  const [formOpen, setFormOpen] = useState(false);
  const [editingJob, setEditingJob] = useState(null);
  const [deletingJob, setDeletingJob] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [statusUpdatingId, setStatusUpdatingId] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchJobs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: PAGE_SIZE };
      if (debouncedSearch) params.search = debouncedSearch;
      if (statusFilter !== 'all') params.status = statusFilter;
      if (typeFilter !== 'all') params.jobType = typeFilter;
      if (modeFilter !== 'all') params.workMode = modeFilter;

      const data = await getAdminJobs(params);
      setJobs(data.jobs || []);
      setPagination(data.pagination || { total: 0, page: 1, totalPages: 1 });
    } catch (err) {
      setError(extractApiError(err, 'Unable to load job postings.'));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, statusFilter, typeFilter, modeFilter]);

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  const handleOpenCreate = () => {
    setEditingJob(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (job) => {
    setEditingJob(job);
    setFormOpen(true);
  };

  const handleFormSubmit = async (payload) => {
    setFeedback('');
    if (editingJob) {
      const data = await updateAdminJob(editingJob._id, payload);
      setFeedback(data.message || 'Job posting updated successfully.');
    } else {
      const data = await createAdminJob(payload);
      setFeedback(data.message || 'Job posting created successfully.');
      setPage(1);
    }
    await fetchJobs();
  };

  const handleStatusChange = async (jobId, nextStatus) => {
    setStatusUpdatingId(jobId);
    setError('');
    setFeedback('');
    try {
      const data = await updateAdminJobStatus(jobId, nextStatus);
      setJobs((prev) =>
        prev.map((item) => (item._id === jobId ? { ...item, status: data.job.status } : item))
      );
      setFeedback(data.message || `Status updated to ${formatDomainLabel(nextStatus)}.`);
    } catch (err) {
      setError(extractApiError(err, 'Failed to update job status.'));
    } finally {
      setStatusUpdatingId('');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingJob) return;
    setDeleteLoading(true);
    setError('');
    setFeedback('');
    try {
      const data = await deleteAdminJob(deletingJob._id);
      setFeedback(data.message || 'Job posting deleted successfully.');
      setDeletingJob(null);
      if (jobs.length === 1 && page > 1) {
        setPage((prev) => prev - 1);
      } else {
        await fetchJobs();
      }
    } catch (err) {
      setError(extractApiError(err, 'Failed to delete job posting.'));
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Manage Jobs"
        description="Create campus recruitment drives, configure eligibility rules, and monitor applicant volume."
        actions={
          <Button variant="primary" size="sm" icon={Plus} onClick={handleOpenCreate}>
            Post New Job
          </Button>
        }
      />

      {feedback && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{feedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback('')}
            className="font-medium text-emerald-700 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Search & Filters */}
      <Card>
        <CardContent className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <Input
            icon={Search}
            placeholder="Search by title or company..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="lg:col-span-2"
          />
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'open', label: 'Open' },
              { value: 'closed', label: 'Closed' },
              { value: 'draft', label: 'Draft' },
            ]}
          />
          <Select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Job Types' },
              { value: 'full-time', label: 'Full-Time' },
              { value: 'internship', label: 'Internship' },
            ]}
          />
          <Select
            value={modeFilter}
            onChange={(e) => {
              setModeFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Work Modes' },
              { value: 'on-site', label: 'On-Site' },
              { value: 'hybrid', label: 'Hybrid' },
              { value: 'remote', label: 'Remote' },
            ]}
          />
        </CardContent>
      </Card>

      {/* Jobs Table */}
      {loading ? (
        <Card>
          <CardContent className="flex items-center justify-center py-14 text-sm text-slate-500">
            Loading job postings...
          </CardContent>
        </Card>
      ) : jobs.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title="No job postings found"
          description="Create your first campus job posting or adjust your search and filter criteria."
          action={
            <Button variant="primary" size="sm" icon={Plus} onClick={handleOpenCreate}>
              Post New Job
            </Button>
          }
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Company &amp; Role</th>
                    <th className="px-5 py-3.5">Type / Mode</th>
                    <th className="px-5 py-3.5">Salary &amp; Openings</th>
                    <th className="px-5 py-3.5">Min CGPA</th>
                    <th className="px-5 py-3.5">Applicants</th>
                    <th className="px-5 py-3.5">Deadline (IST)</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {jobs.map((job) => (
                    <tr key={job._id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-4">
                        <Link
                          to={`/admin/jobs/${job._id}`}
                          className="font-semibold text-slate-900 hover:text-indigo-600"
                        >
                          {job.title}
                        </Link>
                        <p className="text-xs text-slate-500">
                          {job.company} • {job.location}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-medium text-slate-800">
                          {formatDomainLabel(job.jobType)}
                        </p>
                        <p className="text-xs text-slate-500">{formatDomainLabel(job.workMode)}</p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-medium text-slate-800">{job.salary}</p>
                        <p className="text-xs text-slate-500">{job.openings} openings</p>
                      </td>
                      <td className="px-5 py-4 text-slate-700">
                        {Number(job.minimumCGPA ?? 0).toFixed(2)}
                      </td>
                      <td className="px-5 py-4 font-semibold text-slate-900">
                        {job.applicantsCount ?? 0}
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {formatIstDate(job.applicationDeadline)}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <Badge variant={getStatusVariant(job.status)}>
                            {formatDomainLabel(job.status)}
                          </Badge>
                          <select
                            aria-label={`Change status for ${job.title}`}
                            value={job.status}
                            disabled={statusUpdatingId === job._id}
                            onChange={(e) => handleStatusChange(job._id, e.target.value)}
                            className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 focus:border-indigo-600 focus:outline-none disabled:opacity-50"
                          >
                            <option value="open">Open</option>
                            <option value="closed">Closed</option>
                            <option value="draft">Draft</option>
                          </select>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link to={`/admin/jobs/${job._id}`} title="View details">
                            <Button variant="ghost" size="sm" icon={Eye} aria-label="View details" />
                          </Link>
                          <Button
                            variant="ghost"
                            size="sm"
                            icon={Pencil}
                            aria-label="Edit job"
                            onClick={() => handleOpenEdit(job)}
                          />
                          <Button
                            variant="ghost"
                            size="sm"
                            icon={Trash2}
                            aria-label="Delete job"
                            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                            onClick={() => setDeletingJob(job)}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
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

      <JobFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingJob(null);
        }}
        initialJob={editingJob}
        onSubmit={handleFormSubmit}
      />

      <ConfirmDialog
        open={Boolean(deletingJob)}
        onClose={() => setDeletingJob(null)}
        onConfirm={handleConfirmDelete}
        loading={deleteLoading}
        title="Delete Job Posting"
        confirmLabel="Delete Job"
        message={
          deletingJob
            ? `Are you sure you want to remove "${deletingJob.title}" at ${deletingJob.company}? It will be hidden from listings, while existing student application history (${deletingJob.applicantsCount ?? 0} application(s)) will be preserved.`
            : ''
        }
      />
    </div>
  );
}
