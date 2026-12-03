import mongoose from 'mongoose';
import { Application, Job, StudentProfile, User } from '../models/index.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import {
  evaluateAcademicEligibility,
  evaluateApplicationEligibility,
  isDeadlinePassed,
  normalizeDepartment,
  normalizeSkillList,
} from '../utils/eligibility.js';

const ALLOWED_PROFILE_FIELDS = new Set([
  'name',
  'phoneNumber',
  'department',
  'graduationYear',
  'CGPA',
  'backlogs',
  'skills',
]);

const PROTECTED_PROFILE_FIELDS = new Set([
  'email',
  'password',
  'role',
  'isActive',
  '_id',
  'id',
  'user',
  'userId',
  'student',
  'studentId',
  'rollNumber',
  'createdAt',
  'updatedAt',
  '__v',
]);

const VALID_JOB_TYPES = ['full-time', 'internship'];
const VALID_WORK_MODES = ['remote', 'hybrid', 'on-site'];
const VALID_APPLICATION_STATUSES = ['applied', 'shortlisted', 'rejected', 'selected'];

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

function parsePaginationParams(query) {
  const rawPage = query.page ?? '1';
  const rawLimit = query.limit ?? '10';

  const page = Number(rawPage);
  const limit = Number(rawLimit);

  if (!Number.isInteger(page) || page < 1) {
    throw new ApiError(400, 'Page must be a positive whole number.');
  }

  if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw new ApiError(400, 'Limit must be a whole number between 1 and 50.');
  }

  return { page, limit, skip: (page - 1) * limit };
}

function formatStudentJob(job, studentProfile, existingApplication) {
  const jobObj = typeof job.toObject === 'function' ? job.toObject() : job;
  const academic = evaluateAcademicEligibility(studentProfile, jobObj);
  const fullCheck = evaluateApplicationEligibility(studentProfile, jobObj);

  return {
    ...jobObj,
    eligibility: {
      isEligible: academic.isEligible,
      canApply: fullCheck.canApply,
      isDeadlinePassed: isDeadlinePassed(jobObj.applicationDeadline),
      reasons: fullCheck.reasons,
      academicReasons: academic.reasons,
      checks: academic.checks,
    },
    hasApplied: Boolean(existingApplication),
    applicationStatus: existingApplication?.status || null,
    appliedAt: existingApplication?.appliedAt || null,
  };
}

/**
 * GET /api/student/jobs
 * Allows authenticated students to browse open, non-deleted jobs with search,
 * filters, pagination, academic eligibility status, and applied state.
 */
export const getStudentJobs = asyncHandler(async (req, res) => {
  ensureDatabaseConnected();

  const { search, jobType, workMode, location, department } = req.query;
  const { page, limit, skip } = parsePaginationParams(req.query);

  const filter = {};
  const andConditions = [];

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

  if (typeof location === 'string' && location.trim()) {
    filter.location = new RegExp(escapeRegex(location.trim()), 'i');
  }

  if (typeof search === 'string' && search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    andConditions.push({ $or: [{ title: regex }, { company: regex }] });
  }

  if (typeof department === 'string' && department.trim() && department.trim().toLowerCase() !== 'all') {
    const normalizedDept = normalizeDepartment(department);
    if (!normalizedDept) {
      throw new ApiError(400, 'Invalid department filter.');
    }
    // Empty eligibleDepartments means open to all departments
    andConditions.push({
      $or: [{ eligibleDepartments: { $size: 0 } }, { eligibleDepartments: normalizedDept }],
    });
  }

  if (andConditions.length > 0) {
    filter.$and = andConditions;
  }

  const [studentProfile, jobs, totalJobs] = await Promise.all([
    StudentProfile.findOne({ user: req.user._id }),
    Job.find(filter)
      .studentVisible()
      .select('-createdBy -isDeleted -deletedAt -__v')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Job.countDocuments({ ...filter, isDeleted: { $ne: true }, status: 'open' }),
  ]);

  const jobIds = jobs.map((job) => job._id);
  const existingApplications =
    jobIds.length > 0
      ? await Application.find({ student: req.user._id, job: { $in: jobIds } }).select(
          'job status appliedAt'
        )
      : [];

  const applicationByJobId = new Map(
    existingApplications.map((app) => [app.job.toString(), app])
  );

  const enrichedJobs = jobs.map((job) =>
    formatStudentJob(job, studentProfile, applicationByJobId.get(job._id.toString()) || null)
  );

  const totalPages = Math.max(1, Math.ceil(totalJobs / limit));

  res.status(200).json({
    success: true,
    totalJobs,
    currentPage: page,
    totalPages,
    limit,
    jobs: enrichedJobs,
    pagination: {
      total: totalJobs,
      page,
      limit,
      totalPages,
    },
  });
});

/**
 * GET /api/student/jobs/:jobId
 * Returns full details of a single open, non-deleted job with student eligibility
 * breakdown and application status.
 */
export const getStudentJobById = asyncHandler(async (req, res) => {
  ensureValidObjectId(req.params.jobId);
  ensureDatabaseConnected();

  const job = await Job.findById(req.params.jobId)
    .studentVisible()
    .select('-createdBy -isDeleted -deletedAt -__v');

  if (!job) {
    throw new ApiError(404, 'Job posting not found.');
  }

  const [studentProfile, existingApplication] = await Promise.all([
    StudentProfile.findOne({ user: req.user._id }),
    Application.findOne({ student: req.user._id, job: job._id }).select('status appliedAt'),
  ]);

  res.status(200).json({
    success: true,
    job: formatStudentJob(job, studentProfile, existingApplication),
  });
});

/**
 * POST /api/student/jobs/:jobId/apply
 * Submits a job application for the authenticated student after validating job state,
 * deadline, academic eligibility, and duplicate prevention.
 */
export const applyForJob = asyncHandler(async (req, res) => {
  ensureValidObjectId(req.params.jobId);
  ensureDatabaseConnected();

  const job = await Job.findById(req.params.jobId);
  if (!job || job.isDeleted) {
    throw new ApiError(404, 'Job posting not found.');
  }

  if (job.status === 'draft') {
    throw new ApiError(400, 'This job posting is a draft and not open for applications.');
  }

  if (job.status !== 'open') {
    throw new ApiError(400, 'This job posting is closed and no longer accepting applications.');
  }

  if (isDeadlinePassed(job.applicationDeadline)) {
    throw new ApiError(400, 'The application deadline for this job has passed.');
  }

  const studentProfile = await StudentProfile.findOne({ user: req.user._id });
  if (!studentProfile) {
    throw new ApiError(
      400,
      'Your student academic profile is missing. Complete your profile before applying.'
    );
  }

  const eligibility = evaluateApplicationEligibility(studentProfile, job);
  if (!eligibility.canApply) {
    throw new ApiError(
      400,
      eligibility.reasons[0] || 'You do not meet the eligibility criteria for this job.',
      eligibility.reasons
    );
  }

  const existingApplication = await Application.findOne({
    student: req.user._id,
    job: job._id,
  });

  if (existingApplication) {
    throw new ApiError(409, 'You have already applied for this job.');
  }

  const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim().slice(0, 1000) : '';

  let application;
  try {
    application = await Application.create({
      student: req.user._id,
      job: job._id,
      status: 'applied',
      notes,
    });
  } catch (err) {
    if (err.code === 11000) {
      throw new ApiError(409, 'You have already applied for this job.');
    }
    throw err;
  }

  res.status(201).json({
    success: true,
    message: 'Application submitted successfully.',
    application: {
      id: application._id,
      student: application.student,
      job: application.job,
      status: application.status,
      appliedAt: application.appliedAt,
      notes: application.notes,
    },
  });
});

/**
 * GET /api/student/applications
 * Returns paginated applications belonging strictly to the authenticated student,
 * preserving populated job metadata even if the job was soft-deleted.
 */
export const getStudentApplications = asyncHandler(async (req, res) => {
  ensureDatabaseConnected();

  const { status } = req.query;
  const { page, limit, skip } = parsePaginationParams(req.query);

  const filter = { student: req.user._id };

  if (status && status !== 'all') {
    const normalizedStatus = String(status).trim().toLowerCase();
    if (!VALID_APPLICATION_STATUSES.includes(normalizedStatus)) {
      throw new ApiError(
        400,
        `Invalid status filter. Use: ${VALID_APPLICATION_STATUSES.join(', ')}.`
      );
    }
    filter.status = normalizedStatus;
  }

  const [applications, totalApplications] = await Promise.all([
    Application.find(filter)
      .select('-statusHistory -__v')
      .populate('job', 'title company location jobType workMode salary applicationDeadline status isDeleted')
      .sort({ appliedAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Application.countDocuments(filter),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalApplications / limit));

  res.status(200).json({
    success: true,
    totalApplications,
    currentPage: page,
    totalPages,
    limit,
    applications,
    pagination: {
      total: totalApplications,
      page,
      limit,
      totalPages,
    },
  });
});

function sanitizeStudentUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function parseStrictFiniteNumber(rawValue) {
  if (typeof rawValue === 'number') {
    return Number.isFinite(rawValue) ? rawValue : NaN;
  }
  if (typeof rawValue === 'string' && rawValue.trim() !== '') {
    const parsed = Number(rawValue.trim());
    return Number.isFinite(parsed) ? parsed : NaN;
  }
  return NaN;
}

/**
 * Validates and normalizes student profile update payload against User & StudentProfile rules.
 */
function validateStudentProfileUpdate(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError(400, 'Request body must be a JSON object.');
  }

  const keys = Object.keys(body);
  if (keys.length === 0) {
    throw new ApiError(400, 'At least one profile field must be provided.');
  }

  const protectedFound = keys.filter((key) => PROTECTED_PROFILE_FIELDS.has(key));
  if (protectedFound.length > 0) {
    throw new ApiError(
      400,
      `Protected or read-only field(s) cannot be modified: ${protectedFound.join(', ')}.`,
      protectedFound.map((f) => `Field "${f}" cannot be updated.`)
    );
  }

  const unknownFound = keys.filter((key) => !ALLOWED_PROFILE_FIELDS.has(key));
  if (unknownFound.length > 0) {
    throw new ApiError(
      400,
      `Unknown or unsupported field(s): ${unknownFound.join(', ')}.`,
      unknownFound.map((f) => `Unknown field "${f}".`)
    );
  }

  const errors = [];
  const updates = {};

  if (Object.hasOwn(body, 'name')) {
    if (typeof body.name !== 'string') {
      errors.push('Full name must be a valid text string.');
    } else {
      const trimmedName = body.name.trim().replace(/\s+/g, ' ');
      if (trimmedName.length < 2 || trimmedName.length > 100) {
        errors.push('Full name must be between 2 and 100 characters.');
      } else {
        updates.name = trimmedName;
      }
    }
  }

  if (Object.hasOwn(body, 'phoneNumber')) {
    if (typeof body.phoneNumber !== 'string') {
      errors.push('Phone number must be a text string.');
    } else {
      const trimmedPhone = body.phoneNumber.trim();
      if (trimmedPhone === '') {
        updates.phoneNumber = '';
      } else {
        const digitsCount = trimmedPhone.replace(/\D/g, '').length;
        if (!/^[+\d\s()-]+$/.test(trimmedPhone) || trimmedPhone.length > 20 || digitsCount < 10 || digitsCount > 15) {
          errors.push('Phone number must contain 10 to 15 digits using valid phone characters.');
        } else {
          updates.phoneNumber = trimmedPhone;
        }
      }
    }
  }

  if (Object.hasOwn(body, 'department')) {
    if (typeof body.department !== 'string') {
      errors.push('Department must be a text string.');
    } else {
      const normalizedDept = normalizeDepartment(body.department);
      if (
        normalizedDept.length < 2 ||
        normalizedDept.length > 50 ||
        !/^[A-Z0-9][A-Z0-9\s&/-]*$/.test(normalizedDept)
      ) {
        errors.push('Department must be 2 to 50 valid characters (e.g., CSE, ECE, IT).');
      } else {
        updates.department = normalizedDept;
      }
    }
  }

  if (Object.hasOwn(body, 'graduationYear')) {
    const parsedYear = parseStrictFiniteNumber(body.graduationYear);
    if (!Number.isInteger(parsedYear) || parsedYear < 2000 || parsedYear > 2100) {
      errors.push('Graduation year must be a whole number between 2000 and 2100.');
    } else {
      updates.graduationYear = parsedYear;
    }
  }

  if (Object.hasOwn(body, 'CGPA')) {
    const parsedCgpa = parseStrictFiniteNumber(body.CGPA);
    if (Number.isNaN(parsedCgpa) || parsedCgpa < 0 || parsedCgpa > 10) {
      errors.push('CGPA must be a valid number between 0 and 10.');
    } else {
      updates.CGPA = parsedCgpa;
    }
  }

  if (Object.hasOwn(body, 'backlogs')) {
    const parsedBacklogs = parseStrictFiniteNumber(body.backlogs);
    if (!Number.isInteger(parsedBacklogs) || parsedBacklogs < 0 || parsedBacklogs > 100) {
      errors.push('Backlogs must be a non-negative whole number.');
    } else {
      updates.backlogs = parsedBacklogs;
    }
  }

  if (Object.hasOwn(body, 'skills')) {
    const rawSkills = body.skills;
    const isArrayOfStrings =
      Array.isArray(rawSkills) && rawSkills.every((item) => typeof item === 'string');
    if (!isArrayOfStrings && typeof rawSkills !== 'string') {
      errors.push('Skills must be an array of strings or a comma-separated list.');
    } else {
      const normalizedSkills = normalizeSkillList(rawSkills);
      if (normalizedSkills.length > 30) {
        errors.push('You can list at most 30 skills.');
      } else if (normalizedSkills.some((skill) => skill.length > 60)) {
        errors.push('Each skill cannot exceed 60 characters.');
      } else {
        updates.skills = normalizedSkills;
      }
    }
  }

  if (errors.length > 0) {
    throw new ApiError(400, errors[0], errors);
  }

  return updates;
}

/**
 * GET /api/student/profile
 * Returns the authenticated student's account and academic profile safely.
 */
export const getStudentProfile = asyncHandler(async (req, res) => {
  ensureDatabaseConnected();

  const [user, studentProfile] = await Promise.all([
    User.findById(req.user._id).lean(),
    StudentProfile.findOne({ user: req.user._id }).select('-__v').lean(),
  ]);

  if (!user) {
    throw new ApiError(404, 'Authenticated user account not found.');
  }

  res.status(200).json({
    success: true,
    user: sanitizeStudentUser(user),
    studentProfile: studentProfile || null,
    hasStudentProfile: Boolean(studentProfile),
  });
});

function areStringArraysEqual(a = [], b = []) {
  const left = Array.isArray(a) ? a : [];
  const right = Array.isArray(b) ? b : [];
  if (left.length !== right.length) return false;
  return left.every((val, idx) => val === right[idx]);
}

/**
 * Persists User and StudentProfile changes atomically inside a MongoDB transaction
 * when both documents are modified, and avoids writing unmodified documents.
 */
export async function persistStudentProfileUpdates({
  user,
  studentProfile,
  userChanged,
  profileChanged,
}) {
  if (!userChanged && !profileChanged) {
    return;
  }

  if (userChanged && profileChanged) {
    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      await user.save({ session });
      await studentProfile.save({ session });
      await session.commitTransaction();
    } catch (err) {
      if (session.inTransaction()) {
        await session.abortTransaction();
      }
      throw err;
    } finally {
      await session.endSession();
    }
    return;
  }

  if (userChanged) {
    await user.save();
  }
  if (profileChanged) {
    await studentProfile.save();
  }
}

/**
 * PUT /api/student/profile
 * Updates allowed fields of the logged-in student's User & StudentProfile records.
 */
export const updateStudentProfile = asyncHandler(async (req, res) => {
  ensureDatabaseConnected();

  const updates = validateStudentProfileUpdate(req.body);

  const [user, studentProfile] = await Promise.all([
    User.findById(req.user._id),
    StudentProfile.findOne({ user: req.user._id }),
  ]);

  if (!user) {
    throw new ApiError(404, 'Authenticated user account not found.');
  }

  if (!studentProfile) {
    throw new ApiError(
      404,
      'Student profile record not found. Contact the placement cell to complete profile setup.'
    );
  }

  let userChanged = false;
  let profileChanged = false;

  if (Object.hasOwn(updates, 'name') && updates.name !== user.name) {
    user.name = updates.name;
    userChanged = true;
  }

  const profileKeys = ['phoneNumber', 'department', 'graduationYear', 'CGPA', 'backlogs', 'skills'];
  for (const key of profileKeys) {
    if (!Object.hasOwn(updates, key)) continue;

    const isSame =
      key === 'skills'
        ? areStringArraysEqual(studentProfile.skills, updates.skills)
        : studentProfile[key] === updates[key];

    if (!isSame) {
      studentProfile[key] = updates[key];
      profileChanged = true;
    }
  }

  // Validate modified documents before persisting
  await Promise.all([
    userChanged ? user.validate() : Promise.resolve(),
    profileChanged ? studentProfile.validate() : Promise.resolve(),
  ]);

  await persistStudentProfileUpdates({
    user,
    studentProfile,
    userChanged,
    profileChanged,
  });

  const cleanProfile = studentProfile.toObject();
  delete cleanProfile.__v;

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully.',
    user: sanitizeStudentUser(user),
    studentProfile: cleanProfile,
  });
});

