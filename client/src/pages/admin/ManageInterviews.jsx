import React, { useCallback, useEffect, useState } from 'react';
import {
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  ExternalLink,
  Eye,
  Filter,
  Loader2,
  MapPin,
  Pencil,
  Phone,
  RefreshCw,
  Search,
  Video,
  XCircle,
} from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import { Card, CardContent } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Textarea from '../../components/ui/Textarea';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import EmptyState from '../../components/ui/EmptyState';
import Pagination from '../../components/ui/Pagination';
import {
  cancelAdminInterview,
  getAdminInterviewById,
  getAdminInterviews,
  scheduleAdminInterview,
  updateAdminInterview,
  updateAdminInterviewStatus,
} from '../../services/interviewService';
import { getAdminApplications } from '../../services/applicationService';
import { extractApiError } from '../../services/authService';
import { formatIstDate, formatIstDateTime, toIstDateInputValue } from '../../utils/dateUtils';
import { formatDomainLabel, getStatusVariant } from '../../utils/statusStyles';

const INITIAL_FILTERS = {
  search: '',
  status: 'all',
  interviewMode: 'all',
  startDate: '',
  endDate: '',
  sort: 'date_asc',
};

const MODE_OPTIONS = [
  { value: 'online', label: 'Online (Video Call)' },
  { value: 'offline', label: 'Offline (In-Person)' },
  { value: 'phone', label: 'Phone Call' },
];

const STATUS_OPTIONS = [
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

function getInitialFormState() {
  return {
    applicationId: '',
    interviewDate: toIstDateInputValue(new Date()),
    interviewTime: '10:30 AM IST',
    interviewMode: 'online',
    meetingLink: '',
    venue: '',
    status: 'scheduled',
    notes: '',
  };
}

function getSafeExternalHref(url) {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return '';
}

function renderModeIcon(mode) {
  if (mode === 'online') return <Video className="h-3.5 w-3.5 text-indigo-600" />;
  if (mode === 'phone') return <Phone className="h-3.5 w-3.5 text-amber-600" />;
  return <MapPin className="h-3.5 w-3.5 text-slate-600" />;
}

/**
 * Admin Interview Management Page: schedule, search, filter, reschedule,
 * update status, inspect details, and safely cancel interviews.
 */
export default function ManageInterviews() {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [page, setPage] = useState(1);

  const [interviews, setInterviews] = useState([]);
  const [totalInterviews, setTotalInterviews] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Schedule / Edit Modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingInterview, setEditingInterview] = useState(null);
  const [formState, setFormState] = useState(getInitialFormState);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Eligible applications for scheduling
  const [eligibleApps, setEligibleApps] = useState([]);
  const [appsLoading, setAppsLoading] = useState(false);

  // Detail Modal state
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedInterview, setSelectedInterview] = useState(null);

  // Cancel ConfirmDialog state
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  // Per-row quick status update loading
  const [statusUpdatingId, setStatusUpdatingId] = useState('');

  const loadInterviews = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        page,
        limit: 10,
        sort: filters.sort,
      };
      if (filters.search.trim()) params.search = filters.search.trim();
      if (filters.status !== 'all') params.status = filters.status;
      if (filters.interviewMode !== 'all') params.interviewMode = filters.interviewMode;
      if (filters.startDate) params.startDate = filters.startDate;
      if (filters.endDate) params.endDate = filters.endDate;

      const data = await getAdminInterviews(params);
      setInterviews(data.interviews || []);
      setTotalInterviews(data.totalInterviews || 0);
      setTotalPages(data.totalPages || 0);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load scheduled interviews.'));
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    loadInterviews();
  }, [loadInterviews]);

  const loadEligibleApplications = useCallback(async () => {
    setAppsLoading(true);
    try {
      const data = await getAdminApplications({ limit: 50, sort: 'newest' });
      const activeApps = (data.applications || []).filter(
        (app) => app.status !== 'rejected' && app.job && !app.job.isDeleted
      );
      setEligibleApps(activeApps);
    } catch (err) {
      setFormError(extractApiError(err, 'Unable to load applications list.'));
    } finally {
      setAppsLoading(false);
    }
  }, []);

  const handleFilterChange = (field, value) => {
    setPage(1);
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const handleResetFilters = () => {
    setPage(1);
    setFilters(INITIAL_FILTERS);
  };

  const openScheduleModal = async () => {
    setEditingInterview(null);
    setFormState(getInitialFormState());
    setFormError('');
    setFormOpen(true);
    await loadEligibleApplications();
  };

  const openEditModal = (interview) => {
    setEditingInterview(interview);
    setFormError('');
    setFormState({
      applicationId: interview.application?._id || '',
      interviewDate: toIstDateInputValue(interview.interviewDate),
      interviewTime: interview.interviewTime || '',
      interviewMode: interview.interviewMode || 'online',
      meetingLink: interview.meetingLink || '',
      venue: interview.venue || '',
      status: interview.status || 'scheduled',
      notes: interview.notes || '',
    });
    setFormOpen(true);
  };

  const closeFormModal = () => {
    if (submitting) return;
    setFormOpen(false);
    setEditingInterview(null);
    setFormError('');
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!editingInterview && !formState.applicationId) {
      setFormError('Please select a candidate application.');
      return;
    }
    if (!formState.interviewDate) {
      setFormError('Interview date is required.');
      return;
    }
    if (!formState.interviewTime.trim()) {
      setFormError('Interview time is required.');
      return;
    }
    if (formState.interviewMode === 'online' && !formState.meetingLink.trim()) {
      setFormError('Meeting link is required for online interviews.');
      return;
    }
    if (formState.interviewMode === 'offline' && !formState.venue.trim()) {
      setFormError('Venue is required for offline interviews.');
      return;
    }
    if (!formState.meetingLink.trim() && !formState.venue.trim()) {
      setFormError('Provide a meeting link or venue for the interview.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        interviewDate: formState.interviewDate,
        interviewTime: formState.interviewTime.trim(),
        interviewMode: formState.interviewMode,
        meetingLink: formState.meetingLink.trim(),
        venue: formState.venue.trim(),
        notes: formState.notes.trim(),
      };

      if (editingInterview) {
        payload.status = formState.status;
        await updateAdminInterview(editingInterview._id, payload);
        setFeedback('Interview updated successfully.');
      } else {
        payload.applicationId = formState.applicationId;
        await scheduleAdminInterview(payload);
        setFeedback('Interview scheduled successfully.');
      }

      setFormOpen(false);
      setEditingInterview(null);
      await loadInterviews();
    } catch (err) {
      setFormError(extractApiError(err, 'Unable to save interview details.'));
    } finally {
      setSubmitting(false);
    }
  };

  const openDetailModal = async (interview) => {
    setSelectedInterview(interview);
    setDetailOpen(true);
    setDetailLoading(true);
    try {
      const data = await getAdminInterviewById(interview._id);
      if (data.interview) {
        setSelectedInterview(data.interview);
      }
    } catch (err) {
      setError(extractApiError(err, 'Unable to refresh interview details.'));
    } finally {
      setDetailLoading(false);
    }
  };

  const handleQuickMarkCompleted = async (interview) => {
    setStatusUpdatingId(interview._id);
    setError('');
    setFeedback('');
    try {
      await updateAdminInterviewStatus(interview._id, { status: 'completed' });
      setFeedback(`Interview for ${interview.student?.name || 'candidate'} marked as completed.`);
      await loadInterviews();
    } catch (err) {
      setError(extractApiError(err, 'Unable to update interview status.'));
    } finally {
      setStatusUpdatingId('');
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    setError('');
    setFeedback('');
    try {
      await cancelAdminInterview(cancelTarget._id);
      setFeedback(`Interview for ${cancelTarget.student?.name || 'candidate'} has been cancelled.`);
      setCancelTarget(null);
      await loadInterviews();
    } catch (err) {
      setError(extractApiError(err, 'Unable to cancel interview.'));
    } finally {
      setCancelling(false);
    }
  };

  const hasActiveFilters =
    filters.search.trim() !== '' ||
    filters.status !== 'all' ||
    filters.interviewMode !== 'all' ||
    filters.startDate !== '' ||
    filters.endDate !== '';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Manage Interviews"
        description="Schedule, reschedule, and track candidate interviews across active placement drives."
        actions={
          <>
            <Button variant="outline" size="sm" icon={RefreshCw} onClick={loadInterviews}>
              Refresh
            </Button>
            <Button size="sm" icon={CalendarPlus} onClick={openScheduleModal}>
              Schedule Interview
            </Button>
          </>
        }
      />

      {feedback && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback('')}
            className="text-xs font-medium text-emerald-700 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <span>{error}</span>
          <Button variant="outline" size="sm" onClick={loadInterviews}>
            Retry
          </Button>
        </div>
      )}

      {/* Search & Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-6">
            <div className="xl:col-span-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={filters.search}
                  onChange={(e) => handleFilterChange('search', e.target.value)}
                  placeholder="Search student, email, roll no, or job..."
                  aria-label="Search interviews"
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                />
              </div>
            </div>

            <Select
              aria-label="Filter by status"
              value={filters.status}
              onChange={(e) => handleFilterChange('status', e.target.value)}
              options={[
                { value: 'all', label: 'All Statuses' },
                ...STATUS_OPTIONS,
              ]}
            />

            <Select
              aria-label="Filter by interview mode"
              value={filters.interviewMode}
              onChange={(e) => handleFilterChange('interviewMode', e.target.value)}
              options={[
                { value: 'all', label: 'All Modes' },
                { value: 'online', label: 'Online' },
                { value: 'offline', label: 'Offline' },
                { value: 'phone', label: 'Phone' },
              ]}
            />

            <Select
              aria-label="Sort interviews"
              value={filters.sort}
              onChange={(e) => handleFilterChange('sort', e.target.value)}
              options={[
                { value: 'date_asc', label: 'Soonest Date First' },
                { value: 'date_desc', label: 'Latest Date First' },
                { value: 'newest', label: 'Recently Scheduled' },
              ]}
            />

            <div className="flex items-center gap-2">
              {hasActiveFilters && (
                <Button variant="ghost" size="sm" icon={Filter} onClick={handleResetFilters}>
                  Clear
                </Button>
              )}
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2 lg:grid-cols-4">
            <Input
              label="From Date (IST)"
              type="date"
              value={filters.startDate}
              onChange={(e) => handleFilterChange('startDate', e.target.value)}
            />
            <Input
              label="To Date (IST)"
              type="date"
              value={filters.endDate}
              onChange={(e) => handleFilterChange('endDate', e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Interview List */}
      {loading ? (
        <Card>
          <CardContent className="flex items-center justify-center py-14 text-sm text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-600" />
            Loading interviews...
          </CardContent>
        </Card>
      ) : interviews.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title={hasActiveFilters ? 'No matching interviews found' : 'No interviews scheduled yet'}
          description={
            hasActiveFilters
              ? 'Try clearing or adjusting your search and filter criteria.'
              : 'Schedule an interview for a shortlisted or active student application to get started.'
          }
          action={
            hasActiveFilters ? (
              <Button variant="outline" size="sm" onClick={handleResetFilters}>
                Reset Filters
              </Button>
            ) : (
              <Button size="sm" icon={CalendarPlus} onClick={openScheduleModal}>
                Schedule First Interview
              </Button>
            )
          }
        />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Candidate</th>
                  <th className="px-4 py-3">Role &amp; Company</th>
                  <th className="px-4 py-3">Date &amp; Time (IST)</th>
                  <th className="px-4 py-3">Mode &amp; Location</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {interviews.map((item) => {
                  const externalHref = getSafeExternalHref(item.meetingLink);
                  const isRowUpdating = statusUpdatingId === item._id;

                  return (
                    <tr key={item._id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3.5 align-top">
                        <p className="font-semibold text-slate-900">
                          {item.student?.name || 'Unknown Student'}
                        </p>
                        <p className="text-xs text-slate-500">{item.student?.email || '—'}</p>
                        {item.studentProfile?.rollNumber && (
                          <p className="mt-0.5 text-xs font-medium text-indigo-700">
                            {item.studentProfile.rollNumber}
                            {item.studentProfile.department ? ` · ${item.studentProfile.department}` : ''}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <p className="font-medium text-slate-900">
                          {item.job?.title || 'Deleted / Unknown Role'}
                        </p>
                        <p className="text-xs text-slate-500">{item.job?.company || '—'}</p>
                        {item.application?.status && (
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            Application: {formatDomainLabel(item.application.status)}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <p className="font-medium text-slate-900">
                          {formatIstDate(item.interviewDate)}
                        </p>
                        <p className="text-xs text-slate-500">{item.interviewTime}</p>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <div className="flex items-center gap-1.5">
                          {renderModeIcon(item.interviewMode)}
                          <Badge variant={getStatusVariant(item.interviewMode)}>
                            {formatDomainLabel(item.interviewMode)}
                          </Badge>
                        </div>
                        <div className="mt-1 max-w-[220px] truncate text-xs text-slate-600">
                          {item.interviewMode === 'online' ? (
                            externalHref ? (
                              <a
                                href={externalHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline"
                              >
                                Join Link <ExternalLink className="h-3 w-3" />
                              </a>
                            ) : (
                              item.meetingLink || item.venue || '—'
                            )
                          ) : (
                            item.venue || item.meetingLink || '—'
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <Badge variant={getStatusVariant(item.status)}>
                          {formatDomainLabel(item.status)}
                        </Badge>
                      </td>

                      <td className="px-4 py-3.5 align-top text-right">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            icon={Eye}
                            onClick={() => openDetailModal(item)}
                            title="View Details"
                          >
                            View
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            icon={Pencil}
                            onClick={() => openEditModal(item)}
                            title="Edit / Reschedule"
                          >
                            Edit
                          </Button>
                          {item.status === 'scheduled' && (
                            <>
                              <Button
                                variant="secondary"
                                size="sm"
                                icon={CheckCircle2}
                                disabled={isRowUpdating}
                                onClick={() => handleQuickMarkCompleted(item)}
                                title="Mark Interview Completed"
                              >
                                {isRowUpdating ? 'Saving...' : 'Complete'}
                              </Button>
                              <Button
                                variant="danger"
                                size="sm"
                                icon={XCircle}
                                onClick={() => setCancelTarget(item)}
                                title="Cancel Interview"
                              >
                                Cancel
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Pagination
        page={page}
        totalPages={totalPages}
        totalItems={totalInterviews}
        onPageChange={setPage}
      />

      {/* Schedule / Edit Interview Modal */}
      <Modal
        open={formOpen}
        onClose={closeFormModal}
        title={editingInterview ? 'Reschedule / Edit Interview' : 'Schedule New Interview'}
        description={
          editingInterview
            ? `Updating interview for ${editingInterview.student?.name || 'student'} (${editingInterview.job?.title || 'job'})`
            : 'Select a valid non-rejected student application and configure interview schedule details.'
        }
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={closeFormModal} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" form="interview-form" disabled={submitting}>
              {submitting
                ? 'Saving...'
                : editingInterview
                ? 'Save Changes'
                : 'Schedule Interview'}
            </Button>
          </>
        }
      >
        <form id="interview-form" onSubmit={handleFormSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {formError}
            </div>
          )}

          {!editingInterview && (
            <Select
              label="Candidate Application"
              name="applicationId"
              value={formState.applicationId}
              onChange={(e) => setFormState((prev) => ({ ...prev, applicationId: e.target.value }))}
              disabled={appsLoading}
              required
            >
              <option value="">
                {appsLoading
                  ? 'Loading active applications...'
                  : eligibleApps.length === 0
                  ? 'No non-rejected applications available'
                  : 'Select an application...'}
              </option>
              {eligibleApps.map((app) => (
                <option key={app._id} value={app._id}>
                  {app.student?.name || 'Student'} ({app.studentProfile?.rollNumber || app.student?.email || 'No Roll'}) —{' '}
                  {app.job?.title || 'Job'} @ {app.job?.company || 'Company'} [{formatDomainLabel(app.status)}]
                </option>
              ))}
            </Select>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Interview Date (IST)"
              name="interviewDate"
              type="date"
              value={formState.interviewDate}
              onChange={(e) => setFormState((prev) => ({ ...prev, interviewDate: e.target.value }))}
              required
            />
            <Input
              label="Interview Time"
              name="interviewTime"
              type="text"
              placeholder="e.g., 10:30 AM IST"
              value={formState.interviewTime}
              onChange={(e) => setFormState((prev) => ({ ...prev, interviewTime: e.target.value }))}
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Interview Mode"
              name="interviewMode"
              value={formState.interviewMode}
              onChange={(e) => setFormState((prev) => ({ ...prev, interviewMode: e.target.value }))}
              options={MODE_OPTIONS}
            />

            {editingInterview && (
              <Select
                label="Interview Status"
                name="status"
                value={formState.status}
                onChange={(e) => setFormState((prev) => ({ ...prev, status: e.target.value }))}
                options={STATUS_OPTIONS}
              />
            )}
          </div>

          {(formState.interviewMode === 'online' || formState.interviewMode === 'phone') && (
            <Input
              label={
                formState.interviewMode === 'online'
                  ? 'Meeting Link'
                  : 'Dial-in Link / Contact Reference (optional if venue provided)'
              }
              name="meetingLink"
              type="text"
              placeholder="https://meet.google.com/..."
              value={formState.meetingLink}
              onChange={(e) => setFormState((prev) => ({ ...prev, meetingLink: e.target.value }))}
              required={formState.interviewMode === 'online'}
            />
          )}

          {(formState.interviewMode === 'offline' || formState.interviewMode === 'phone') && (
            <Input
              label={
                formState.interviewMode === 'offline'
                  ? 'Interview Venue'
                  : 'Phone Number / Call Instructions'
              }
              name="venue"
              type="text"
              placeholder={
                formState.interviewMode === 'offline'
                  ? 'e.g., Placement Cell Room 204, Main Block'
                  : 'e.g., HR will call candidate on registered phone'
              }
              value={formState.venue}
              onChange={(e) => setFormState((prev) => ({ ...prev, venue: e.target.value }))}
              required={formState.interviewMode === 'offline'}
            />
          )}

          <Textarea
            label="Panel & Candidate Notes (Optional)"
            name="notes"
            rows={3}
            placeholder="Round details, panel instructions, or documents to carry..."
            value={formState.notes}
            onChange={(e) => setFormState((prev) => ({ ...prev, notes: e.target.value }))}
          />
        </form>
      </Modal>

      {/* Interview Detail Modal */}
      <Modal
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title="Interview Details"
        description="Complete candidate, role, and schedule overview."
        size="lg"
        footer={
          <div className="flex w-full items-center justify-between">
            <Button variant="outline" onClick={() => setDetailOpen(false)}>
              Close
            </Button>
            {selectedInterview && (
              <Button
                icon={Pencil}
                onClick={() => {
                  const target = selectedInterview;
                  setDetailOpen(false);
                  openEditModal(target);
                }}
              >
                Edit Interview
              </Button>
            )}
          </div>
        }
      >
        {detailLoading && !selectedInterview ? (
          <div className="py-8 text-center text-sm text-slate-500">Loading details...</div>
        ) : selectedInterview ? (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Candidate</p>
                <p className="mt-1 font-semibold text-slate-900">
                  {selectedInterview.student?.name || 'Unknown'}
                </p>
                <p className="text-xs text-slate-600">{selectedInterview.student?.email || '—'}</p>
                {selectedInterview.studentProfile && (
                  <p className="mt-1 text-xs text-slate-600">
                    Roll: {selectedInterview.studentProfile.rollNumber} ·{' '}
                    {selectedInterview.studentProfile.department} · CGPA{' '}
                    {selectedInterview.studentProfile.CGPA}
                  </p>
                )}
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Job &amp; Company</p>
                <p className="mt-1 font-semibold text-slate-900">
                  {selectedInterview.job?.title || 'Unknown Role'}
                </p>
                <p className="text-xs text-slate-600">
                  {selectedInterview.job?.company || '—'} · {selectedInterview.job?.location || '—'}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Application Status:{' '}
                  {selectedInterview.application?.status
                    ? formatDomainLabel(selectedInterview.application.status)
                    : '—'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 p-3">
                <p className="text-xs text-slate-500">Date &amp; Time (IST)</p>
                <p className="mt-1 font-medium text-slate-900">
                  {formatIstDate(selectedInterview.interviewDate)} at {selectedInterview.interviewTime}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 p-3">
                <p className="text-xs text-slate-500">Mode &amp; Status</p>
                <div className="mt-1 flex items-center gap-2">
                  <Badge variant={getStatusVariant(selectedInterview.interviewMode)}>
                    {formatDomainLabel(selectedInterview.interviewMode)}
                  </Badge>
                  <Badge variant={getStatusVariant(selectedInterview.status)}>
                    {formatDomainLabel(selectedInterview.status)}
                  </Badge>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 p-3">
              <p className="text-xs text-slate-500">
                {selectedInterview.interviewMode === 'online' ? 'Meeting Link' : 'Venue / Contact Info'}
              </p>
              {getSafeExternalHref(selectedInterview.meetingLink) ? (
                <a
                  href={getSafeExternalHref(selectedInterview.meetingLink)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex items-center gap-1.5 font-medium text-indigo-600 hover:underline"
                >
                  {selectedInterview.meetingLink}
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              ) : (
                <p className="mt-1 font-medium text-slate-900">
                  {selectedInterview.venue || selectedInterview.meetingLink || 'Not specified'}
                </p>
              )}
            </div>

            {selectedInterview.notes && (
              <div className="rounded-lg border border-slate-200 p-3">
                <p className="text-xs text-slate-500">Notes</p>
                <p className="mt-1 whitespace-pre-wrap text-slate-700">{selectedInterview.notes}</p>
              </div>
            )}

            <p className="text-xs text-slate-400">
              Scheduled by {selectedInterview.scheduledBy?.name || 'Admin'} · Last updated{' '}
              {formatIstDateTime(selectedInterview.updatedAt)}
            </p>
          </div>
        ) : null}
      </Modal>

      {/* Cancel Interview Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
        loading={cancelling}
        title="Cancel Interview"
        message={
          cancelTarget
            ? `Are you sure you want to cancel the scheduled interview for ${
                cancelTarget.student?.name || 'this candidate'
              } (${cancelTarget.job?.title || 'role'})? Their application history will remain preserved.`
            : ''
        }
        confirmLabel="Cancel Interview"
        cancelLabel="Keep Scheduled"
      />
    </div>
  );
}

