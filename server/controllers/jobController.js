import mongoose from 'mongoose';
import { Application, Job } from '../models/index.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import {
  normalizeDeadlineToEndOfDay,
  normalizeDepartmentList,
  normalizeSkillList,
} from '../utils/eligibility.js';

const VALID_JOB_TYPES = ['full-time', 'internship'];
const VALID_WORK_MODES = ['remote', 'hybrid', 'on-site'];
const VALID_JOB_STATUSES = ['open', 'closed', 'draft'];

function ensureDatabaseConnected() {
  if (mongoose.connection.readyState !== 1) {
    throw new ApiError(
      503,
      'Database connection is unavailable. Configure MONGO_URI in server/.env.'
    );
  }
}

function ensureValidObjectId(id, label = 'job ID') {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, `Invalid ${label}.`);
  }
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseIntegerField(value, fieldLabel, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  const parsed = Number(value);
  if (
    value === '' ||
    value === null ||
    value === undefined ||
    !Number.isInteger(parsed) ||
    parsed < min ||
    parsed > max
  ) {
    throw new ApiError(
      400,
      max === Number.MAX_SAFE_INTEGER
        ? `${fieldLabel} must be a whole number of at least ${min}.`
        : `${fieldLabel} must be a whole number between ${min} and ${max}.`
    );
  }
  return parsed;
}

function parseNumberField(value, fieldLabel, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  const parsed = Number(value);
  if (
    value === '' ||
    value === null ||
    value === undefined ||
    Number.isNaN(parsed) ||
    !Number.isFinite(parsed) ||
    parsed < min ||
    parsed > max
  ) {
    throw new ApiError(400, `${fieldLabel} must be a number between ${min} and ${max}.`);
  }
  return parsed;
}

/**
 * Validates and normalizes Admin job create/update payloads.
 * Never permits mass-assignment of createdBy, isDeleted, or deletedAt.
 */
function buildValidatedJobPayload(body, { partial = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError(400, 'Request body must be a JSON object.');
  }

  const payload = {};
  const hasField = (field) => Object.prototype.hasOwnProperty.call(body, field);

  const requiredStrings = [
    ['title', 'Job title', 2, 150],
    ['company', 'Company name', 2, 120],
    ['description', 'Job description', 10, 5000],
    ['location', 'Location', 2, 120],
    ['salary', 'Salary or stipend', 1, 100],
  ];

  for (const [field, label, minLen, maxLen] of requiredStrings) {
    if (!partial || hasField(field)) {
      const raw = body[field];
      const trimmed = typeof raw === 'string' ? raw.trim() : '';
      if (trimmed.length < minLen || trimmed.length > maxLen) {
        throw new ApiError(
          400,
          `${label} must be between ${minLen} and ${maxLen} characters.`
        );
      }
      payload[field] = trimmed;
    }
  }

  if (!partial || hasField('jobType')) {
    const rawType = typeof body.jobType === 'string' ? body.jobType.trim().toLowerCase() : '';
    if (!VALID_JOB_TYPES.includes(rawType)) {
      throw new ApiError(400, `Job type must be one of: ${VALID_JOB_TYPES.join(', ')}.`);
    }
    payload.jobType = rawType;
  }

  if (!partial || hasField('workMode')) {
    const rawMode = typeof body.workMode === 'string' ? body.workMode.trim().toLowerCase() : '';
    if (!VALID_WORK_MODES.includes(rawMode)) {
      throw new ApiError(400, `Work mode must be one of: ${VALID_WORK_MODES.join(', ')}.`);
    }
    payload.workMode = rawMode;
  }

  if (!partial || hasField('status')) {
    const rawStatus =
      body.status === undefined && !partial
        ? 'open'
        : typeof body.status === 'string'
          ? body.status.trim().toLowerCase()
          : '';
    if (!VALID_JOB_STATUSES.includes(rawStatus)) {
      throw new ApiError(400, `Job status must be one of: ${VALID_JOB_STATUSES.join(', ')}.`);
    }
    payload.status = rawStatus;
  }

  if (hasField('requiredSkills')) {
    if (!Array.isArray(body.requiredSkills) && typeof body.requiredSkills !== 'string') {
      throw new ApiError(400, 'Required skills must be an array of skill names.');
    }
    payload.requiredSkills = normalizeSkillList(body.requiredSkills);
  } else if (!partial) {
    payload.requiredSkills = [];
  }

  if (hasField('eligibleDepartments')) {
    if (!Array.isArray(body.eligibleDepartments) && typeof body.eligibleDepartments !== 'string') {
      throw new ApiError(400, 'Eligible departments must be an array of department codes.');
    }
    payload.eligibleDepartments = normalizeDepartmentList(body.eligibleDepartments);
  } else if (!partial) {
    payload.eligibleDepartments = [];
  }

  if (!partial || hasField('minimumCGPA')) {
    const value = body.minimumCGPA === undefined && !partial ? 0 : body.minimumCGPA;
    payload.minimumCGPA = parseNumberField(value, 'Minimum CGPA', { min: 0, max: 10 });
  }

  if (!partial || hasField('maximumBacklogs')) {
    const value = body.maximumBacklogs === undefined && !partial ? 0 : body.maximumBacklogs;
    payload.maximumBacklogs = parseIntegerField(value, 'Maximum backlogs', { min: 0 });
  }

  if (!partial || hasField('graduationYear')) {
    payload.graduationYear = parseIntegerField(body.graduationYear, 'Graduation year', {
      min: 2000,
      max: 2100,
    });
  }

  if (!partial || hasField('openings')) {
    const value = body.openings === undefined && !partial ? 1 : body.openings;
    payload.openings = parseIntegerField(value, 'Number of openings', { min: 1 });
  }

  if (!partial || hasField('applicationDeadline')) {
    const normalizedDeadline = normalizeDeadlineToEndOfDay(body.applicationDeadline);
    if (!normalizedDeadline || Number.isNaN(normalizedDeadline.getTime())) {
      throw new ApiError(400, 'Application deadline must be a valid date.');
    }
    payload.applicationDeadline = normalizedDeadline;
  }

  if (partial && Object.keys(payload).length === 0) {
    throw new ApiError(400, 'Provide at least one valid job field to update.');
  }

  return payload;
}

/**
 * Fetches applicant counts for an array of Job documents in a single aggregation query.
 */
async function attachApplicantCounts(jobs) {
  if (!jobs.length) return [];

  const jobIds = jobs.map((job) => job._id);
  const counts = await Application.aggregate([
    { $match: { job: { $in: jobIds } } },
    { $group: { _id: '$job', count: { $sum: 1 } } },
  ]);

  const countMap = new Map(counts.map((item) => [item._id.toString(), item.count]));

  return jobs.map((job) => {
    const obj = typeof job.toObject === 'function' ? job.toObject() : job;
    return {
      ...obj,
      applicantsCount: countMap.get(obj._id.toString()) || 0,
    };
  });
}

/**
 * POST /api/admin/jobs
 * Creates a new campus job posting owned by the authenticated admin.
 */
export const createAdminJob = asyncHandler(async (req, res) => {
  ensureDatabaseConnected();

  const payload = buildValidatedJobPayload(req.body, { partial: false });
  const job = await Job.create({
    ...payload,
    createdBy: req.user._id,
  });

  res.status(201).json({
    success: true,
    message: 'Job posting created successfully.',
    job: {
      ...job.toObject(),
      applicantsCount: 0,
    },
  });
});

/**
 * GET /api/admin/jobs
 * Lists non-deleted jobs with optional search (title/company), filters, and applicant counts.
 */
export const getAdminJobs = asyncHandler(async (req, res) => {
  ensureDatabaseConnected();

  const { search, status, jobType, workMode, page = '1', limit = '50' } = req.query;
  const filter = {};

  if (status && status !== 'all') {
    const normalizedStatus = String(status).trim().toLowerCase();
    if (!VALID_JOB_STATUSES.includes(normalizedStatus)) {
      throw new ApiError(400, `Invalid status filter. Use: ${VALID_JOB_STATUSES.join(', ')}.`);
    }
    filter.status = normalizedStatus;
  }

  if (jobType && jobType !== 'all') {
    const normalizedType = String(jobType).trim().toLowerCase();
    if (!VALID_JOB_TYPES.includes(normalizedType)) {
      throw new ApiError(400, `Invalid jobType filter. Use: ${VALID_JOB_TYPES.join(', ')}.`);
    }
    filter.jobType = normalizedType;
  }

  if (workMode && workMode !== 'all') {
    const normalizedMode = String(workMode).trim().toLowerCase();
    if (!VALID_WORK_MODES.includes(normalizedMode)) {
      throw new ApiError(400, `Invalid workMode filter. Use: ${VALID_WORK_MODES.join(', ')}.`);
    }
    filter.workMode = normalizedMode;
  }

  if (typeof search === 'string' && search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ title: regex }, { company: regex }];
  }

  const pageNum = Math.max(1, Number.parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 50));
  const skip = (pageNum - 1) * limitNum;

  const [jobs, total] = await Promise.all([
    Job.find(filter)
      .notDeleted()
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum),
    Job.countDocuments({ ...filter, isDeleted: { $ne: true } }),
  ]);

  const enrichedJobs = await attachApplicantCounts(jobs);

  res.status(200).json({
    success: true,
    jobs: enrichedJobs,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
    },
  });
});

/**
 * GET /api/admin/jobs/:jobId
 * Returns a single non-deleted job posting with its current applicant count.
 */
export const getAdminJobById = asyncHandler(async (req, res) => {
  ensureValidObjectId(req.params.jobId);
  ensureDatabaseConnected();

  const job = await Job.findById(req.params.jobId)
    .notDeleted()
    .populate('createdBy', 'name email');

  if (!job) {
    throw new ApiError(404, 'Job posting not found.');
  }

  const applicantsCount = await Application.countDocuments({ job: job._id });

  res.status(200).json({
    success: true,
    job: {
      ...job.toObject(),
      applicantsCount,
    },
  });
});

/**
 * PUT /api/admin/jobs/:jobId
 * Updates an existing non-deleted job posting's details.
 */
export const updateAdminJob = asyncHandler(async (req, res) => {
  ensureValidObjectId(req.params.jobId);
  ensureDatabaseConnected();

  const job = await Job.findById(req.params.jobId).notDeleted();
  if (!job) {
    throw new ApiError(404, 'Job posting not found.');
  }

  const updates = buildValidatedJobPayload(req.body, { partial: true });
  job.set(updates);
  await job.save();

  const applicantsCount = await Application.countDocuments({ job: job._id });

  res.status(200).json({
    success: true,
    message: 'Job posting updated successfully.',
    job: {
      ...job.toObject(),
      applicantsCount,
    },
  });
});

/**
 * PATCH /api/admin/jobs/:jobId/status
 * Transitions a non-deleted job between open, closed, and draft statuses.
 */
export const updateAdminJobStatus = asyncHandler(async (req, res) => {
  ensureValidObjectId(req.params.jobId);
  ensureDatabaseConnected();

  const rawStatus =
    typeof req.body?.status === 'string' ? req.body.status.trim().toLowerCase() : '';
  if (!VALID_JOB_STATUSES.includes(rawStatus)) {
    throw new ApiError(400, `Job status must be one of: ${VALID_JOB_STATUSES.join(', ')}.`);
  }

  const job = await Job.findById(req.params.jobId).notDeleted();
  if (!job) {
    throw new ApiError(404, 'Job posting not found.');
  }

  job.status = rawStatus;
  await job.save();

  const applicantsCount = await Application.countDocuments({ job: job._id });

  res.status(200).json({
    success: true,
    message: `Job status updated to "${rawStatus}".`,
    job: {
      ...job.toObject(),
      applicantsCount,
    },
  });
});

/**
 * DELETE /api/admin/jobs/:jobId
 * Soft-deletes a job posting while preserving all linked Application history.
 */
export const softDeleteAdminJob = asyncHandler(async (req, res) => {
  ensureValidObjectId(req.params.jobId);
  ensureDatabaseConnected();

  const job = await Job.findById(req.params.jobId).notDeleted();
  if (!job) {
    throw new ApiError(404, 'Job posting not found.');
  }

  job.isDeleted = true;
  job.deletedAt = new Date();
  job.status = 'closed';
  await job.save();

  const preservedApplicationsCount = await Application.countDocuments({ job: job._id });

  res.status(200).json({
    success: true,
    message:
      'Job posting deleted successfully. Existing application records have been preserved.',
    deletedJobId: job._id,
    preservedApplicationsCount,
  });
});

