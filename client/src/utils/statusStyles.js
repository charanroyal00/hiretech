/**
 * Maps domain statuses (application stages, job status, placement status)
 * to consistent Badge component variants across Student and Admin dashboards.
 */
const STATUS_VARIANT_MAP = {
  selected: 'success',
  Selected: 'success',
  Placed: 'success',
  completed: 'success',
  Completed: 'success',
  open: 'success',
  Open: 'success',
  shortlisted: 'indigo',
  Shortlisted: 'indigo',
  applied: 'primary',
  Applied: 'primary',
  scheduled: 'primary',
  Scheduled: 'primary',
  'Interview Scheduled': 'primary',
  Upcoming: 'primary',
  online: 'indigo',
  offline: 'neutral',
  phone: 'warning',
  draft: 'warning',
  Draft: 'warning',
  'Under Review': 'warning',
  'Closing Soon': 'warning',
  'In Process': 'warning',
  Unplaced: 'neutral',
  closed: 'neutral',
  Closed: 'neutral',
  cancelled: 'danger',
  Cancelled: 'danger',
  rejected: 'danger',
  Rejected: 'danger',
  Ineligible: 'danger',
};

const LABEL_MAP = {
  'full-time': 'Full-Time',
  internship: 'Internship',
  'on-site': 'On-Site',
  hybrid: 'Hybrid',
  remote: 'Remote',
  open: 'Open',
  closed: 'Closed',
  draft: 'Draft',
  applied: 'Applied',
  shortlisted: 'Shortlisted',
  rejected: 'Rejected',
  selected: 'Selected',
  scheduled: 'Scheduled',
  completed: 'Completed',
  cancelled: 'Cancelled',
  online: 'Online',
  offline: 'Offline',
  phone: 'Phone',
};

export function getStatusVariant(status) {
  return STATUS_VARIANT_MAP[status] || 'neutral';
}

export function formatDomainLabel(value) {
  if (!value) return '—';
  const key = String(value).trim().toLowerCase();
  if (LABEL_MAP[key]) return LABEL_MAP[key];
  return String(value).charAt(0).toUpperCase() + String(value).slice(1);
}
