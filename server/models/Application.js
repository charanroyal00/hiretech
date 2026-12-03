import mongoose from 'mongoose';

const APPLICATION_STATUSES = ['applied', 'shortlisted', 'rejected', 'selected'];

const statusHistoryEntrySchema = new mongoose.Schema(
  {
    previousStatus: {
      type: String,
      enum: [...APPLICATION_STATUSES, null],
      default: null,
    },
    newStatus: {
      type: String,
      enum: APPLICATION_STATUSES,
      required: true,
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    changedAt: {
      type: Date,
      default: Date.now,
    },
    note: {
      type: String,
      trim: true,
      maxlength: [500, 'Status history note cannot exceed 500 characters'],
      default: '',
    },
  },
  { _id: false }
);

const applicationSchema = new mongoose.Schema(
  {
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
    status: {
      type: String,
      enum: {
        values: APPLICATION_STATUSES,
        message: 'Status must be applied, shortlisted, rejected, or selected',
      },
      default: 'applied',
    },
    appliedAt: {
      type: Date,
      default: Date.now,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    // Backward-compatible status transition audit trail (defaults to [] for existing docs)
    statusHistory: {
      type: [statusHistoryEntrySchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

// Prevent the same student from applying to the same job multiple times
applicationSchema.index({ student: 1, job: 1 }, { unique: true });
applicationSchema.index({ job: 1, status: 1 });
applicationSchema.index({ student: 1, appliedAt: -1 });

const Application = mongoose.model('Application', applicationSchema);

export default Application;
