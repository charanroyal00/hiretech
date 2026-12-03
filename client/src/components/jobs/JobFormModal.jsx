import React, { useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import Modal from '../ui/Modal';
import Input from '../ui/Input';
import Select from '../ui/Select';
import Textarea from '../ui/Textarea';
import Button from '../ui/Button';
import { toIstDateInputValue } from '../../utils/dateUtils';
import { extractApiError } from '../../services/authService';

const DEPARTMENT_OPTIONS = ['CSE', 'IT', 'ECE', 'EEE', 'MECH', 'CIVIL'];

function buildInitialForm(initialJob) {
  if (!initialJob) {
    return {
      title: '',
      company: '',
      description: '',
      location: '',
      jobType: 'full-time',
      workMode: 'on-site',
      salary: '',
      requiredSkillsText: '',
      minimumCGPA: '7.0',
      maximumBacklogs: '0',
      eligibleDepartments: [],
      graduationYear: '2026',
      openings: '1',
      applicationDeadline: '',
      status: 'open',
    };
  }

  return {
    title: initialJob.title || '',
    company: initialJob.company || '',
    description: initialJob.description || '',
    location: initialJob.location || '',
    jobType: initialJob.jobType || 'full-time',
    workMode: initialJob.workMode || 'on-site',
    salary: initialJob.salary || '',
    requiredSkillsText: (initialJob.requiredSkills || []).join(', '),
    minimumCGPA:
      initialJob.minimumCGPA !== undefined ? String(initialJob.minimumCGPA) : '0',
    maximumBacklogs:
      initialJob.maximumBacklogs !== undefined ? String(initialJob.maximumBacklogs) : '0',
    eligibleDepartments: initialJob.eligibleDepartments || [],
    graduationYear:
      initialJob.graduationYear !== undefined ? String(initialJob.graduationYear) : '2026',
    openings: initialJob.openings !== undefined ? String(initialJob.openings) : '1',
    applicationDeadline: toIstDateInputValue(initialJob.applicationDeadline),
    status: initialJob.status || 'open',
  };
}

/**
 * Reusable Create / Edit Job modal matching the backend Job schema & IST deadline handling.
 */
export default function JobFormModal({ open, onClose, initialJob = null, onSubmit }) {
  const isEditing = Boolean(initialJob);
  const [form, setForm] = useState(() => buildInitialForm(initialJob));
  const [initialDateStr, setInitialDateStr] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      const next = buildInitialForm(initialJob);
      setForm(next);
      setInitialDateStr(next.applicationDeadline);
      setError('');
    }
  }, [open, initialJob]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const toggleDepartment = (dept) => {
    setForm((prev) => {
      const exists = prev.eligibleDepartments.includes(dept);
      return {
        ...prev,
        eligibleDepartments: exists
          ? prev.eligibleDepartments.filter((d) => d !== dept)
          : [...prev.eligibleDepartments, dept],
      };
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (form.title.trim().length < 2 || form.company.trim().length < 2) {
      setError('Job title and company name must be at least 2 characters.');
      return;
    }
    if (form.description.trim().length < 10) {
      setError('Job description must be at least 10 characters.');
      return;
    }
    if (!form.location.trim() || !form.salary.trim()) {
      setError('Location and salary / stipend are required.');
      return;
    }

    const minCgpa = Number(form.minimumCGPA);
    if (form.minimumCGPA === '' || Number.isNaN(minCgpa) || minCgpa < 0 || minCgpa > 10) {
      setError('Minimum CGPA must be a number between 0 and 10.');
      return;
    }

    const maxBacklogs = Number(form.maximumBacklogs);
    if (!Number.isInteger(maxBacklogs) || maxBacklogs < 0) {
      setError('Maximum backlogs must be a non-negative whole number.');
      return;
    }

    const gradYear = Number(form.graduationYear);
    if (!Number.isInteger(gradYear) || gradYear < 2000 || gradYear > 2100) {
      setError('Graduation year must be between 2000 and 2100.');
      return;
    }

    const openings = Number(form.openings);
    if (!Number.isInteger(openings) || openings < 1) {
      setError('Number of openings must be at least 1.');
      return;
    }

    if (!form.applicationDeadline) {
      setError('Application deadline is required.');
      return;
    }

    // Preserve existing stored ISO deadline if unmodified during edit; otherwise send YYYY-MM-DD (IST EOD on backend)
    const deadlineToSend =
      isEditing &&
      initialJob?.applicationDeadline &&
      form.applicationDeadline === initialDateStr
        ? initialJob.applicationDeadline
        : form.applicationDeadline;

    const payload = {
      title: form.title.trim(),
      company: form.company.trim(),
      description: form.description.trim(),
      location: form.location.trim(),
      jobType: form.jobType,
      workMode: form.workMode,
      salary: form.salary.trim(),
      requiredSkills: form.requiredSkillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      minimumCGPA: minCgpa,
      maximumBacklogs: maxBacklogs,
      eligibleDepartments: form.eligibleDepartments,
      graduationYear: gradYear,
      openings,
      applicationDeadline: deadlineToSend,
      status: form.status,
    };

    setSubmitting(true);
    try {
      await onSubmit(payload);
      onClose();
    } catch (err) {
      setError(extractApiError(err, 'Failed to save job posting.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={submitting ? undefined : onClose}
      title={isEditing ? 'Edit Job Posting' : 'Create New Job Posting'}
      description="Configure role details, compensation, eligibility criteria, and IST application deadline."
      size="xl"
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="job-form" variant="primary" size="sm" disabled={submitting}>
            {submitting
              ? isEditing
                ? 'Saving Changes...'
                : 'Creating Job...'
              : isEditing
                ? 'Save Changes'
                : 'Publish Job'}
          </Button>
        </>
      }
    >
      <form id="job-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Job Title"
            name="title"
            placeholder="Software Development Engineer (SDE-1)"
            value={form.title}
            onChange={handleChange}
            required
          />
          <Input
            label="Company Name"
            name="company"
            placeholder="Razorpay"
            value={form.company}
            onChange={handleChange}
            required
          />
        </div>

        <Textarea
          label="Job Description"
          name="description"
          rows={3}
          placeholder="Describe role responsibilities, tech stack, and selection process..."
          value={form.description}
          onChange={handleChange}
          required
        />

        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            label="Location"
            name="location"
            placeholder="Bengaluru"
            value={form.location}
            onChange={handleChange}
            required
          />
          <Select
            label="Job Type"
            name="jobType"
            value={form.jobType}
            onChange={handleChange}
            options={[
              { value: 'full-time', label: 'Full-Time' },
              { value: 'internship', label: 'Internship' },
            ]}
          />
          <Select
            label="Work Mode"
            name="workMode"
            value={form.workMode}
            onChange={handleChange}
            options={[
              { value: 'on-site', label: 'On-Site' },
              { value: 'hybrid', label: 'Hybrid' },
              { value: 'remote', label: 'Remote' },
            ]}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            label="Salary / Stipend"
            name="salary"
            placeholder="18.5 LPA or 60,000 / month"
            value={form.salary}
            onChange={handleChange}
            required
          />
          <Input
            label="Number of Openings"
            name="openings"
            type="number"
            min="1"
            step="1"
            value={form.openings}
            onChange={handleChange}
            required
          />
          <Select
            label="Job Status"
            name="status"
            value={form.status}
            onChange={handleChange}
            options={[
              { value: 'open', label: 'Open' },
              { value: 'closed', label: 'Closed' },
              { value: 'draft', label: 'Draft' },
            ]}
          />
        </div>

        <Input
          label="Required Skills"
          name="requiredSkillsText"
          placeholder="React.js, Node.js, MongoDB, SQL"
          helperText="Enter comma-separated skill names."
          value={form.requiredSkillsText}
          onChange={handleChange}
        />

        <div className="grid gap-4 sm:grid-cols-4">
          <Input
            label="Minimum CGPA"
            name="minimumCGPA"
            type="number"
            min="0"
            max="10"
            step="0.01"
            value={form.minimumCGPA}
            onChange={handleChange}
            required
          />
          <Input
            label="Max Backlogs"
            name="maximumBacklogs"
            type="number"
            min="0"
            step="1"
            value={form.maximumBacklogs}
            onChange={handleChange}
            required
          />
          <Input
            label="Graduation Year"
            name="graduationYear"
            type="number"
            min="2000"
            max="2100"
            step="1"
            value={form.graduationYear}
            onChange={handleChange}
            required
          />
          <Input
            label="Application Deadline"
            name="applicationDeadline"
            type="date"
            helperText="Closes at 11:59 PM IST."
            value={form.applicationDeadline}
            onChange={handleChange}
            required
          />
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-medium text-slate-700">Eligible Branches</span>
            <button
              type="button"
              onClick={() => setForm((prev) => ({ ...prev, eligibleDepartments: [] }))}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-500"
            >
              {form.eligibleDepartments.length === 0
                ? 'Open to All Departments'
                : 'Clear (Allow All Departments)'}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {DEPARTMENT_OPTIONS.map((dept) => {
              const selected = form.eligibleDepartments.includes(dept);
              return (
                <button
                  key={dept}
                  type="button"
                  onClick={() => toggleDepartment(dept)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    selected
                      ? 'border-blue-900 bg-blue-900 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {dept}
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            Leave all branches unselected to make this posting open to all departments.
          </p>
        </div>
      </form>
    </Modal>
  );
}

