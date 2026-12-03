import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Briefcase,
  Building2,
  CheckCircle2,
  Eye,
  MapPin,
  Search,
  XCircle,
} from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import { Card, CardContent } from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import EmptyState from '../../components/ui/EmptyState';
import Pagination from '../../components/ui/Pagination';
import { getStudentJobs } from '../../services/jobService';
import { applyForJob } from '../../services/applicationService';
import { extractApiError, extractApiErrorDetails } from '../../services/authService';
import { formatIstDate } from '../../utils/dateUtils';
import { formatDomainLabel, getStatusVariant } from '../../utils/statusStyles';

const PAGE_SIZE = 6;

export default function BrowseJobs() {
  const [jobs, setJobs] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Search & filters
  const [searchInput, setSearchInput] = useState('');
  const [locationInput, setLocationInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [debouncedLocation, setDebouncedLocation] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [modeFilter, setModeFilter] = useState('all');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [applyingJobId, setApplyingJobId] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setDebouncedLocation(locationInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, locationInput]);

  const fetchJobs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: PAGE_SIZE };
      if (debouncedSearch) params.search = debouncedSearch;
      if (debouncedLocation) params.location = debouncedLocation;
      if (typeFilter !== 'all') params.jobType = typeFilter;
      if (modeFilter !== 'all') params.workMode = modeFilter;
      if (departmentFilter !== 'all') params.department = departmentFilter;

      const data = await getStudentJobs(params);
      setJobs(data.jobs || []);
      setPagination(data.pagination || { total: 0, page: 1, totalPages: 1 });
    } catch (err) {
      setError(extractApiError(err, 'Unable to load available jobs.'));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, debouncedLocation, typeFilter, modeFilter, departmentFilter]);

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  const handleApply = async (job) => {
    setApplyingJobId(job._id);
    setError('');
    setFeedback('');
    try {
      const data = await applyForJob(job._id);
      setFeedback(`Successfully applied to ${job.title} at ${job.company}.`);
      setJobs((prev) =>
        prev.map((item) =>
          item._id === job._id
            ? {
                ...item,
                hasApplied: true,
                applicationStatus: data.application?.status || 'applied',
                appliedAt: data.application?.appliedAt || new Date().toISOString(),
              }
            : item
        )
      );
    } catch (err) {
      const details = extractApiErrorDetails(err);
      const primary = extractApiError(err, 'Unable to submit application.');
      setError(details.length > 1 ? `${primary} (${details.join(' ')})` : primary);
    } finally {
      setApplyingJobId('');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Browse Jobs"
        description="Explore open campus drives, verify your academic eligibility, and apply directly."
      />

      {feedback && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{feedback}</span>
          </div>
          <Link to="/student/applications" className="font-semibold text-emerald-800 underline">
            View My Applications
          </Link>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Search & Filters */}
      <Card>
        <CardContent className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-6">
          <Input
            icon={Search}
            placeholder="Search job title or company..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="lg:col-span-2"
          />
          <Input
            icon={MapPin}
            placeholder="Filter location..."
            value={locationInput}
            onChange={(e) => setLocationInput(e.target.value)}
          />
          <Select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Types' },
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
          <Select
            value={departmentFilter}
            onChange={(e) => {
              setDepartmentFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Departments' },
              { value: 'CSE', label: 'CSE' },
              { value: 'IT', label: 'IT' },
              { value: 'ECE', label: 'ECE' },
              { value: 'EEE', label: 'EEE' },
              { value: 'MECH', label: 'MECH' },
              { value: 'CIVIL', label: 'CIVIL' },
            ]}
          />
        </CardContent>
      </Card>

      {/* Job Cards */}
      {loading ? (
        <Card>
          <CardContent className="py-14 text-center text-sm text-slate-500">
            Loading open job drives...
          </CardContent>
        </Card>
      ) : jobs.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title="No matching open jobs"
          description="No open job postings matched your current search or filters. Try clearing some filters."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {jobs.map((job) => {
            const canApply = Boolean(job.eligibility?.canApply) && !job.hasApplied;
            const isApplying = applyingJobId === job._id;
            const failureReasons = job.eligibility?.reasons || [];

            return (
              <Card key={job._id} className="flex flex-col justify-between">
                <CardContent className="p-6">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-medium text-indigo-600">
                        <Building2 className="h-3.5 w-3.5" />
                        <span>{job.company}</span>
                      </div>
                      <Link
                        to={`/student/jobs/${job._id}`}
                        className="mt-1 block text-base font-semibold text-slate-900 hover:text-indigo-600"
                      >
                        {job.title}
                      </Link>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="neutral">{formatDomainLabel(job.jobType)}</Badge>
                      <Badge variant="indigo">{formatDomainLabel(job.workMode)}</Badge>
                      {job.hasApplied && (
                        <Badge variant={getStatusVariant(job.applicationStatus || 'applied')}>
                          Applied • {formatDomainLabel(job.applicationStatus || 'applied')}
                        </Badge>
                      )}
                    </div>
                  </div>

                  <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-slate-600">
                    {job.description}
                  </p>

                  {job.requiredSkills && job.requiredSkills.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {job.requiredSkills.map((skill) => (
                        <span
                          key={skill}
                          className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-5 grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-600 sm:grid-cols-3">
                    <div>
                      <span className="block text-slate-400">Salary / Stipend</span>
                      <span className="font-semibold text-slate-900">{job.salary}</span>
                    </div>
                    <div>
                      <span className="block text-slate-400">Min CGPA</span>
                      <span className="font-semibold text-slate-900">
                        {Number(job.minimumCGPA ?? 0).toFixed(2)}
                      </span>
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <span className="block text-slate-400">Deadline (IST)</span>
                      <span className="font-semibold text-slate-900">
                        {formatIstDate(job.applicationDeadline)}
                      </span>
                    </div>
                  </div>

                  {/* Eligibility Summary */}
                  <div className="mt-4">
                    {job.eligibility?.canApply ? (
                      <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>Eligible to apply</span>
                      </div>
                    ) : (
                      <div className="rounded-lg border border-rose-200/80 bg-rose-50/70 p-2.5 text-xs text-rose-700">
                        <div className="flex items-center gap-1.5 font-semibold">
                          <XCircle className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            {job.eligibility?.isDeadlinePassed
                              ? 'Application Deadline Passed'
                              : 'Not Eligible'}
                          </span>
                        </div>
                        {failureReasons.length > 0 && (
                          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[11px]">
                            {failureReasons.map((reason) => (
                              <li key={reason}>{reason}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <MapPin className="h-3.5 w-3.5" />
                      {job.location}
                    </span>

                    <div className="flex items-center gap-2">
                      <Link to={`/student/jobs/${job._id}`}>
                        <Button variant="outline" size="sm" icon={Eye}>
                          Details
                        </Button>
                      </Link>
                      {job.hasApplied ? (
                        <Button variant="outline" size="sm" disabled>
                          Already Applied
                        </Button>
                      ) : (
                        <Button
                          variant={canApply ? 'primary' : 'outline'}
                          size="sm"
                          disabled={!canApply || isApplying}
                          onClick={() => handleApply(job)}
                        >
                          {isApplying
                            ? 'Applying...'
                            : canApply
                              ? 'Apply Now'
                              : 'Unavailable'}
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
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
