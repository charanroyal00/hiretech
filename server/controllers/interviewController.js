import mongoose from 'mongoose';
import { Application, Interview, Job, StudentProfile, User } from '../models/index.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import {
  normalizeDateToStartOfDay,
  normalizeDeadlineToEndOfDay,
} from '../utils/eligibility.js';

const INTERVIEW_STATUSES = ['scheduled', 'completed', 'cancelled'];
const INTERVIEW_MODES = ['online', 'offline', 'phone'];

const ADMIN_SORT_MAP = {
  date_asc: { interviewDate: 1, interviewTime: 1, createdAt: -1 },
  upcoming: { interviewDate: 1, interviewTime: 1, createdAt: -1 },
  date_desc: { interviewDate: -1, interviewTime: -1, createdAt: -1 },
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
};

function ensureDatabaseConnected() {
  if (mongoose.connection.readyState !== 1) {
    throw new ApiError(
      503,
      'Database connection is unavailable. Configure MONGO_URI in server/.env.'
    );
  }
}

function ensureValidObjectId(id, label = 'interview ID') {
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

function validateModeAndLocationFields({ interviewMode, meetingLink, venue }) {
  const normalizedMode = String(interviewMode || '').trim().toLowerCase();
  if (!INTERVIEW_MODES.includes(normalizedMode)) {
    throw new ApiError(400, 'Interview mode must be online, offline, or phone.');
  }

  const trimmedLink = typeof meetingLink === 'string' ? meetingLink.trim() : '';
  const trimmedVenue = typeof venue === 'string' ? venue.trim() : '';

  if (normalizedMode === 'online' && !trimmedLink) {
    throw new ApiError(400, 'Meeting link is required for online interviews.');
  }

  if (normalizedMode === 'offline' && !trimmedVenue) {
    throw new ApiError(400, 'Venue is required for offline interviews.');
  }

  if (!trimmedLink && !trimmedVenue) {
    throw new ApiError(400, 'Provide a meeting link or venue for the interview.');
  }

  return {
    interviewMode: normalizedMode,
    meetingLink: trimmedLink,
    venue: trimmedVenue,
  };
}

function parseInterviewDateOrThrow(rawDate) {
  if (rawDate === undefined || rawDate === null || String(rawDate).trim() === '') {
    throw new ApiError(400, 'Interview date is required.');
  }
  const normalized = normalizeDateToStartOfDay(rawDate);
  if (!normalized) {
    throw new ApiError(400, 'Invalid interview date format.');
  }
  return normalized;
}

function parseInterviewTimeOrThrow(rawTime) {
  if (typeof rawTime !== 'string' || !rawTime.trim()) {
    throw new ApiError(400, 'Interview time is required.');
  }
  const trimmed = rawTime.trim();
  if (trimmed.length > 50) {
    throw new ApiError(400, 'Interview time cannot exceed 50 characters.');
  }
  return trimmed;
}

async function fetchPopulatedAdminInterview(interviewId) {
  const interview = await Interview.findById(interviewId)
    .populate({ path: 'student', select: 'name email isActive' })
    .populate({
      path: 'job',
      select: 'title company location jobType workMode status isDeleted',
    })
    .populate({ path: 'application', select: 'status appliedAt notes' })
    .populate({ path: 'scheduledBy', select: 'name email role' })
    .lean();

  if (!interview) {
    return null;
  }

  const profile = interview.student?._id
    ? await StudentProfile.findOne({ user: interview.student._id })
        .select('rollNumber department graduationYear CGPA backlogs phoneNumber')
        .lean()
    : null;

  return {
    ...interview,
    studentProfile: profile || null,
  };
}

/**
 * GET /api/admin/interviews
 * Lists interviews for admin with search, status/mode/IST-date filters, sorting, and pagination.
 */
export const getAdminInterviews = asyncHandler(async (req, res) => {
  ensureDatabaseConnected();

  const {
    search,
    status,
    interviewMode,
    mode,
    jobId,
    startDate,
    endDate,
    sort = 'date_asc',
  } = req.query;

  const { page, limit, skip } = parsePaginationParams(req.query);

  const normalizedSort = String(sort).trim().toLowerCase();
  const sortSpec = ADMIN_SORT_MAP[normalizedSort];
  if (!sortSpec) {
    throw new ApiError(
      400,
      `Invalid sort parameter. Use: ${Object.keys(ADMIN_SORT_MAP).join(', ')}.`
    );
  }

  const baseMatch = {};

  if (typeof status === 'string' && status.trim() && status.trim().toLowerCase() !== 'all') {
    const normalizedStatus = status.trim().toLowerCase();
    if (!INTERVIEW_STATUSES.includes(normalizedStatus)) {
      throw new ApiError(
        400,
        `Invalid status filter. Use: ${INTERVIEW_STATUSES.join(', ')}.`
      );
    }
    baseMatch.status = normalizedStatus;
  }

  const rawMode = interviewMode ?? mode;
  if (typeof rawMode === 'string' && rawMode.trim() && rawMode.trim().toLowerCase() !== 'all') {
    const normalizedMode = rawMode.trim().toLowerCase();
    if (!INTERVIEW_MODES.includes(normalizedMode)) {
      throw new ApiError(
        400,
        `Invalid interview mode filter. Use: ${INTERVIEW_MODES.join(', ')}.`
      );
    }
    baseMatch.interviewMode = normalizedMode;
  }

  if (typeof jobId === 'string' && jobId.trim() && jobId.trim().toLowerCase() !== 'all') {
    ensureValidObjectId(jobId.trim(), 'job ID');
    baseMatch.job = new mongoose.Types.ObjectId(jobId.trim());
  }

  let parsedStart = null;
  let parsedEnd = null;
  if (typeof startDate === 'string' && startDate.trim()) {
    parsedStart = normalizeDateToStartOfDay(startDate.trim());
    if (!parsedStart) {
      throw new ApiError(400, 'Invalid startDate filter.');
    }
  }
  if (typeof endDate === 'string' && endDate.trim()) {
    parsedEnd = normalizeDeadlineToEndOfDay(endDate.trim());
    if (!parsedEnd) {
      throw new ApiError(400, 'Invalid endDate filter.');
    }
  }
  if (parsedStart && parsedEnd && parsedStart > parsedEnd) {
    throw new ApiError(400, 'startDate cannot be after endDate.');
  }
  if (parsedStart || parsedEnd) {
    baseMatch.interviewDate = {};
    if (parsedStart) baseMatch.interviewDate.$gte = parsedStart;
    if (parsedEnd) baseMatch.interviewDate.$lte = parsedEnd;
  }

  const pipeline = [];
  if (Object.keys(baseMatch).length > 0) {
    pipeline.push({ $match: baseMatch });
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
    { $unwind: { path: '$studentDoc', preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: 'studentprofiles',
        localField: 'student',
        foreignField: 'user',
        as: 'profileDoc',
      },
    },
    { $unwind: { path: '$profileDoc', preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: 'jobs',
        localField: 'job',
        foreignField: '_id',
        as: 'jobDoc',
      },
    },
    { $unwind: { path: '$jobDoc', preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: 'applications',
        localField: 'application',
        foreignField: '_id',
        as: 'applicationDoc',
      },
    },
    { $unwind: { path: '$applicationDoc', preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: 'users',
        localField: 'scheduledBy',
        foreignField: '_id',
        as: 'scheduledByDoc',
      },
    },
    { $unwind: { path: '$scheduledByDoc', preserveNullAndEmptyArrays: true } }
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
    { $sort: sortSpec },
    {
      $project: {
        _id: 1,
        interviewDate: 1,
        interviewTime: 1,
        interviewMode: 1,
        meetingLink: 1,
        venue: 1,
        status: 1,
        notes: 1,
        createdAt: 1,
        updatedAt: 1,
        student: {
          $cond: [
            { $ifNull: ['$studentDoc._id', false] },
            {
              _id: '$studentDoc._id',
              name: '$studentDoc.name',
              email: '$studentDoc.email',
              isActive: '$studentDoc.isActive',
            },
            null,
          ],
        },
        studentProfile: {
          $cond: [
            { $ifNull: ['$profileDoc._id', false] },
            {
              _id: '$profileDoc._id',
              rollNumber: '$profileDoc.rollNumber',
              department: '$profileDoc.department',
              graduationYear: '$profileDoc.graduationYear',
              CGPA: '$profileDoc.CGPA',
              phoneNumber: '$profileDoc.phoneNumber',
            },
            null,
          ],
        },
        job: {
          $cond: [
            { $ifNull: ['$jobDoc._id', false] },
            {
              _id: '$jobDoc._id',
              title: '$jobDoc.title',
              company: '$jobDoc.company',
              location: '$jobDoc.location',
              jobType: '$jobDoc.jobType',
              workMode: '$jobDoc.workMode',
              status: '$jobDoc.status',
              isDeleted: '$jobDoc.isDeleted',
            },
            null,
          ],
        },
        application: {
          $cond: [
            { $ifNull: ['$applicationDoc._id', false] },
            {
              _id: '$applicationDoc._id',
              status: '$applicationDoc.status',
              appliedAt: '$applicationDoc.appliedAt',
            },
            null,
          ],
        },
        scheduledBy: {
          $cond: [
            { $ifNull: ['$scheduledByDoc._id', false] },
            {
              _id: '$scheduledByDoc._id',
              name: '$scheduledByDoc.name',
              email: '$scheduledByDoc.email',
            },
            null,
          ],
        },
      },
    },
    {
      $facet: {
        results: [{ $skip: skip }, { $limit: limit }],
        metadata: [{ $count: 'total' }],
      },
    }
  );

  const [aggregated] = await Interview.aggregate(pipeline);
  const interviews = aggregated?.results || [];
  const totalInterviews = aggregated?.metadata?.[0]?.total || 0;
  const totalPages = totalInterviews === 0 ? 0 : Math.ceil(totalInterviews / limit);

  res.status(200).json({
    success: true,
    interviews,
    totalInterviews,
    currentPage: page,
    totalPages,
    limit,
  });
});

/**
 * POST /api/admin/interviews
 * Schedules a new interview for a valid, non-rejected application.
 */
export const scheduleAdminInterview = asyncHandler(async (req, res) => {
  ensureDatabaseConnected();

  const {
    applicationId,
    interviewDate,
    interviewTime,
    interviewMode,
    meetingLink,
    venue,
    notes,
  } = req.body || {};

  if (!applicationId) {
    throw new ApiError(400, 'Application ID is required.');
  }
  ensureValidObjectId(applicationId, 'application ID');

  const application = await Application.findById(applicationId).lean();
  if (!application) {
    throw new ApiError(404, 'Application not found.');
  }

  if (application.status === 'rejected') {
    throw new ApiError(400, 'Cannot schedule an interview for a rejected application.');
  }

  const job = await Job.findById(application.job).select('_id title isDeleted').lean();
  if (!job) {
    throw new ApiError(404, 'Associated job not found.');
  }
  if (job.isDeleted) {
    throw new ApiError(400, 'Cannot schedule an interview for a deleted job.');
  }

  const studentUser = await User.findById(application.student).select('_id role isActive').lean();
  if (!studentUser || studentUser.role !== 'student') {
    throw new ApiError(404, 'Associated student account not found.');
  }

  const existingScheduled = await Interview.findOne({
    application: application._id,
    status: 'scheduled',
  }).lean();
  if (existingScheduled) {
    throw new ApiError(409, 'An active scheduled interview already exists for this application.');
  }

  const normalizedDate = parseInterviewDateOrThrow(interviewDate);
  const normalizedTime = parseInterviewTimeOrThrow(interviewTime);
  const modeFields = validateModeAndLocationFields({
    interviewMode,
    meetingLink,
    venue,
  });
  const trimmedNotes = typeof notes === 'string' ? notes.trim() : '';
  if (trimmedNotes.length > 1000) {
    throw new ApiError(400, 'Notes cannot exceed 1000 characters.');
  }

  const created = await Interview.create({
    application: application._id,
    student: application.student,
    job: application.job,
    interviewDate: normalizedDate,
    interviewTime: normalizedTime,
    interviewMode: modeFields.interviewMode,
    meetingLink: modeFields.meetingLink,
    venue: modeFields.venue,
    status: 'scheduled',
    notes: trimmedNotes,
    scheduledBy: req.user._id,
  });

  const interview = await fetchPopulatedAdminInterview(created._id);

  res.status(201).json({
    success: true,
    message: 'Interview scheduled successfully.',
    interview,
  });
});

/**
 * GET /api/admin/interviews/:interviewId
 * Returns complete populated interview details for admin.
 */
export const getAdminInterviewById = asyncHandler(async (req, res) => {
  ensureDatabaseConnected();
  const { interviewId } = req.params;
  ensureValidObjectId(interviewId);

  const interview = await fetchPopulatedAdminInterview(interviewId);
  if (!interview) {
    throw new ApiError(404, 'Interview not found.');
  }

  res.status(200).json({
    success: true,
    interview,
  });
});

/**
 * PUT /api/admin/interviews/:interviewId
 * Updates interview schedule/details safely.
 */
export const updateAdminInterview = asyncHandler(async (req, res) => {
  ensureDatabaseConnected();
  const { interviewId } = req.params;
  ensureValidObjectId(interviewId);

  const interview = await Interview.findById(interviewId);
  if (!interview) {
    throw new ApiError(404, 'Interview not found.');
  }

  const {
    interviewDate,
    interviewTime,
    interviewMode,
    meetingLink,
    venue,
    status,
    notes,
  } = req.body || {};

  const nextDate =
    interviewDate !== undefined
      ? parseInterviewDateOrThrow(interviewDate)
      : interview.interviewDate;
  const nextTime =
    interviewTime !== undefined
      ? parseInterviewTimeOrThrow(interviewTime)
      : interview.interviewTime;

  const nextModeInput = interviewMode !== undefined ? interviewMode : interview.interviewMode;
  const nextLinkInput = meetingLink !== undefined ? meetingLink : interview.meetingLink;
  const nextVenueInput = venue !== undefined ? venue : interview.venue;

  const validatedModeFields = validateModeAndLocationFields({
    interviewMode: nextModeInput,
    meetingLink: nextLinkInput,
    venue: nextVenueInput,
  });

  let nextStatus = interview.status;
  if (status !== undefined) {
    const normalizedStatus = String(status).trim().toLowerCase();
    if (!INTERVIEW_STATUSES.includes(normalizedStatus)) {
      throw new ApiError(
        400,
        `Status must be one of: ${INTERVIEW_STATUSES.join(', ')}.`
      );
    }
    if (normalizedStatus === 'scheduled' && interview.status !== 'scheduled') {
      const conflict = await Interview.findOne({
        _id: { $ne: interview._id },
        application: interview.application,
        status: 'scheduled',
      }).lean();
      if (conflict) {
        throw new ApiError(
          409,
          'Another active scheduled interview already exists for this application.'
        );
      }
    }
    nextStatus = normalizedStatus;
  }

  let nextNotes = interview.notes;
  if (notes !== undefined) {
    const trimmedNotes = typeof notes === 'string' ? notes.trim() : '';
    if (trimmedNotes.length > 1000) {
      throw new ApiError(400, 'Notes cannot exceed 1000 characters.');
    }
    nextNotes = trimmedNotes;
  }

  interview.interviewDate = nextDate;
  interview.interviewTime = nextTime;
  interview.interviewMode = validatedModeFields.interviewMode;
  interview.meetingLink = validatedModeFields.meetingLink;
  interview.venue = validatedModeFields.venue;
  interview.status = nextStatus;
  interview.notes = nextNotes;

  await interview.save();
  const updated = await fetchPopulatedAdminInterview(interview._id);

  res.status(200).json({
    success: true,
    message: 'Interview updated successfully.',
    interview: updated,
  });
});

/**
 * PATCH /api/admin/interviews/:interviewId/status
 * Updates interview status (scheduled, completed, cancelled).
 */
export const updateAdminInterviewStatus = asyncHandler(async (req, res) => {
  ensureDatabaseConnected();
  const { interviewId } = req.params;
  ensureValidObjectId(interviewId);

  const { status, notes } = req.body || {};
  if (!status || typeof status !== 'string') {
    throw new ApiError(400, 'Interview status is required.');
  }

  const normalizedStatus = status.trim().toLowerCase();
  if (!INTERVIEW_STATUSES.includes(normalizedStatus)) {
    throw new ApiError(
      400,
      `Status must be one of: ${INTERVIEW_STATUSES.join(', ')}.`
    );
  }

  const interview = await Interview.findById(interviewId);
  if (!interview) {
    throw new ApiError(404, 'Interview not found.');
  }

  if (normalizedStatus === 'scheduled' && interview.status !== 'scheduled') {
    const conflict = await Interview.findOne({
      _id: { $ne: interview._id },
      application: interview.application,
      status: 'scheduled',
    }).lean();
    if (conflict) {
      throw new ApiError(
        409,
        'Another active scheduled interview already exists for this application.'
      );
    }
  }

  interview.status = normalizedStatus;
  if (notes !== undefined) {
    const trimmedNotes = typeof notes === 'string' ? notes.trim() : '';
    if (trimmedNotes.length > 1000) {
      throw new ApiError(400, 'Notes cannot exceed 1000 characters.');
    }
    interview.notes = trimmedNotes;
  }

  await interview.save();
  const updated = await fetchPopulatedAdminInterview(interview._id);

  res.status(200).json({
    success: true,
    message: `Interview marked as ${normalizedStatus}.`,
    interview: updated,
  });
});

/**
 * DELETE /api/admin/interviews/:interviewId
 * Safely cancels an interview (status = 'cancelled') without deleting the application.
 */
export const cancelAdminInterview = asyncHandler(async (req, res) => {
  ensureDatabaseConnected();
  const { interviewId } = req.params;
  ensureValidObjectId(interviewId);

  const interview = await Interview.findById(interviewId);
  if (!interview) {
    throw new ApiError(404, 'Interview not found.');
  }

  if (interview.status === 'cancelled') {
    const existing = await fetchPopulatedAdminInterview(interview._id);
    return res.status(200).json({
      success: true,
      message: 'Interview is already cancelled.',
      interview: existing,
    });
  }

  interview.status = 'cancelled';
  if (typeof req.body?.notes === 'string' && req.body.notes.trim()) {
    const trimmedNotes = req.body.notes.trim();
    if (trimmedNotes.length > 1000) {
      throw new ApiError(400, 'Notes cannot exceed 1000 characters.');
    }
    interview.notes = trimmedNotes;
  }

  await interview.save();
  const cancelled = await fetchPopulatedAdminInterview(interview._id);

  return res.status(200).json({
    success: true,
    message: 'Interview cancelled successfully.',
    interview: cancelled,
  });
});

/**
 * GET /api/student/interviews
 * Returns only the logged-in student's interviews with timeframe/status/mode filters and pagination.
 */
export const getStudentInterviews = asyncHandler(async (req, res) => {
  ensureDatabaseConnected();

  const { status, interviewMode, mode, timeframe = 'all' } = req.query;
  const { page, limit, skip } = parsePaginationParams(req.query);

  const query = { student: req.user._id };

  if (typeof status === 'string' && status.trim() && status.trim().toLowerCase() !== 'all') {
    const normalizedStatus = status.trim().toLowerCase();
    if (!INTERVIEW_STATUSES.includes(normalizedStatus)) {
      throw new ApiError(
        400,
        `Invalid status filter. Use: ${INTERVIEW_STATUSES.join(', ')}.`
      );
    }
    query.status = normalizedStatus;
  }

  const rawMode = interviewMode ?? mode;
  if (typeof rawMode === 'string' && rawMode.trim() && rawMode.trim().toLowerCase() !== 'all') {
    const normalizedMode = rawMode.trim().toLowerCase();
    if (!INTERVIEW_MODES.includes(normalizedMode)) {
      throw new ApiError(
        400,
        `Invalid interview mode filter. Use: ${INTERVIEW_MODES.join(', ')}.`
      );
    }
    query.interviewMode = normalizedMode;
  }

  const normalizedTimeframe = String(timeframe || 'all').trim().toLowerCase();
  const todayStartIst = normalizeDateToStartOfDay(new Date());

  if (normalizedTimeframe === 'upcoming') {
    if (query.status && query.status !== 'scheduled') {
      // Non-scheduled statuses cannot match "upcoming scheduled"
      return res.status(200).json({
        success: true,
        interviews: [],
        totalInterviews: 0,
        currentPage: page,
        totalPages: 0,
        limit,
      });
    }
    query.status = 'scheduled';
    query.interviewDate = { $gte: todayStartIst };
  } else if (normalizedTimeframe === 'past') {
    query.$or = [
      { status: { $in: ['completed', 'cancelled'] } },
      { interviewDate: { $lt: todayStartIst } },
    ];
  } else if (normalizedTimeframe !== 'all') {
    throw new ApiError(400, 'Invalid timeframe filter. Use: all, upcoming, or past.');
  }

  const sortOrder =
    normalizedTimeframe === 'upcoming'
      ? { interviewDate: 1, interviewTime: 1, createdAt: -1 }
      : { interviewDate: -1, interviewTime: -1, createdAt: -1 };

  const [interviews, totalInterviews] = await Promise.all([
    Interview.find(query)
      .select('-scheduledBy')
      .populate({
        path: 'job',
        select: 'title company location jobType workMode',
      })
      .populate({
        path: 'application',
        select: 'status appliedAt',
      })
      .sort(sortOrder)
      .skip(skip)
      .limit(limit)
      .lean(),
    Interview.countDocuments(query),
  ]);

  const totalPages = totalInterviews === 0 ? 0 : Math.ceil(totalInterviews / limit);

  return res.status(200).json({
    success: true,
    interviews,
    totalInterviews,
    currentPage: page,
    totalPages,
    limit,
  });
});

