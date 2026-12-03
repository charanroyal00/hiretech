import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, Pencil, Trash2, Users } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Button from '../../components/ui/Button';
import { Card, CardContent } from '../../components/ui/Card';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import JobDetailsCard from '../../components/jobs/JobDetailsCard';
import JobFormModal from '../../components/jobs/JobFormModal';
import {
  deleteAdminJob,
  getAdminJobById,
  updateAdminJob,
  updateAdminJobStatus,
} from '../../services/jobService';
import { extractApiError } from '../../services/authService';
import { formatDomainLabel } from '../../utils/statusStyles';

export default function AdminJobDetailsPage() {
  const { jobId } = useParams();
  const navigate = useNavigate();

  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const loadJob = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getAdminJobById(jobId);
      setJob(data.job);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load job details.'));
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  useEffect(() => {
    loadJob();
  }, [loadJob]);

  const handleUpdate = async (payload) => {
    const data = await updateAdminJob(jobId, payload);
    setJob(data.job);
    setFeedback(data.message || 'Job updated successfully.');
  };

  const handleStatusChange = async (nextStatus) => {
    setUpdatingStatus(true);
    setError('');
    setFeedback('');
    try {
      const data = await updateAdminJobStatus(jobId, nextStatus);
      setJob(data.job);
      setFeedback(data.message || `Status changed to ${formatDomainLabel(nextStatus)}.`);
    } catch (err) {
      setError(extractApiError(err, 'Failed to update job status.'));
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteAdminJob(jobId);
      navigate('/admin/jobs', { replace: true });
    } catch (err) {
      setError(extractApiError(err, 'Failed to delete job posting.'));
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Link to="/admin/jobs">
          <Button variant="ghost" size="sm" icon={ArrowLeft}>
            Back to Manage Jobs
          </Button>
        </Link>
      </div>

      <PageHeader
        title="Job Details"
        description="Inspect full job criteria, applicant volume, and manage posting status."
        actions={
          job && (
            <>
              <Button variant="outline" size="sm" icon={Pencil} onClick={() => setEditOpen(true)}>
                Edit Job
              </Button>
              <Button
                variant="danger"
                size="sm"
                icon={Trash2}
                onClick={() => setDeleteOpen(true)}
              >
                Delete
              </Button>
            </>
          )
        }
      />

      {feedback && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{feedback}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-slate-500">
            Loading job details...
          </CardContent>
        </Card>
      ) : (
        job && (
          <JobDetailsCard
            job={job}
            footer={
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="inline-flex items-center gap-2 text-sm text-slate-700">
                  <Users className="h-4 w-4 text-indigo-600" />
                  <span>
                    Total Applicants:{' '}
                    <strong className="text-slate-900">{job.applicantsCount ?? 0}</strong>
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-slate-500">Set Status:</span>
                  {['open', 'closed', 'draft'].map((status) => (
                    <Button
                      key={status}
                      variant={job.status === status ? 'primary' : 'outline'}
                      size="sm"
                      disabled={updatingStatus || job.status === status}
                      onClick={() => handleStatusChange(status)}
                    >
                      {formatDomainLabel(status)}
                    </Button>
                  ))}
                </div>
              </div>
            }
          />
        )
      )}

      <JobFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        initialJob={job}
        onSubmit={handleUpdate}
      />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Job Posting"
        confirmLabel="Delete Job"
        message={
          job
            ? `Are you sure you want to soft-delete "${job.title}"? It will no longer appear in job listings, while existing application records (${job.applicantsCount ?? 0}) remain preserved.`
            : ''
        }
      />
    </div>
  );
}

