/**
 * Normalization, deadline, and academic eligibility helpers for HireTrack jobs & applications.
 */

export const DEFAULT_DEADLINE_UTC_OFFSET_MINUTES = 330; // IST (UTC+05:30)

const ISO_DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_EXPLICIT_OFFSET_REGEX = /([+-])(\d{2}):?(\d{2})$/;

function parseExplicitOffsetMinutes(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (trimmed.endsWith('Z') || trimmed.endsWith('z')) return 0;
  const match = ISO_EXPLICIT_OFFSET_REGEX.exec(trimmed);
  if (!match) return null;
  const sign = match[1] === '-' ? -1 : 1;
  return sign * (Number(match[2]) * 60 + Number(match[3]));
}

/**
 * Normalizes a single department code/name (trimmed uppercase).
 */
export function normalizeDepartment(value) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/\s+/g, ' ').toUpperCase();
}

/**
 * Normalizes a list (or comma-separated string) of departments, deduplicated cleanly.
 */
export function normalizeDepartmentList(values) {
  const rawList = Array.isArray(values)
    ? values
    : typeof values === 'string'
      ? values.split(',')
      : [];

  const seen = new Set();
  const normalized = [];

  for (const item of rawList) {
    const dept = normalizeDepartment(String(item ?? ''));
    if (dept && !seen.has(dept)) {
      seen.add(dept);
      normalized.push(dept);
    }
  }

  return normalized;
}

/**
 * Normalizes a single skill label (trimmed with collapsed internal spaces).
 */
export function normalizeSkill(value) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/\s+/g, ' ');
}

/**
 * Normalizes a list (or comma-separated string) of skills, deduplicating case-insensitively
 * while preserving the first occurrence's casing.
 */
export function normalizeSkillList(values) {
  const rawList = Array.isArray(values)
    ? values
    : typeof values === 'string'
      ? values.split(',')
      : [];

  const seenLower = new Set();
  const normalized = [];

  for (const item of rawList) {
    const skill = normalizeSkill(String(item ?? ''));
    if (!skill) continue;
    const key = skill.toLowerCase();
    if (!seenLower.has(key)) {
      seenLower.add(key);
      normalized.push(skill);
    }
  }

  return normalized;
}

/**
 * Converts a calendar date or Date value into an inclusive end-of-day timestamp (23:59:59.999).
 *
 * - Date-only strings ("YYYY-MM-DD") default to IST (UTC+05:30, +330 min) unless an explicit
 *   utcOffsetMinutes is provided.
 * - Date objects or ISO strings representing midnight (00:00:00.000) in the target timezone
 *   (or in the ISO string's explicit offset) are promoted to 23:59:59.999 of that calendar date.
 * - Non-midnight timestamps (including already-normalized deadlines) are preserved unchanged.
 *
 * @param {Date|string} deadlineInput
 * @param {number} [utcOffsetMinutes] - East-of-UTC offset in minutes (defaults to 330 for IST).
 * @returns {Date|null}
 */
export function normalizeDeadlineToEndOfDay(deadlineInput, utcOffsetMinutes) {
  if (deadlineInput === null || deadlineInput === undefined || deadlineInput === '') {
    return null;
  }

  const explicitInputOffset = parseExplicitOffsetMinutes(deadlineInput);
  const effectiveOffsetMinutes =
    utcOffsetMinutes !== undefined && utcOffsetMinutes !== null
      ? Number(utcOffsetMinutes)
      : explicitInputOffset ?? DEFAULT_DEADLINE_UTC_OFFSET_MINUTES;
  const offsetMs = Number.isFinite(effectiveOffsetMinutes) ? effectiveOffsetMinutes * 60_000 : 0;

  if (typeof deadlineInput === 'string') {
    const trimmed = deadlineInput.trim();
    const dateOnlyMatch = ISO_DATE_ONLY_REGEX.exec(trimmed);
    if (dateOnlyMatch) {
      const year = Number(dateOnlyMatch[1]);
      const month = Number(dateOnlyMatch[2]);
      const day = Number(dateOnlyMatch[3]);
      const probe = new Date(Date.UTC(year, month - 1, day));
      if (
        probe.getUTCFullYear() !== year ||
        probe.getUTCMonth() !== month - 1 ||
        probe.getUTCDate() !== day
      ) {
        return new Date('invalid');
      }
      return new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999) - offsetMs);
    }
  }

  const parsed = deadlineInput instanceof Date ? new Date(deadlineInput.getTime()) : new Date(deadlineInput);
  if (Number.isNaN(parsed.getTime())) {
    return parsed;
  }

  const shifted = new Date(parsed.getTime() + offsetMs);
  const isMidnightInTargetTz =
    shifted.getUTCHours() === 0 &&
    shifted.getUTCMinutes() === 0 &&
    shifted.getUTCSeconds() === 0 &&
    shifted.getUTCMilliseconds() === 0;

  if (isMidnightInTargetTz) {
    const endOfDayTarget = Date.UTC(
      shifted.getUTCFullYear(),
      shifted.getUTCMonth(),
      shifted.getUTCDate(),
      23,
      59,
      59,
      999
    );
    return new Date(endOfDayTarget - offsetMs);
  }

  return parsed;
}

/**
 * Converts a calendar date or Date value into start-of-day (00:00:00.000) in the target
 * timezone (defaults to IST UTC+05:30). Useful for storing calendar-date interview dates
 * and building inclusive IST date-range filters.
 *
 * @param {Date|string} dateInput
 * @param {number} [utcOffsetMinutes]
 * @returns {Date|null}
 */
export function normalizeDateToStartOfDay(dateInput, utcOffsetMinutes) {
  if (dateInput === null || dateInput === undefined || dateInput === '') {
    return null;
  }

  const explicitInputOffset = parseExplicitOffsetMinutes(dateInput);
  const effectiveOffsetMinutes =
    utcOffsetMinutes !== undefined && utcOffsetMinutes !== null
      ? Number(utcOffsetMinutes)
      : explicitInputOffset ?? DEFAULT_DEADLINE_UTC_OFFSET_MINUTES;
  const offsetMs = Number.isFinite(effectiveOffsetMinutes) ? effectiveOffsetMinutes * 60_000 : 0;

  if (typeof dateInput === 'string') {
    const trimmed = dateInput.trim();
    const dateOnlyMatch = ISO_DATE_ONLY_REGEX.exec(trimmed);
    if (dateOnlyMatch) {
      const year = Number(dateOnlyMatch[1]);
      const month = Number(dateOnlyMatch[2]);
      const day = Number(dateOnlyMatch[3]);
      const probe = new Date(Date.UTC(year, month - 1, day));
      if (
        probe.getUTCFullYear() !== year ||
        probe.getUTCMonth() !== month - 1 ||
        probe.getUTCDate() !== day
      ) {
        return new Date('invalid');
      }
      return new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0) - offsetMs);
    }
  }

  const parsed = dateInput instanceof Date ? new Date(dateInput.getTime()) : new Date(dateInput);
  if (Number.isNaN(parsed.getTime())) {
    return parsed;
  }

  const shifted = new Date(parsed.getTime() + offsetMs);
  const startOfDayTarget = Date.UTC(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth(),
    shifted.getUTCDate(),
    0,
    0,
    0,
    0
  );
  return new Date(startOfDayTarget - offsetMs);
}

/**
 * Checks whether an application deadline has passed relative to `now`,
 * ensuring calendar-date deadlines remain inclusive through 23:59:59.999.
 *
 * @param {Date|string} applicationDeadline
 * @param {Date} [now=new Date()]
 * @param {{ utcOffsetMinutes?: number }} [options]
 * @returns {boolean}
 */
export function isDeadlinePassed(applicationDeadline, now = new Date(), options = {}) {
  const effectiveDeadline = normalizeDeadlineToEndOfDay(
    applicationDeadline,
    options.utcOffsetMinutes
  );

  if (!effectiveDeadline || Number.isNaN(effectiveDeadline.getTime())) {
    return true;
  }

  const referenceTime = now instanceof Date ? now.getTime() : new Date(now).getTime();
  return referenceTime > effectiveDeadline.getTime();
}

/**
 * Evaluates whether a student's academic profile meets a job's eligibility criteria.
 * Checks every criterion so all failed reasons are reported together.
 * Empty `job.eligibleDepartments` means the job is open to all departments.
 *
 * @param {object|null} studentProfile
 * @param {object} job
 * @returns {{
 *   isEligible: boolean,
 *   reasons: string[],
 *   checks: {
 *     cgpa: boolean,
 *     backlogs: boolean,
 *     department: boolean,
 *     graduationYear: boolean,
 *   }
 * }}
 */
export function evaluateAcademicEligibility(studentProfile, job) {
  const reasons = [];
  const checks = {
    cgpa: false,
    backlogs: false,
    department: false,
    graduationYear: false,
  };

  if (!studentProfile) {
    return {
      isEligible: false,
      reasons: ['Student academic profile is missing or incomplete.'],
      checks,
    };
  }

  const studentCgpa = Number(studentProfile.CGPA);
  const minCgpa = Number(job?.minimumCGPA ?? 0);
  if (Number.isNaN(studentCgpa) || studentCgpa < minCgpa) {
    const formattedStudentCgpa = Number.isNaN(studentCgpa) ? 'N/A' : studentCgpa.toFixed(2);
    reasons.push(
      `Minimum CGPA required is ${minCgpa.toFixed(2)}, but your CGPA is ${formattedStudentCgpa}.`
    );
  } else {
    checks.cgpa = true;
  }

  const studentBacklogs = Number(studentProfile.backlogs ?? 0);
  const maxBacklogs = Number(job?.maximumBacklogs ?? 0);
  if (Number.isNaN(studentBacklogs) || studentBacklogs > maxBacklogs) {
    reasons.push(
      `Maximum allowed backlogs is ${maxBacklogs}, but you currently have ${studentProfile.backlogs ?? 'unspecified'}.`
    );
  } else {
    checks.backlogs = true;
  }

  const allowedDepartments = normalizeDepartmentList(job?.eligibleDepartments);
  const studentDepartment = normalizeDepartment(studentProfile.department || '');
  if (allowedDepartments.length === 0) {
    checks.department = true;
  } else if (!studentDepartment || !allowedDepartments.includes(studentDepartment)) {
    reasons.push(
      `Open only to ${allowedDepartments.join(', ')} department(s); your department is ${studentDepartment || 'unspecified'}.`
    );
  } else {
    checks.department = true;
  }

  const studentGradYear = Number(studentProfile.graduationYear);
  const requiredGradYear = Number(job?.graduationYear);
  if (Number.isNaN(studentGradYear) || studentGradYear !== requiredGradYear) {
    reasons.push(
      `Eligible only for the ${requiredGradYear} graduating batch; your graduation year is ${studentProfile.graduationYear ?? 'unspecified'}.`
    );
  } else {
    checks.graduationYear = true;
  }

  return {
    isEligible: reasons.length === 0,
    reasons,
    checks,
  };
}

/**
 * Evaluates full application readiness: job availability (not deleted, status === 'open',
 * deadline not expired) plus all academic eligibility criteria.
 *
 * @param {object|null} studentProfile
 * @param {object} job
 * @param {{ now?: Date, utcOffsetMinutes?: number }} [options]
 */
export function evaluateApplicationEligibility(studentProfile, job, options = {}) {
  const availabilityReasons = [];

  if (!job || job.isDeleted) {
    availabilityReasons.push('This job posting is no longer available.');
  } else {
    if (job.status === 'draft') {
      availabilityReasons.push('This job posting is currently a draft and not open for applications.');
    } else if (job.status !== 'open') {
      availabilityReasons.push('This job posting is closed and no longer accepting applications.');
    }

    if (isDeadlinePassed(job.applicationDeadline, options.now, options)) {
      availabilityReasons.push('The application deadline for this job has passed.');
    }
  }

  const academic = evaluateAcademicEligibility(studentProfile, job);
  const reasons = [...availabilityReasons, ...academic.reasons];

  return {
    canApply: reasons.length === 0,
    isAcademicallyEligible: academic.isEligible,
    isJobAcceptingApplications: availabilityReasons.length === 0,
    reasons,
    availabilityReasons,
    academicReasons: academic.reasons,
    checks: academic.checks,
  };
}

