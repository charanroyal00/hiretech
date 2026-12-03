import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, XCircle } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Button from '../../components/ui/Button';
import { Card, CardContent } from '../../components/ui/Card';
import Textarea from '../../components/ui/Textarea';
import JobDetailsCard from '../../components/jobs/JobDetailsCard';
import { getStudentJobById } from '../../services/jobService';
import { applyForJob } from '../../services/applicationService';
import { extractApiError, extractApiErrorDetails } from '../../services/authService';
import { formatIstDate } from '../../utils/dateUtils';
import { formatDomainLabel } from '../../utils/statusStyles';

export default function JobDetailsPage() {
  const { jobId } = useParams();

  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [notes, setNotes] = useState('');
  const [applying, setApplying] = useState(false);

  const loadJob = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getStudentJobById(jobId);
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

  const handleApply = async (event) => {
    event.preventDefault();
    if (!job) return;
    setApplying(true);
    setError('');
    setFeedback('');
    try {
      const data = await applyForJob(job._id, { notes: notes.trim() });
      setFeedback('Your application has been submitted successfully.');
      setJob((prev) =>
        prev
          ? {
              ...prev,
              hasApplied: true,
              applicationStatus: data.application?.status || 'applied',
              appliedAt: data.application?.appliedAt || new Date().toISOString(),
            }
          : prev
      );
    } catch (err) {
      const details = extractApiErrorDetails(err);
      const primary = extractApiError(err, 'Failed to submit application.');
      setError(details.length > 1 ? `${primary} (${details.join(' ')})` : primary);
    } finally {
      setApplying(false);
    }
  };

  const eligibility = job?.eligibility;
  const checks = eligibility?.checks || {};

  return (
    <div className="space-y-6">
      <div>
        <Link to="/student/jobs">
          <Button variant="ghost" size="sm" icon={ArrowLeft}>
            Back to Browse Jobs
          </Button>
        </Link>
      </div>

      <PageHeader
        title="Job Details"
        description="Review role expectations, verify your academic eligibility, and submit your application."
      />

      {feedback && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{feedback}</span>
          </div>
          <Link to="/student/applications" className="font-semibold text-emerald-800 underline">
            Go to My Applications
          </Link>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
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
              <div className="space-y-5">
                {/* Academic Eligibility Checklist */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <h4 className="text-sm font-semibold text-slate-900">Your Eligibility Status</h4>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                      { key: 'cgpa', label: 'CGPA Criterion' },
                      { key: 'backlogs', label: 'Backlog Limit' },
                      { key: 'department', label: 'Department' },
                      { key: 'graduationYear', label: 'Graduation Batch' },
                    ].map((item) => {
                      const passed = Boolean(checks[item.key]);
                      return (
                        <div
                          key={item.key}
                          className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium ${
                            passed
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : 'border-rose-200 bg-rose-50 text-rose-700'
                          }`}
                        >
                          {passed ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0" />
                          ) : (
                            <XCircle className="h-4 w-4 shrink-0" />
                          )}
                          <span>{item.label}</span>
                        </div>
                      );
                    })}
                  </div>

                  {!eligibility?.canApply && eligibility?.reasons?.length > 0 && (
                    <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-rose-700">
                      {eligibility.reasons.map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Application Action */}
                {job.hasApplied ? (
                  <div className="flex flex-col justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        Application Status: {formatDomainLabel(job.applicationStatus || 'applied')}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600">
                        Submitted on {formatIstDate(job.appliedAt)}.
                      </p>
                    </div>
                    <Link to="/student/applications">
                      <Button variant="outline" size="sm">
                        View Application History
                      </Button>
                    </Link>
                  </div>
                ) : (
                  <form onSubmit={handleApply} className="space-y-3">
                    <Textarea
                      label="Application Note (Optional)"
                      name="notes"
                      rows={2}
                      placeholder="Add any brief note or portfolio highlight for the placement cell..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      disabled={!eligibility?.canApply || applying}
                    />
                    <div className="flex justify-end">
                      <Button
                        type="submit"
                        variant={eligibility?.canApply ? 'primary' : 'outline'}
                        disabled={!eligibility?.canApply || applying}
                      >
                        {applying
                          ? 'Submitting Application...'
                          : eligibility?.canApply
                            ? 'Apply for This Job'
                            : 'Not Eligible to Apply'}
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            }
          />
        )
      )}
    </div>
  );
}

