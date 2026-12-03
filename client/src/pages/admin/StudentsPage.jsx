import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Eye,
  GraduationCap,
  RefreshCw,
  Search,
  Users,
} from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import { Card, CardContent } from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Modal from '../../components/ui/Modal';
import EmptyState from '../../components/ui/EmptyState';
import Pagination from '../../components/ui/Pagination';
import { getAdminStudentById, getAdminStudents } from '../../services/studentService';
import { extractApiError } from '../../services/authService';
import { formatIstDate } from '../../utils/dateUtils';
import { formatDomainLabel, getStatusVariant } from '../../utils/statusStyles';

const PAGE_SIZE = 10;

export default function StudentsPage() {
  const [students, setStudents] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Search & filters
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [gradYearFilter, setGradYearFilter] = useState('all');
  const [minCgpa, setMinCgpa] = useState('');
  const [maxCgpa, setMaxCgpa] = useState('');
  const [sortOrder, setSortOrder] = useState('newest');
  const [page, setPage] = useState(1);

  // Student details modal
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [selectedStudent, setSelectedStudent] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadStudents = useCallback(async () => {
    setError('');

    if (minCgpa !== '' && (Number.isNaN(Number(minCgpa)) || Number(minCgpa) < 0 || Number(minCgpa) > 10)) {
      setError('Minimum CGPA filter must be between 0 and 10.');
      return;
    }
    if (maxCgpa !== '' && (Number.isNaN(Number(maxCgpa)) || Number(maxCgpa) < 0 || Number(maxCgpa) > 10)) {
      setError('Maximum CGPA filter must be between 0 and 10.');
      return;
    }
    if (minCgpa !== '' && maxCgpa !== '' && Number(minCgpa) > Number(maxCgpa)) {
      setError('Minimum CGPA cannot be greater than Maximum CGPA.');
      return;
    }

    setLoading(true);
    try {
      const params = { page, limit: PAGE_SIZE, sort: sortOrder };
      if (debouncedSearch) params.search = debouncedSearch;
      if (departmentFilter !== 'all') params.department = departmentFilter;
      if (gradYearFilter !== 'all') params.graduationYear = gradYearFilter;
      if (minCgpa !== '') params.minCgpa = minCgpa;
      if (maxCgpa !== '') params.maxCgpa = maxCgpa;

      const data = await getAdminStudents(params);
      setStudents(data.students || []);
      setPagination(data.pagination || { total: 0, page: 1, totalPages: 1 });
    } catch (err) {
      setError(extractApiError(err, 'Unable to load student directory.'));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, departmentFilter, gradYearFilter, minCgpa, maxCgpa, sortOrder]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const handleOpenDetails = async (studentId) => {
    setDetailOpen(true);
    setDetailLoading(true);
    setDetailError('');
    setSelectedStudent(null);
    try {
      const data = await getAdminStudentById(studentId);
      setSelectedStudent(data.student);
    } catch (err) {
      setDetailError(extractApiError(err, 'Unable to load student profile and history.'));
    } finally {
      setDetailLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Students Directory"
        description="Browse registered student accounts, academic eligibility metrics, and application outcomes."
        actions={
          <Button
            variant="outline"
            size="sm"
            icon={RefreshCw}
            onClick={loadStudents}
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
          <Button variant="outline" size="sm" onClick={loadStudents}>
            Retry
          </Button>
        </div>
      )}

      {/* Search & Filters */}
      <Card>
        <CardContent className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-6">
          <Input
            icon={Search}
            placeholder="Search name, email, or roll no..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="lg:col-span-2"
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
          <Select
            value={gradYearFilter}
            onChange={(e) => {
              setGradYearFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Batches' },
              { value: '2025', label: '2025' },
              { value: '2026', label: '2026' },
              { value: '2027', label: '2027' },
              { value: '2028', label: '2028' },
            ]}
          />
          <div className="grid grid-cols-2 gap-2">
            <Input
              type="number"
              min="0"
              max="10"
              step="0.1"
              placeholder="Min CGPA"
              value={minCgpa}
              onChange={(e) => {
                setMinCgpa(e.target.value);
                setPage(1);
              }}
            />
            <Input
              type="number"
              min="0"
              max="10"
              step="0.1"
              placeholder="Max CGPA"
              value={maxCgpa}
              onChange={(e) => {
                setMaxCgpa(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <Select
            value={sortOrder}
            onChange={(e) => {
              setSortOrder(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'newest', label: 'Newest Registered' },
              { value: 'cgpa_desc', label: 'Highest CGPA' },
              { value: 'cgpa_asc', label: 'Lowest CGPA' },
              { value: 'name_asc', label: 'Name (A–Z)' },
              { value: 'oldest', label: 'Oldest Registered' },
            ]}
          />
        </CardContent>
      </Card>

      {/* Directory Table */}
      {loading ? (
        <Card>
          <CardContent className="py-14 text-center text-sm text-slate-500">
            Loading student directory...
          </CardContent>
        </Card>
      ) : students.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No students found"
          description="No registered students matched your current search or filter selection."
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Student</th>
                    <th className="px-5 py-3.5">Roll No &amp; Batch</th>
                    <th className="px-5 py-3.5">CGPA / Backlogs</th>
                    <th className="px-5 py-3.5">Skills</th>
                    <th className="px-5 py-3.5">Applications</th>
                    <th className="px-5 py-3.5">Shortlisted / Selected</th>
                    <th className="px-5 py-3.5 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students.map((student) => {
                    const profile = student.studentProfile;
                    const summary = student.applicationSummary || {};
                    const skills = profile?.skills || [];

                    return (
                      <tr key={student._id} className="hover:bg-slate-50/60">
                        <td className="px-5 py-4">
                          <p className="font-semibold text-slate-900">{student.name}</p>
                          <p className="text-xs text-slate-500">{student.email}</p>
                        </td>
                        <td className="px-5 py-4">
                          {profile ? (
                            <>
                              <p className="font-mono text-xs font-medium text-slate-800">
                                {profile.rollNumber}
                              </p>
                              <p className="text-xs text-slate-500">
                                {profile.department} • {profile.graduationYear}
                              </p>
                            </>
                          ) : (
                            <Badge variant="warning">Profile Missing</Badge>
                          )}
                        </td>
                        <td className="px-5 py-4">
                          {profile ? (
                            <>
                              <p className="font-semibold text-slate-900">
                                {Number(profile.CGPA).toFixed(2)} CGPA
                              </p>
                              <p className="text-xs text-slate-500">
                                {profile.backlogs} backlogs
                              </p>
                            </>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-5 py-4">
                          {skills.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {skills.slice(0, 3).map((skill) => (
                                <Badge key={skill} variant="indigo">
                                  {skill}
                                </Badge>
                              ))}
                              {skills.length > 3 && (
                                <Badge variant="neutral">+{skills.length - 3}</Badge>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">No skills</span>
                          )}
                        </td>
                        <td className="px-5 py-4 font-semibold text-slate-900">
                          {summary.totalApplications ?? 0}
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex flex-wrap gap-1.5">
                            <Badge variant="indigo">
                              {summary.shortlisted ?? 0} Shortlisted
                            </Badge>
                            <Badge variant="success">
                              {summary.selected ?? 0} Selected
                            </Badge>
                          </div>
                        </td>
                        <td className="px-5 py-4 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            icon={Eye}
                            onClick={() => handleOpenDetails(student._id)}
                          >
                            View
                          </Button>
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

      {/* Student Details & Application History Modal */}
      <Modal
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title="Student Profile & Application History"
        description="Academic profile, skills, and complete campus placement submissions."
        size="xl"
        footer={
          <Button variant="outline" size="sm" onClick={() => setDetailOpen(false)}>
            Close
          </Button>
        }
      >
        {detailLoading ? (
          <p className="py-10 text-center text-sm text-slate-500">Loading student details...</p>
        ) : detailError ? (
          <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{detailError}</span>
          </div>
        ) : (
          selectedStudent && (
            <div className="space-y-6">
              {/* Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-900 text-sm font-bold text-white">
                    <GraduationCap className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      {selectedStudent.name}
                    </h3>
                    <p className="text-xs text-slate-500">{selectedStudent.email}</p>
                  </div>
                </div>
                <Badge variant={selectedStudent.isActive ? 'success' : 'neutral'}>
                  {selectedStudent.isActive ? 'Active Student' : 'Inactive'}
                </Badge>
              </div>

              {/* Academic Profile */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 p-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Academic Details
                  </h4>
                  {selectedStudent.studentProfile ? (
                    <dl className="mt-3 space-y-1.5 text-xs text-slate-600">
                      <div className="flex justify-between">
                        <dt>Roll Number</dt>
                        <dd className="font-mono font-semibold text-slate-900">
                          {selectedStudent.studentProfile.rollNumber}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>Department</dt>
                        <dd className="font-semibold text-slate-900">
                          {selectedStudent.studentProfile.department}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>Graduation Year</dt>
                        <dd className="font-semibold text-slate-900">
                          {selectedStudent.studentProfile.graduationYear}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>CGPA</dt>
                        <dd className="font-semibold text-slate-900">
                          {Number(selectedStudent.studentProfile.CGPA).toFixed(2)}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>Active Backlogs</dt>
                        <dd className="font-semibold text-slate-900">
                          {selectedStudent.studentProfile.backlogs}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>Phone</dt>
                        <dd className="font-semibold text-slate-900">
                          {selectedStudent.studentProfile.phoneNumber || 'Not provided'}
                        </dd>
                      </div>
                    </dl>
                  ) : (
                    <p className="mt-3 text-xs text-slate-500">
                      No StudentProfile record found for this account.
                    </p>
                  )}
                </div>

                {/* Skills & Summary */}
                <div className="space-y-4">
                  <div className="rounded-xl border border-slate-200 p-4">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Application Summary
                    </h4>
                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-lg bg-slate-50 p-2.5">
                        <span className="text-slate-500">Total</span>
                        <p className="text-base font-bold text-slate-900">
                          {selectedStudent.applicationSummary?.totalApplications ?? 0}
                        </p>
                      </div>
                      <div className="rounded-lg bg-indigo-50 p-2.5">
                        <span className="text-indigo-700">Shortlisted</span>
                        <p className="text-base font-bold text-indigo-900">
                          {selectedStudent.applicationSummary?.shortlisted ?? 0}
                        </p>
                      </div>
                      <div className="rounded-lg bg-emerald-50 p-2.5">
                        <span className="text-emerald-700">Selected</span>
                        <p className="text-base font-bold text-emerald-900">
                          {selectedStudent.applicationSummary?.selected ?? 0}
                        </p>
                      </div>
                      <div className="rounded-lg bg-rose-50 p-2.5">
                        <span className="text-rose-700">Rejected</span>
                        <p className="text-base font-bold text-rose-900">
                          {selectedStudent.applicationSummary?.rejected ?? 0}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 p-4">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Skills
                    </h4>
                    {selectedStudent.studentProfile?.skills?.length > 0 ? (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {selectedStudent.studentProfile.skills.map((skill) => (
                          <Badge key={skill} variant="indigo">
                            {skill}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-slate-500">No skills listed.</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Application History */}
              <div>
                <h4 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Application History ({selectedStudent.applications?.length || 0})
                </h4>
                {!selectedStudent.applications || selectedStudent.applications.length === 0 ? (
                  <p className="rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-4 text-center text-xs text-slate-500">
                    This student has not applied to any jobs yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 bg-slate-50 font-semibold uppercase tracking-wider text-slate-500">
                        <tr>
                          <th className="px-4 py-2.5">Role &amp; Company</th>
                          <th className="px-4 py-2.5">Salary</th>
                          <th className="px-4 py-2.5">Applied On (IST)</th>
                          <th className="px-4 py-2.5">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {selectedStudent.applications.map((app) => (
                          <tr key={app._id}>
                            <td className="px-4 py-3">
                              <p className="font-semibold text-slate-900">
                                {app.job?.title || 'Job Posting'}
                              </p>
                              <p className="text-slate-500">
                                {app.job?.company || '—'}
                                {app.job?.isDeleted ? ' • Archived' : ''}
                              </p>
                            </td>
                            <td className="px-4 py-3 text-slate-700">{app.job?.salary || '—'}</td>
                            <td className="px-4 py-3 text-slate-600">
                              {formatIstDate(app.appliedAt || app.createdAt)}
                            </td>
                            <td className="px-4 py-3">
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
              </div>
            </div>
          )
        )}
      </Modal>
    </div>
  );
}
