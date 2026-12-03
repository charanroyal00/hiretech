import mongoose from 'mongoose';
import { Application, Interview, Job, StudentProfile, User } from '../models/index.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import {
  evaluateApplicationEligibility,
  normalizeDateToStartOfDay,
} from '../utils/eligibility.js';

const VALID_APPLICATION_STATUSES = ['applied', 'shortlisted', 'rejected', 'selected'];

function ensureDatabaseConnected() {
  if (mongoose.connection.readyState !== 1) {
    throw new ApiError(
      503,
      'Database connection is unavailable. Configure MONGO_URI in server/.env.'
    );
  }
}

function parseRecentLimit(rawLimit, defaultValue = 5) {
  if (rawLimit === undefined || rawLimit === null || rawLimit === '') {
    return defaultValue;
  }
  const parsed = Number(rawLimit);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 20) {
    throw new ApiError(400, 'Limit must be a whole number between 1 and 20.');
  }
  return parsed;
}

function mapCountArray(rows, keys) {
  const counts = Object.fromEntries(keys.map((k) => [k, 0]));
  for (const row of rows) {
    if (row._id && Object.prototype.hasOwnProperty.call(counts, row._id)) {
      counts[row._id] = row.count;
    }
  }
  return counts;
}

async function computeDepartmentStats() {
  const [studentByDept, appsByDept] = await Promise.all([
    StudentProfile.aggregate([
      {
        $group: {
          _id: '$department',
          studentsCount: { $sum: 1 },
          avgCgpa: { $avg: '$CGPA' },
        },
      },
      { $sort: { studentsCount: -1, _id: 1 } },
    ]),
    Application.aggregate([
      {
        $lookup: {
          from: 'studentprofiles',
          localField: 'student',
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
      {
        $group: {
          _id: { $ifNull: ['$profile.department', 'UNSPECIFIED'] },
          totalApplications: { $sum: 1 },
          applied: {
            $sum: { $cond: [{ $eq: ['$status', 'applied'] }, 1, 0] },
          },
          shortlisted: {
            $sum: { $cond: [{ $eq: ['$status', 'shortlisted'] }, 1, 0] },
          },
          selected: {
            $sum: { $cond: [{ $eq: ['$status', 'selected'] }, 1, 0] },
          },
          rejected: {
            $sum: { $cond: [{ $eq: ['$status', 'rejected'] }, 1, 0] },
          },
        },
      },
      { $sort: { totalApplications: -1, _id: 1 } },
    ]),
  ]);

  const deptMap = new Map();

  for (const row of studentByDept) {
    const dept = row._id || 'UNSPECIFIED';
    deptMap.set(dept, {
      department: dept,
      studentsCount: row.studentsCount || 0,
      avgCgpa: row.avgCgpa !== null && row.avgCgpa !== undefined ? Number(row.avgCgpa.toFixed(2)) : 0,
      totalApplications: 0,
      applied: 0,
      shortlisted: 0,
      selected: 0,
      rejected: 0,
    });
  }

  for (const row of appsByDept) {
    const dept = row._id || 'UNSPECIFIED';
    const existing = deptMap.get(dept) || {
      department: dept,
      studentsCount: 0,
      avgCgpa: 0,
      totalApplications: 0,
      applied: 0,
      shortlisted: 0,
      selected: 0,
      rejected: 0,
    };
    existing.totalApplications = row.totalApplications || 0;
    existing.applied = row.applied || 0;
    existing.shortlisted = row.shortlisted || 0;
    existing.selected = row.selected || 0;
    existing.rejected = row.rejected || 0;
    deptMap.set(dept, existing);
  }

  return Array.from(deptMap.values()).sort(
    (a, b) => b.totalApplications - a.totalApplications || b.studentsCount - a.studentsCount
  );
}

async function computeJobAnalytics(topLimit = 5) {
  const [facetResult] = await Job.aggregate([
    { $match: { isDeleted: { $ne: true } } },
    {
      $facet: {
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        byJobType: [{ $group: { _id: '$jobType', count: { $sum: 1 } } }],
        byWorkMode: [{ $group: { _id: '$workMode', count: { $sum: 1 } } }],
        topAppliedJobs: [
          {
            $lookup: {
              from: 'applications',
              localField: '_id',
              foreignField: 'job',
              as: 'apps',
            },
          },
          {
            $project: {
              title: 1,
              company: 1,
              jobType: 1,
              workMode: 1,
              salary: 1,
              status: 1,
              applicationDeadline: 1,
              applicantsCount: { $size: '$apps' },
            },
          },
          { $sort: { applicantsCount: -1, createdAt: -1 } },
          { $limit: topLimit },
        ],
      },
    },
  ]);

  const statusCounts = mapCountArray(facetResult?.byStatus || [], ['open', 'closed', 'draft']);
  const jobTypeCounts = mapCountArray(facetResult?.byJobType || [], ['full-time', 'internship']);
  const workModeCounts = mapCountArray(facetResult?.byWorkMode || [], [
    'on-site',
    'hybrid',
    'remote',
  ]);

  const totalJobs = statusCounts.open + statusCounts.closed + statusCounts.draft;

  return {
    totalJobs,
    statusCounts,
    jobTypeDistribution: {
      fullTime: jobTypeCounts['full-time'],
      internship: jobTypeCounts.internship,
    },
    workModeDistribution: {
      onSite: workModeCounts['on-site'],
      hybrid: workModeCounts.hybrid,
      remote: workModeCounts.remote,
    },
    topAppliedJobs: facetResult?.topAppliedJobs || [],
  };
}

/**
 * GET /api/admin/analytics/overview
 * Returns complete live admin dashboard statistics, distributions, department stats,
 * recent non-deleted jobs, and recent student applications.
 */
export const getAdminAnalyticsOverview = asyncHandler(async (req, res) => {
  ensureDatabaseConnected();
  const limit = parseRecentLimit(req.query.limit, 5);
  const todayStartIst = normalizeDateToStartOfDay(new Date());

  const [
    totalStudents,
    jobStats,
    appStatusRows,
    departmentStats,
    recentJobsRaw,
    recentApps,
    upcomingInterviewsCount,
    recentInterviews,
  ] = await Promise.all([
    User.countDocuments({ role: 'student' }),
    computeJobAnalytics(limit),
    Application.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    computeDepartmentStats(),
    Job.find()
      .notDeleted()
      .select('title company location jobType workMode salary status openings applicationDeadline createdAt')
      .sort({ createdAt: -1 })
      .limit(limit),
    Application.find()
      .populate('student', 'name email')
      .populate('job', 'title company salary status isDeleted')
      .sort({ appliedAt: -1, createdAt: -1 })
      .limit(limit),
    Interview.countDocuments({
      status: 'scheduled',
      interviewDate: { $gte: todayStartIst },
    }),
    Interview.find({
      status: 'scheduled',
      interviewDate: { $gte: todayStartIst },
    })
      .select('-scheduledBy')
      .populate('student', 'name email')
      .populate('job', 'title company location jobType workMode')
      .populate('application', 'status')
      .sort({ interviewDate: 1, interviewTime: 1, createdAt: -1 })
      .limit(limit)
      .lean(),
  ]);

  const appCounts = mapCountArray(appStatusRows, VALID_APPLICATION_STATUSES);
  const totalApplications =
    appCounts.applied + appCounts.shortlisted + appCounts.selected + appCounts.rejected;

  const recentJobIds = recentJobsRaw.map((j) => j._id);
  const recentJobAppCounts =
    recentJobIds.length > 0
      ? await Application.aggregate([
          { $match: { job: { $in: recentJobIds } } },
          { $group: { _id: '$job', count: { $sum: 1 } } },
        ])
      : [];
  const countMap = new Map(recentJobAppCounts.map((r) => [r._id.toString(), r.count]));

  const recentJobs = recentJobsRaw.map((job) => ({
    ...job.toObject(),
    applicantsCount: countMap.get(job._id.toString()) || 0,
  }));

  res.status(200).json({
    success: true,
    summary: {
      totalStudents,
      totalJobs: jobStats.totalJobs,
      openJobs: jobStats.statusCounts.open,
      closedJobs: jobStats.statusCounts.closed,
      draftJobs: jobStats.statusCounts.draft,
      totalApplications,
      pendingApplications: appCounts.applied,
      shortlistedApplications: appCounts.shortlisted,
      selectedApplications: appCounts.selected,
      rejectedApplications: appCounts.rejected,
      upcomingInterviewsCount,
    },
    applicationStatusBreakdown: appCounts,
    jobTypeDistribution: jobStats.jobTypeDistribution,
    workModeDistribution: jobStats.workModeDistribution,
    departmentStats,
    recentJobs,
    recentApplications: recentApps,
    recentInterviews,
  });
});

/**
 * GET /api/admin/analytics/applications
 * Returns application status breakdown and recent applications (optional status filter).
 */
export const getAdminApplicationAnalytics = asyncHandler(async (req, res) => {
  ensureDatabaseConnected();
  const limit = parseRecentLimit(req.query.limit, 10);
  const { status } = req.query;

  const filter = {};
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

  const [statusRows, recentApplications] = await Promise.all([
    Application.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Application.find(filter)
      .populate('student', 'name email')
      .populate('job', 'title company salary status isDeleted')
      .sort({ appliedAt: -1, createdAt: -1 })
      .limit(limit),
  ]);

  const breakdown = mapCountArray(statusRows, VALID_APPLICATION_STATUSES);
  const totalApplications =
    breakdown.applied + breakdown.shortlisted + breakdown.selected + breakdown.rejected;

  res.status(200).json({
    success: true,
    totalApplications,
    statusBreakdown: breakdown,
    recentApplications,
  });
});

/**
 * GET /api/admin/analytics/departments
 * Returns department-wise registered student counts and application outcome metrics.
 */
export const getAdminDepartmentAnalytics = asyncHandler(async (req, res) => {
  ensureDatabaseConnected();
  const departments = await computeDepartmentStats();

  res.status(200).json({
    success: true,
    departments,
  });
});

/**
 * GET /api/admin/analytics/jobs
 * Returns non-deleted job status, job type, work mode distributions, and top applied jobs.
 */
export const getAdminJobAnalytics = asyncHandler(async (req, res) => {
  ensureDatabaseConnected();
  const limit = parseRecentLimit(req.query.limit, 5);
  const jobStats = await computeJobAnalytics(limit);

  res.status(200).json({
    success: true,
    ...jobStats,
  });
});

/**
 * GET /api/student/analytics/overview
 * Returns live analytics strictly scoped to the authenticated student.
 */
export const getStudentAnalyticsOverview = asyncHandler(async (req, res) => {
  ensureDatabaseConnected();
  const limit = parseRecentLimit(req.query.limit, 5);
  const todayStartIst = normalizeDateToStartOfDay(new Date());

  const [
    studentProfile,
    appStatusRows,
    recentlyApplied,
    recentlyUpdated,
    openJobs,
    studentApps,
    upcomingInterviewsCount,
    nextUpcomingInterview,
  ] = await Promise.all([
    StudentProfile.findOne({ user: req.user._id }),
    Application.aggregate([
      { $match: { student: req.user._id } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Application.find({ student: req.user._id })
      .select('-statusHistory -__v')
      .populate('job', 'title company location jobType workMode salary status isDeleted applicationDeadline')
      .sort({ appliedAt: -1, createdAt: -1 })
      .limit(limit),
    Application.find({ student: req.user._id })
      .select('-statusHistory -__v')
      .populate('job', 'title company status isDeleted')
      .sort({ updatedAt: -1 })
      .limit(limit),
    Job.find()
      .studentVisible()
      .select(
        'title company location jobType workMode salary minimumCGPA maximumBacklogs eligibleDepartments graduationYear applicationDeadline status'
      )
      .sort({ applicationDeadline: 1, createdAt: -1 }),
    Application.find({ student: req.user._id }).select('job status'),
    Interview.countDocuments({
      student: req.user._id,
      status: 'scheduled',
      interviewDate: { $gte: todayStartIst },
    }),
    Interview.findOne({
      student: req.user._id,
      status: 'scheduled',
      interviewDate: { $gte: todayStartIst },
    })
      .select('-scheduledBy')
      .populate('job', 'title company location jobType workMode')
      .populate('application', 'status appliedAt')
      .sort({ interviewDate: 1, interviewTime: 1, createdAt: -1 })
      .lean(),
  ]);

  const counts = mapCountArray(appStatusRows, VALID_APPLICATION_STATUSES);
  const totalApplications =
    counts.applied + counts.shortlisted + counts.selected + counts.rejected;

  const appliedJobMap = new Map(studentApps.map((a) => [a.job.toString(), a.status]));
  const eligibleJobs = [];

  for (const job of openJobs) {
    const check = evaluateApplicationEligibility(studentProfile, job);
    if (check.isAcademicallyEligible && check.isJobAcceptingApplications) {
      const jobIdStr = job._id.toString();
      eligibleJobs.push({
        ...job.toObject(),
        hasApplied: appliedJobMap.has(jobIdStr),
        applicationStatus: appliedJobMap.get(jobIdStr) || null,
      });
    }
  }

  res.status(200).json({
    success: true,
    summary: {
      totalApplications,
      pendingApplications: counts.applied,
      shortlistedApplications: counts.shortlisted,
      selectedApplications: counts.selected,
      rejectedApplications: counts.rejected,
      openJobsCount: openJobs.length,
      eligibleOpenJobsCount: eligibleJobs.length,
      upcomingInterviewsCount,
    },
    applicationStatusBreakdown: counts,
    recentlyAppliedJobs: recentlyApplied,
    recentlyUpdatedStatuses: recentlyUpdated,
    eligibleOpenJobs: eligibleJobs.slice(0, limit),
    nextUpcomingInterview: nextUpcomingInterview || null,
  });
});

