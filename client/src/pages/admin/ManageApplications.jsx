import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Eye,
  RefreshCw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import { Card, CardContent } from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Textarea from '../../components/ui/Textarea';
import Modal from '../../components/ui/Modal';
import EmptyState from '../../components/ui/EmptyState';
import Pagination from '../../components/ui/Pagination';
import {
  getAdminApplicationById,
  getAdminApplications,
  updateAdminApplicationStatus,
} from '../../services/applicationService';
import { getAdminJobs } from '../../services/jobService';
import { extractApiError } from '../../services/authService';
import { formatIstDate, formatIstDateTime } from '../../utils/dateUtils';
import { formatDomainLabel, getStatusVariant } from '../../utils/statusStyles';

const PAGE_SIZE = 10;
const STATUS_OPTIONS = [
  { value: 'applied', label: 'Applied' },
  { value: 'shortlisted', label: 'Shortlisted' },
  { value: 'selected', label: 'Selected' },
  { value: 'rejected', label: 'Rejected' },
];

export default function ManageApplications() {
  const [applications, setApplications] = useState([]);
  const [jobsList, setJobsList] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Search, filter, sort
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [jobFilter, setJobFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState('newest');
  const [page, setPage] = useState(1);

  // Detail modal state
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [selectedApplication, setSelectedApplication] = useState(null);

  // Status update modal state (confirmation + optional note)
  const [statusModalApp, setStatusModalApp] = useState(null);
  const [nextStatus, setNextStatus] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [statusError, setStatusError] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Load jobs dropdown for filter
  useEffect(() => {
    let active = true;
    async function loadJobsFilter() {
      try {
        const data = await getAdminJobs({ page: 1, limit: 100 });
        if (active) {
          setJobsList(data.jobs || []);
        }
      } catch {
        // Non-blocking: job filter gracefully defaults to All Jobs
      }
    }
    loadJobsFilter();
    return () => {
      active = false;
    };
  }, []);

  const loadApplications = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: PAGE_SIZE, sort: sortOrder };
      if (debouncedSearch) params.search = debouncedSearch;
      if (statusFilter !== 'all') params.status = statusFilter;
      if (jobFilter !== 'all') params.jobId = jobFilter;

      const data = await getAdminApplications(params);
      setApplications(data.applications || []);
      setPagination(data.pagination || { total: 0, page: 1, totalPages: 1 });
    } catch (err) {
      setError(extractApiError(err, 'Unable to load student applications.'));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, statusFilter, jobFilter, sortOrder]);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  const handleOpenDetails = async (appId) => {
    setDetailModalOpen(true);
    setDetailLoading(true);
    setDetailError('');
    setSelectedApplication(null);
    try {
      const data = await getAdminApplicationById(appId);
      setSelectedApplication(data.application);
    } catch (err) {
      setDetailError(extractApiError(err, 'Unable to load application details.'));
    } finally {
      setDetailLoading(false);
    }
  };

  const handleOpenStatusModal = (app) => {
    setStatusModalApp(app);
    setNextStatus(app.status);
    setStatusNote('');
    setStatusError('');
  };

  const handleConfirmStatusUpdate = async (event) => {
    event.preventDefault();
    if (!statusModalApp) return;
    setStatusError('');

    if (!nextStatus) {
      setStatusError('Please select a target status.');
      return;
    }
    if (nextStatus === statusModalApp.status) {
      setStatusError(`Application is already marked as "${formatDomainLabel(nextStatus)}".`);
      return;
    }

    setUpdatingStatus(true);
    try {
      const data = await updateAdminApplicationStatus(statusModalApp._id, {
        status: nextStatus,
        note: statusNote.trim(),
      });
      setFeedback(data.message || 'Application status updated successfully.');
      setStatusModalApp(null);

      // Update detail view if open for the same application
      if (selectedApplication && selectedApplication._id === data.application._id) {
        setSelectedApplication(data.application);
      }

      await loadApplications();
    } catch (err) {
      setStatusError(extractApiError(err, 'Failed to update application status.'));
    } finally {
      setUpdatingStatus(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Manage Applications"
        description="Review student submissions, inspect academic eligibility, and update recruitment statuses."
        actions={
          <Button
            variant="outline"
            size="sm"
            icon={RefreshCw}
            onClick={loadApplications}
            disabled={loading}
          >
            Refresh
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
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
          <Button variant="outline" size="sm" onClick={loadApplications}>
            Retry
          </Button>
        </div>
      )}

      {/* Search & Filters */}
      <Card>
        <CardContent className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <Input
            icon={Search}
            placeholder="Search student, email, roll no, or job..."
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
              ...STATUS_OPTIONS,
            ]}
          />
          <Select
            value={jobFilter}
            onChange={(e) => {
              setJobFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Jobs' },
              ...jobsList.map((job) => ({
                value: job._id,
                label: `${job.company} — ${job.title}`,
              })),
            ]}
          />
          <Select
            value={sortOrder}
            onChange={(e) => {
              setSortOrder(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'newest', label: 'Newest First' },
              { value: 'oldest', label: 'Oldest First' },
            ]}
          />
        </CardContent>
      </Card>

      {/* Applications Table */}
      {loading ? (
        <Card>
          <CardContent className="py-14 text-center text-sm text-slate-500">
            Loading student applications...
          </CardContent>
        </Card>
      ) : applications.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="No applications found"
          description="No student applications matched your current search or filter criteria."
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Student</th>
                    <th className="px-5 py-3.5">Academic Profile</th>
                    <th className="px-5 py-3.5">Job &amp; Company</th>
                    <th className="px-5 py-3.5">Applied On (IST)</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {applications.map((app) => (
                    <tr key={app._id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-900">
                          {app.student?.name || 'Student'}
                        </p>
                        <p className="text-xs text-slate-500">{app.student?.email || '—'}</p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-mono text-xs font-medium text-slate-800">
                          {app.studentProfile?.rollNumber || '—'}
                        </p>
                        <p className="text-xs text-slate-500">
                          {app.studentProfile?.department || '—'} • CGPA{' '}
                          {app.studentProfile?.CGPA !== undefined
                            ? Number(app.studentProfile.CGPA).toFixed(2)
                            : '—'}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-medium text-slate-900">
                          {app.job?.title || 'Job Posting'}
                        </p>
                        <p className="text-xs text-slate-500">
                          {app.job?.company || '—'}
                          {app.job?.isDeleted ? ' • Archived' : ''}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-600">
                        {formatIstDate(app.appliedAt || app.createdAt)}
                      </td>
                      <td className="px-5 py-4">
                        <Badge variant={getStatusVariant(app.status)}>
                          {formatDomainLabel(app.status)}
                        </Badge>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            icon={Eye}
                            onClick={() => handleOpenDetails(app._id)}
                          >
                            Details
                          </Button>
                          <Button
                            variant="primary"
                            size="sm"
                            icon={SlidersHorizontal}
                            onClick={() => handleOpenStatusModal(app)}
                          >
                            Update
                          </Button>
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

      {/* Application Details & Status History Modal */}
      <Modal
        open={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        title="Application Details"
        description="Complete candidate profile, job information, and status audit history."
        size="xl"
        footer={
          selectedApplication ? (
            <>
              <Button variant="outline" size="sm" onClick={() => setDetailModalOpen(false)}>
                Close
              </Button>
              <Button
                variant="primary"
                size="sm"
                icon={SlidersHorizontal}
                onClick={() => {
                  setDetailModalOpen(false);
                  handleOpenStatusModal(selectedApplication);
                }}
              >
                Update Status
              </Button>
            </>
          ) : (
            <Button variant="outline" size="sm" onClick={() => setDetailModalOpen(false)}>
              Close
            </Button>
          )
        }
      >
        {detailLoading ? (
          <p className="py-10 text-center text-sm text-slate-500">Loading details...</p>
        ) : detailError ? (
          <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{detailError}</span>
          </div>
        ) : (
          selectedApplication && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div>
                  <p className="text-base font-semibold text-slate-900">
                    {selectedApplication.student?.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {selectedApplication.student?.email} •{' '}
                    {selectedApplication.studentProfile?.rollNumber || 'No roll number'}
                  </p>
                </div>
                <Badge variant={getStatusVariant(selectedApplication.status)}>
                  {formatDomainLabel(selectedApplication.status)}
                </Badge>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 p-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Academic Profile
                  </h4>
                  <dl className="mt-3 space-y-1.5 text-xs text-slate-600">
                    <div className="flex justify-between">
                      <dt>Department</dt>
                      <dd className="font-semibold text-slate-900">
                        {selectedApplication.studentProfile?.department || '—'}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt>Graduation Year</dt>
                      <dd className="font-semibold text-slate-900">
                        {selectedApplication.studentProfile?.graduationYear || '—'}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt>CGPA</dt>
                      <dd className="font-semibold text-slate-900">
                        {selectedApplication.studentProfile?.CGPA !== undefined
                          ? Number(selectedApplication.studentProfile.CGPA).toFixed(2)
                          : '—'}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt>Active Backlogs</dt>
                      <dd className="font-semibold text-slate-900">
                        {selectedApplication.studentProfile?.backlogs ?? '—'}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="rounded-xl border border-slate-200 p-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Job Posting
                  </h4>
                  <dl className="mt-3 space-y-1.5 text-xs text-slate-600">
                    <div className="flex justify-between gap-2">
                      <dt>Title</dt>
                      <dd className="text-right font-semibold text-slate-900">
                        {selectedApplication.job?.title || '—'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt>Company</dt>
                      <dd className="font-semibold text-slate-900">
                        {selectedApplication.job?.company || '—'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt>Salary</dt>
                      <dd className="font-semibold text-slate-900">
                        {selectedApplication.job?.salary || '—'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt>Applied On (IST)</dt>
                      <dd className="font-semibold text-slate-900">
                        {formatIstDateTime(
                          selectedApplication.appliedAt || selectedApplication.createdAt
                        )}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>

              {selectedApplication.notes && (
                <div className="rounded-xl border border-slate-200 p-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Applicant Note
                  </h4>
                  <p className="mt-2 text-sm text-slate-700">{selectedApplication.notes}</p>
                </div>
              )}

              {/* Status History */}
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Status Change History
                </h4>
                {!selectedApplication.statusHistory ||
                selectedApplication.statusHistory.length === 0 ? (
                  <p className="mt-2 rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3 text-xs text-slate-500">
                    No status transitions recorded yet (still in initial &ldquo;
                    {formatDomainLabel(selectedApplication.status)}&rdquo; state).
                  </p>
                ) : (
                  <div className="mt-3 space-y-2.5">
                    {selectedApplication.statusHistory.map((entry, idx) => (
                      <div
                        key={`${entry.changedAt}-${idx}`}
                        className="rounded-lg border border-slate-200 bg-slate-50/50 p-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Badge variant={getStatusVariant(entry.previousStatus)}>
                              {formatDomainLabel(entry.previousStatus)}
                            </Badge>
                            <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                            <Badge variant={getStatusVariant(entry.newStatus)}>
                              {formatDomainLabel(entry.newStatus)}
                            </Badge>
                          </div>
                          <span className="inline-flex items-center gap-1 text-slate-500">
                            <Clock className="h-3 w-3" />
                            {formatIstDateTime(entry.changedAt)}
                          </span>
                        </div>
                        <p className="mt-1.5 text-slate-600">
                          Updated by{' '}
                          <span className="font-medium text-slate-800">
                            {entry.changedBy?.name || 'Administrator'}
                          </span>
                          {entry.changedBy?.email ? ` (${entry.changedBy.email})` : ''}
                        </p>
                        {entry.note && (
                          <p className="mt-1 text-slate-700">Note: &ldquo;{entry.note}&rdquo;</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )
        )}
      </Modal>

      {/* Update Status Confirmation Modal */}
      <Modal
        open={Boolean(statusModalApp)}
        onClose={updatingStatus ? undefined : () => setStatusModalApp(null)}
        title="Confirm Status Update"
        description={
          statusModalApp
            ? `${statusModalApp.student?.name} • ${statusModalApp.job?.title} (${statusModalApp.job?.company})`
            : ''
        }
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setStatusModalApp(null)}
              disabled={updatingStatus}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="status-update-form"
              variant="primary"
              size="sm"
              disabled={updatingStatus}
            >
              {updatingStatus ? 'Updating...' : 'Confirm Status Update'}
            </Button>
          </>
        }
      >
        <form id="status-update-form" onSubmit={handleConfirmStatusUpdate} className="space-y-4">
          {statusError && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{statusError}</span>
            </div>
          )}

          {statusModalApp && (
            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
              <span>Current Status:</span>
              <Badge variant={getStatusVariant(statusModalApp.status)}>
                {formatDomainLabel(statusModalApp.status)}
              </Badge>
            </div>
          )}

          <Select
            label="New Application Status"
            name="nextStatus"
            value={nextStatus}
            onChange={(e) => setNextStatus(e.target.value)}
            options={STATUS_OPTIONS}
          />

          <Textarea
            label="Status Note (Optional)"
            name="statusNote"
            rows={3}
            placeholder="Add brief feedback or next-round note for audit history..."
            value={statusNote}
            onChange={(e) => setStatusNote(e.target.value)}
            maxLength={500}
          />
        </form>
      </Modal>
    </div>
  );
}
