import mongoose from 'mongoose';
import { Application, StudentProfile, User } from '../models/index.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { normalizeDepartment } from '../utils/eligibility.js';

const SORT_MAP = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  cgpa_desc: { 'profile.CGPA': -1, createdAt: -1 },
  cgpa_asc: { 'profile.CGPA': 1, createdAt: -1 },
  name_asc: { name: 1, createdAt: -1 },
};

function ensureDatabaseConnected() {
  if (mongoose.connection.readyState !== 1) {
    throw new ApiError(
      503,
      'Database connection is unavailable. Configure MONGO_URI in server/.env.'
    );
  }
}

function ensureValidObjectId(id, label = 'student ID') {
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

function parseOptionalCgpa(rawValue, label) {
  if (rawValue === undefined || rawValue === null || rawValue === '') {
    return null;
  }
  const parsed = Number(rawValue);
  if (Number.isNaN(parsed) || !Number.isFinite(parsed) || parsed < 0 || parsed > 10) {
    throw new ApiError(400, `${label} must be a number between 0 and 10.`);
  }
  return parsed;
}

/**
 * GET /api/admin/students
 * Returns paginated student directory with StudentProfile data, search, filters,
 * sorting, and per-student application counts/status summaries.
 */
export const getAdminStudents = asyncHandler(async (req, res) => {
  ensureDatabaseConnected();

  const {
    search,
    department,
    graduationYear,
    minCgpa,
    maxCgpa,
    sort = 'newest',
  } = req.query;
  const { page, limit, skip } = parsePaginationParams(req.query);

  const normalizedSort = String(sort).trim().toLowerCase();
  const sortSpec = SORT_MAP[normalizedSort];
  if (!sortSpec) {
    throw new ApiError(
      400,
      `Invalid sort parameter. Use: ${Object.keys(SORT_MAP).join(', ')}.`
    );
  }

  const parsedMinCgpa = parseOptionalCgpa(minCgpa, 'Minimum CGPA');
  const parsedMaxCgpa = parseOptionalCgpa(maxCgpa, 'Maximum CGPA');
  if (
    parsedMinCgpa !== null &&
    parsedMaxCgpa !== null &&
    parsedMinCgpa > parsedMaxCgpa
  ) {
    throw new ApiError(400, 'Minimum CGPA cannot be greater than Maximum CGPA.');
  }

  const profileMatch = {};

  if (typeof department === 'string' && department.trim() && department.trim().toLowerCase() !== 'all') {
    const normalizedDept = normalizeDepartment(department);
    if (!normalizedDept) {
      throw new ApiError(400, 'Invalid department filter.');
    }
    profileMatch['profile.department'] = normalizedDept;
  }

  if (
    graduationYear !== undefined &&
    graduationYear !== null &&
    graduationYear !== '' &&
    String(graduationYear).toLowerCase() !== 'all'
  ) {
    const parsedGradYear = Number(graduationYear);
    if (!Number.isInteger(parsedGradYear) || parsedGradYear < 2000 || parsedGradYear > 2100) {
      throw new ApiError(400, 'Graduation year must be a whole number between 2000 and 2100.');
    }
    profileMatch['profile.graduationYear'] = parsedGradYear;
  }

  if (parsedMinCgpa !== null || parsedMaxCgpa !== null) {
    profileMatch['profile.CGPA'] = {};
    if (parsedMinCgpa !== null) profileMatch['profile.CGPA'].$gte = parsedMinCgpa;
    if (parsedMaxCgpa !== null) profileMatch['profile.CGPA'].$lte = parsedMaxCgpa;
  }

  if (typeof search === 'string' && search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    profileMatch.$or = [
      { name: regex },
      { email: regex },
      { 'profile.rollNumber': regex },
    ];
  }

  const pipeline = [
    {
      $match: {
        role: 'student',
        isActive: true,
      },
    },
    {
      $lookup: {
        from: 'studentprofiles',
        localField: '_id',
        foreignField: 'user',
        as: 'profile',
      },
    },
    {
      $unwind: {
        path: '$profile',
        preserveNullAndEmptyArrays: true,
      },
    },
  ];

  if (Object.keys(profileMatch).length > 0) {
    pipeline.push({ $match: profileMatch });
  }

  pipeline.push(
    {
      $lookup: {
        from: 'applications',
        localField: '_id',
        foreignField: 'student',
        as: 'apps',
      },
    },
    {
      $sort: sortSpec,
    },
    {
      $project: {
        _id: 1,
        name: 1,
        email: 1,
        role: 1,
        isActive: 1,
        createdAt: 1,
        studentProfile: {
          $cond: [
            { $ifNull: ['$profile._id', false] },
            {
              _id: '$profile._id',
              rollNumber: '$profile.rollNumber',
              department: '$profile.department',
              graduationYear: '$profile.graduationYear',
              CGPA: '$profile.CGPA',
              backlogs: '$profile.backlogs',
              skills: '$profile.skills',
              phoneNumber: '$profile.phoneNumber',
            },
            null,
          ],
        },
        applicationSummary: {
          totalApplications: { $size: '$apps' },
          applied: {
            $size: {
              $filter: {
                input: '$apps',
                as: 'a',
                cond: { $eq: ['$$a.status', 'applied'] },
              },
            },
          },
          shortlisted: {
            $size: {
              $filter: {
                input: '$apps',
                as: 'a',
                cond: { $eq: ['$$a.status', 'shortlisted'] },
              },
            },
          },
          selected: {
            $size: {
              $filter: {
                input: '$apps',
                as: 'a',
                cond: { $eq: ['$$a.status', 'selected'] },
              },
            },
          },
          rejected: {
            $size: {
              $filter: {
                input: '$apps',
                as: 'a',
                cond: { $eq: ['$$a.status', 'rejected'] },
              },
            },
          },
        },
      },
    },
    {
      $facet: {
        metadata: [{ $count: 'total' }],
        students: [{ $skip: skip }, { $limit: limit }],
      },
    }
  );

  const [aggregated] = await User.aggregate(pipeline);
  const totalStudents = aggregated?.metadata?.[0]?.total || 0;
  const students = aggregated?.students || [];
  const totalPages = Math.max(1, Math.ceil(totalStudents / limit));

  res.status(200).json({
    success: true,
    totalStudents,
    currentPage: page,
    totalPages,
    limit,
    students,
    pagination: {
      total: totalStudents,
      page,
      limit,
      totalPages,
    },
  });
});

/**
 * GET /api/admin/students/:studentId
 * Returns a single student's account info (without password), StudentProfile,
 * application summary counts, and populated application history.
 */
export const getAdminStudentById = asyncHandler(async (req, res) => {
  ensureValidObjectId(req.params.studentId);
  ensureDatabaseConnected();

  const student = await User.findOne({
    _id: req.params.studentId,
    role: 'student',
  }).select('-password -__v');

  if (!student) {
    throw new ApiError(404, 'Student not found.');
  }

  const [studentProfile, applications] = await Promise.all([
    StudentProfile.findOne({ user: student._id }).select('-__v'),
    Application.find({ student: student._id })
      .select('-__v')
      .populate(
        'job',
        'title company location jobType workMode salary status isDeleted applicationDeadline'
      )
      .sort({ appliedAt: -1, createdAt: -1 }),
  ]);

  const applicationSummary = {
    totalApplications: applications.length,
    applied: 0,
    shortlisted: 0,
    selected: 0,
    rejected: 0,
  };

  for (const app of applications) {
    if (Object.prototype.hasOwnProperty.call(applicationSummary, app.status)) {
      applicationSummary[app.status] += 1;
    }
  }

  res.status(200).json({
    success: true,
    student: {
      ...student.toObject(),
      studentProfile: studentProfile || null,
      applicationSummary,
      applications,
    },
  });
});

