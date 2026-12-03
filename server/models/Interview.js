import mongoose from 'mongoose';
import { normalizeDateToStartOfDay } from '../utils/eligibility.js';

const interviewSchema = new mongoose.Schema(
  {
    application: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Application',
      required: [true, 'Application reference is required'],
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Student reference is required'],
    },
    job: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Job',
      required: [true, 'Job reference is required'],
    },
    // Stored normalized to 00:00:00.000 IST (UTC+05:30) for consistent calendar-date comparisons
    interviewDate: {
      type: Date,
      required: [true, 'Interview date is required'],
      set: (value) => normalizeDateToStartOfDay(value),
      validate: {
        validator: (value) => value instanceof Date && !Number.isNaN(value.getTime()),
        message: 'Interview date must be a valid date',
      },
    },
    interviewTime: {
      type: String,
      required: [true, 'Interview time is required'],
      trim: true,
      minlength: [2, 'Interview time must be at least 2 characters'],
      maxlength: [60, 'Interview time cannot exceed 60 characters'],
    },
    interviewMode: {
      type: String,
      enum: {
        values: ['online', 'offline', 'phone'],
        message: 'Interview mode must be online, offline, or phone',
      },
      lowercase: true,
      trim: true,
      required: [true, 'Interview mode is required'],
      default: 'online',
    },
    meetingLink: {
      type: String,
      trim: true,
      maxlength: [500, 'Meeting link cannot exceed 500 characters'],
      default: '',
    },
    venue: {
      type: String,
      trim: true,
      maxlength: [300, 'Venue cannot exceed 300 characters'],
      default: '',
    },
    status: {
      type: String,
      enum: {
        values: ['scheduled', 'completed', 'cancelled'],
        message: 'Interview status must be scheduled, completed, or cancelled',
      },
      lowercase: true,
      trim: true,
      default: 'scheduled',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [1000, 'Interview notes cannot exceed 1000 characters'],
      default: '',
    },
    scheduledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

interviewSchema.pre('validate', function validateLocation(next) {
  if (!this.meetingLink && !this.venue) {
    this.invalidate('meetingLink', 'Either meetingLink or venue must be provided');
  }
  next();
});

interviewSchema.index({ application: 1, status: 1 });
interviewSchema.index({ student: 1, status: 1, interviewDate: 1 });
interviewSchema.index({ status: 1, interviewDate: 1 });

const Interview = mongoose.model('Interview', interviewSchema);

export default Interview;
