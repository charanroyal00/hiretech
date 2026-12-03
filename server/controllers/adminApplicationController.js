import mongoose from 'mongoose';
import { Application, StudentProfile } from '../models/index.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

const VALID_APPLICATION_STATUSES = ['applied', 'shortlisted', 'rejected', 'selected'];

function ensureDatabaseConnected() {
  if (mongoose.connection.readyState !== 1) {
    throw new ApiError(
      503,
      'Database connection is unavailable. Configure MONGO_URI in server/.env.'
    );
  }
}

function ensureValidObjectId(id, label = 'application ID') {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, `Invalid ${label}.`);
  }
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parsePaginationParams(query) {
  const page = Number(query.page ?? '1');
  const limit = Number(query.limit ?? '10');

  if (!Number.isInteger(page) || page < 1) {
    throw new ApiError(400, 'Page must be a positive whole number.');
  }

  if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw new ApiError(400, 'Limit must be a whole number between 1 and 50.');
  }

  return { page, limit, skip: (page - 1) * limit };
}

/**
 * GET /api/admin/applications
 * Paginated list of applications with search (student name, email, rollNumber, job title),
 * filters (status, jobId), and sorting by application date.
 */
export const getAdminApplications = asyncHandler(async (req, res) => {
  ensureDatabaseConnected();

  const { status, jobId, search, sort = 'newest' } = req.query;
  const { page, limit, skip } = parsePaginationParams(req.query);

  const initialMatch = {};

  if (status && status !== 'all') {
    const normalizedStatus = String(status).trim().toLowerCase();
    if (!VALID_APPLICATION_STATUSES.includes(normalizedStatus)) {
      throw new ApiError(
        400,
        `Invalid status filter. Use: ${VALID_APPLICATION_STATUSES.join(', ')}.`
      );
    }
    initialMatch.status = normalizedStatus;
  }

  if (jobId && jobId !== 'all') {
    ensureValidObjectId(jobId, 'job ID');
    initialMatch.job = new mongoose.Types.ObjectId(jobId);
  }

  const normalizedSort = String(sort).trim().toLowerCase();
  if (!['newest', 'oldest'].includes(normalizedSort)) {
    throw new ApiError(400, 'Invalid sort parameter. Use newest or oldest.');
  }
  const sortDirection = normalizedSort === 'oldest' ? 1 : -1;

  const pipeline = [];
  if (Object.keys(initialMatch).length > 0) {
    pipeline.push({ $match: initialMatch });
  }

  pipeline.push(
    {
      $lookup: {
        from: 'users',
        localField: 'student',
        foreignField: '_id',
        as: 'studentDoc',
      },
    },
    {
      $unwind: {
        path: '$studentDoc',
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $lookup: {
        from: 'studentprofiles',
        localField: 'student',
        foreignField: 'user',
        as: 'profileDoc',
      },
    },
    {
      $unwind: {
        path: '$profileDoc',
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $lookup: {
        from: 'jobs',
        localField: 'job',
        foreignField: '_id',
        as: 'jobDoc',
      },
    },
    {
      $unwind: {
        path: '$jobDoc',
        preserveNullAndEmptyArrays: true,
      },
    }
  );

  if (typeof search === 'string' && search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    pipeline.push({
      $match: {
        $or: [
          { 'studentDoc.name': regex },
          { 'studentDoc.email': regex },
          { 'profileDoc.rollNumber': regex },
          { 'jobDoc.title': regex },
          { 'jobDoc.company': regex },
        ],
      },
    });
  }

  pipeline.push(
    {
      $sort: { appliedAt: sortDirection, createdAt: sortDirection },
    },
    {
      $project: {
        _id: 1,
        status: 1,
        appliedAt: 1,
        notes: 1,
        statusHistory: 1,
        createdAt: 1,
        updatedAt: 1,
        student: {
          _id: '$studentDoc._id',
          name: '$studentDoc.name',
          email: '$studentDoc.email',
          isActive: '$studentDoc.isActive',
        },
        studentProfile: {
          _id: '$profileDoc._id',
          rollNumber: '$profileDoc.rollNumber',
          department: '$profileDoc.department',
          graduationYear: '$profileDoc.graduationYear',
          CGPA: '$profileDoc.CGPA',
          backlogs: '$profileDoc.backlogs',
          phoneNumber: '$profileDoc.phoneNumber',
        },
        job: {
          _id: '$jobDoc._id',
          title: '$jobDoc.title',
          company: '$jobDoc.company',
          location: '$jobDoc.location',
          jobType: '$jobDoc.jobType',
          workMode: '$jobDoc.workMode',
          salary: '$jobDoc.salary',
          status: '$jobDoc.status',
          isDeleted: '$jobDoc.isDeleted',
        },
      },
    },
    {
      $facet: {
        metadata: [{ $count: 'total' }],
        applications: [{ $skip: skip }, { $limit: limit }],
      },
    }
  );

  const [aggregated] = await Application.aggregate(pipeline);
  const totalApplications = aggregated?.metadata?.[0]?.total || 0;
  const applications = aggregated?.applications || [];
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

/**
 * GET /api/admin/applications/:applicationId
 * Returns full application details with populated student, StudentProfile, Job, and statusHistory.
 */
export const getAdminApplicationById = asyncHandler(async (req, res) => {
  ensureValidObjectId(req.params.applicationId);
  ensureDatabaseConnected();

  const application = await Application.findById(req.params.applicationId)
    .populate('student', 'name email isActive')
    .populate(
      'job',
      'title company location jobType workMode salary minimumCGPA maximumBacklogs eligibleDepartments graduationYear applicationDeadline status isDeleted'
    )
    .populate('statusHistory.changedBy', 'name email');

  if (!application) {
    throw new ApiError(404, 'Application not found.');
  }

  const studentProfile = application.student?._id
    ? await StudentProfile.findOne({ user: application.student._id })
    : null;

  res.status(200).json({
    success: true,
    application: {
      ...application.toObject(),
      studentProfile,
    },
  });
});

/**
 * PATCH /api/admin/applications/:applicationId/status
 * Updates an application's status and appends an audit entry to statusHistory.
 * Prevents modifying student, job, or other protected fields.
 */
export const updateAdminApplicationStatus = asyncHandler(async (req, res) => {
  ensureValidObjectId(req.params.applicationId);
  ensureDatabaseConnected();

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const rawStatus = typeof body.status === 'string' ? body.status.trim().toLowerCase() : '';

  if (!VALID_APPLICATION_STATUSES.includes(rawStatus)) {
    throw new ApiError(
      400,
      `Invalid application status. Use: ${VALID_APPLICATION_STATUSES.join(', ')}.`
    );
  }

  if (body.note !== undefined && typeof body.note !== 'string') {
    throw new ApiError(400, 'Status note must be a string.');
  }
  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 500) : '';

  const application = await Application.findById(req.params.applicationId);
  if (!application) {
    throw new ApiError(404, 'Application not found.');
  }

  const previousStatus = application.status;
  if (previousStatus === rawStatus) {
    throw new ApiError(400, `Application status is already "${rawStatus}".`);
  }

  application.status = rawStatus;
  application.statusHistory = [
    ...(application.statusHistory || []),
    {
      previousStatus,
      newStatus: rawStatus,
      changedBy: req.user._id,
      changedAt: new Date(),
      note,
    },
  ];

  await application.save();

  await application.populate([
    { path: 'student', select: 'name email isActive' },
    {
      path: 'job',
      select: 'title company location jobType workMode salary status isDeleted',
    },
    { path: 'statusHistory.changedBy', select: 'name email' },
  ]);

  const studentProfile = application.student?._id
    ? await StudentProfile.findOne({ user: application.student._id })
    : null;

  res.status(200).json({
    success: true,
    message: `Application status updated from "${previousStatus}" to "${rawStatus}".`,
    application: {
      ...application.toObject(),
      studentProfile,
    },
  });
});

