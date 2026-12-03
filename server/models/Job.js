import mongoose from 'mongoose';
import {
  normalizeDeadlineToEndOfDay,
  normalizeDepartmentList,
  normalizeSkillList,
} from '../utils/eligibility.js';

const jobSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Job title is required'],
      trim: true,
      minlength: [2, 'Job title must be at least 2 characters'],
      maxlength: [150, 'Job title cannot exceed 150 characters'],
    },
    company: {
      type: String,
      required: [true, 'Company name is required'],
      trim: true,
      minlength: [2, 'Company name must be at least 2 characters'],
      maxlength: [120, 'Company name cannot exceed 120 characters'],
    },
    description: {
      type: String,
      required: [true, 'Job description is required'],
      trim: true,
      minlength: [10, 'Job description must be at least 10 characters'],
      maxlength: [5000, 'Job description cannot exceed 5000 characters'],
    },
    location: {
      type: String,
      required: [true, 'Location is required'],
      trim: true,
      minlength: [2, 'Location must be at least 2 characters'],
      maxlength: [120, 'Location cannot exceed 120 characters'],
    },
    jobType: {
      type: String,
      enum: {
        values: ['full-time', 'internship'],
        message: 'Job type must be full-time or internship',
      },
      required: [true, 'Job type is required'],
      lowercase: true,
      trim: true,
      default: 'full-time',
    },
    workMode: {
      type: String,
      enum: {
        values: ['remote', 'hybrid', 'on-site'],
        message: 'Work mode must be remote, hybrid, or on-site',
      },
      required: [true, 'Work mode is required'],
      lowercase: true,
      trim: true,
      default: 'on-site',
    },
    salary: {
      type: String,
      required: [true, 'Salary or stipend is required'],
      trim: true,
      maxlength: [100, 'Salary or stipend cannot exceed 100 characters'],
    },
    requiredSkills: {
      type: [String],
      default: [],
      set: normalizeSkillList,
    },
    minimumCGPA: {
      type: Number,
      required: [true, 'Minimum CGPA is required'],
      min: [0, 'Minimum CGPA cannot be negative'],
      max: [10, 'Minimum CGPA cannot exceed 10'],
      default: 0,
    },
    maximumBacklogs: {
      type: Number,
      required: [true, 'Maximum backlogs is required'],
      min: [0, 'Maximum backlogs cannot be negative'],
      validate: {
        validator: Number.isInteger,
        message: 'Maximum backlogs must be a whole number',
      },
      default: 0,
    },
    // Empty array indicates the job is open to all departments
    eligibleDepartments: {
      type: [String],
      default: [],
      set: normalizeDepartmentList,
    },
    graduationYear: {
      type: Number,
      required: [true, 'Eligible graduation year is required'],
      min: [2000, 'Graduation year must be between 2000 and 2100'],
      max: [2100, 'Graduation year must be between 2000 and 2100'],
      validate: {
        validator: Number.isInteger,
        message: 'Graduation year must be a whole number',
      },
    },
    openings: {
      type: Number,
      required: [true, 'Number of openings is required'],
      min: [1, 'Number of openings must be at least 1'],
      validate: {
        validator: Number.isInteger,
        message: 'Number of openings must be a whole number',
      },
      default: 1,
    },
    applicationDeadline: {
      type: Date,
      required: [true, 'Application deadline is required'],
      set: (value) => normalizeDeadlineToEndOfDay(value),
      validate: {
        validator: (value) => value instanceof Date && !Number.isNaN(value.getTime()),
        message: 'Application deadline must be a valid date',
      },
    },
    status: {
      type: String,
      enum: {
        values: ['open', 'closed', 'draft'],
        message: 'Job status must be open, closed, or draft',
      },
      lowercase: true,
      trim: true,
      default: 'open',
      required: true,
    },
    // Soft deletion preserves linked Application records and historical placement data
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Creator admin user is required'],
    },
  },
  {
    timestamps: true,
  }
);

jobSchema.index({ isDeleted: 1, status: 1, applicationDeadline: 1 });
jobSchema.index({ createdBy: 1, createdAt: -1 });
jobSchema.index({ isDeleted: 1, status: 1, jobType: 1, workMode: 1 });

/**
 * Excludes soft-deleted job postings while preserving historical records for Application.populate().
 */
jobSchema.query.notDeleted = function notDeleted() {
  return this.where({ isDeleted: { $ne: true } });
};

/**
 * Standard student-facing query scope: excludes soft-deleted, draft, and closed jobs.
 */
jobSchema.query.studentVisible = function studentVisible() {
  return this.where({ isDeleted: { $ne: true }, status: 'open' });
};

const Job = mongoose.model('Job', jobSchema);

export default Job;
