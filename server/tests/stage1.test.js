import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import Job from '../models/Job.js';
import Application from '../models/Application.js';
import {
  evaluateAcademicEligibility,
  evaluateApplicationEligibility,
  isDeadlinePassed,
  normalizeDeadlineToEndOfDay,
  normalizeDepartmentList,
  normalizeSkillList,
} from '../utils/eligibility.js';

const dummyUserId = new mongoose.Types.ObjectId();

function buildValidJobData(overrides = {}) {
  return {
    title: 'Software Development Engineer',
    company: 'Razorpay',
    description: 'Build resilient checkout and payment processing microservices.',
    location: 'Bengaluru',
    jobType: 'full-time',
    workMode: 'hybrid',
    salary: '18.5 LPA',
    requiredSkills: [' Node.js ', 'node.js', 'MongoDB', 'React.js'],
    minimumCGPA: 7.5,
    maximumBacklogs: 0,
    eligibleDepartments: [' cse ', 'IT', 'CSE'],
    graduationYear: 2026,
    openings: 5,
    applicationDeadline: '2026-12-20',
    status: 'open',
    createdBy: dummyUserId,
    ...overrides,
  };
}

test('Job schema validates valid payload and normalizes departments, skills, and calendar deadline', async () => {
  const job = new Job(buildValidJobData());
  await job.validate();

  assert.deepEqual(job.eligibleDepartments, ['CSE', 'IT']);
  assert.deepEqual(job.requiredSkills, ['Node.js', 'MongoDB', 'React.js']);
  assert.equal(job.workMode, 'hybrid');
  assert.equal(job.openings, 5);
  assert.equal(job.status, 'open');
  assert.equal(job.isDeleted, false);
  assert.equal(job.deletedAt, null);
  // Date-only input defaults to IST (UTC+05:30): 2026-12-20 23:59:59.999 IST == 2026-12-20T18:29:59.999Z
  assert.equal(job.applicationDeadline.toISOString(), '2026-12-20T18:29:59.999Z');
});

test('Job schema rejects invalid CGPA, backlogs, openings, status, workMode, and impossible dates', async () => {
  await assert.rejects(
    new Job(buildValidJobData({ minimumCGPA: 10.5 })).validate(),
    /Minimum CGPA cannot exceed 10/
  );
  await assert.rejects(
    new Job(buildValidJobData({ minimumCGPA: -1 })).validate(),
    /Minimum CGPA cannot be negative/
  );
  await assert.rejects(
    new Job(buildValidJobData({ maximumBacklogs: 1.5 })).validate(),
    /Maximum backlogs must be a whole number/
  );
  await assert.rejects(
    new Job(buildValidJobData({ openings: 0 })).validate(),
    /Number of openings must be at least 1/
  );
  await assert.rejects(
    new Job(buildValidJobData({ status: 'active' })).validate(),
    /Job status must be open, closed, or draft/
  );
  await assert.rejects(
    new Job(buildValidJobData({ workMode: 'anywhere' })).validate(),
    /Work mode must be remote, hybrid, or on-site/
  );
  await assert.rejects(
    new Job(buildValidJobData({ applicationDeadline: '2026-02-30' })).validate()
  );
});

test('Job and Application schemas preserve and define required MongoDB indexes', () => {
  const jobIndexes = Job.schema.indexes();
  assert.ok(
    jobIndexes.some(
      ([fields]) =>
        fields.isDeleted === 1 && fields.status === 1 && fields.applicationDeadline === 1
    )
  );
  assert.ok(jobIndexes.some(([fields]) => fields.createdBy === 1 && fields.createdAt === -1));

  const appIndexes = Application.schema.indexes();
  assert.ok(
    appIndexes.some(
      ([fields, opts]) => fields.student === 1 && fields.job === 1 && opts.unique === true
    ),
    'Application unique compound index { student: 1, job: 1 } must remain intact'
  );
  assert.ok(appIndexes.some(([fields]) => fields.job === 1 && fields.status === 1));
  assert.ok(appIndexes.some(([fields]) => fields.student === 1 && fields.appliedAt === -1));
});

test('Department and skill normalization deduplicates cleanly', () => {
  assert.deepEqual(normalizeDepartmentList(' cse, it , CSE, ece '), ['CSE', 'IT', 'ECE']);
  assert.deepEqual(normalizeSkillList([' React.js ', 'react.js', '  Node   JS ']), [
    'React.js',
    'Node JS',
  ]);
});

test('Deadline helper defaults date-only strings to IST (UTC+05:30) and supports explicit timezone offsets', () => {
  // Default IST (UTC+05:30): 2026-12-20 23:59:59.999 IST == 2026-12-20T18:29:59.999Z
  const eodIst = normalizeDeadlineToEndOfDay('2026-12-20');
  assert.equal(eodIst.toISOString(), '2026-12-20T18:29:59.999Z');

  // Final millisecond of 2026-12-20 IST (23:59:59.999 IST) -> NOT expired
  assert.equal(isDeadlinePassed('2026-12-20', new Date('2026-12-20T18:29:59.999Z')), false);
  // First millisecond after deadline (2026-12-21 00:00:00.000 IST) -> expired
  assert.equal(isDeadlinePassed('2026-12-20', new Date('2026-12-20T18:30:00.000Z')), true);

  // Also verify comparing against stored Job applicationDeadline
  const job = new Job(buildValidJobData({ applicationDeadline: '2026-12-20' }));
  assert.equal(isDeadlinePassed(job.applicationDeadline, new Date('2026-12-20T18:29:59.999Z')), false);
  assert.equal(isDeadlinePassed(job.applicationDeadline, new Date('2026-12-20T18:30:00.000Z')), true);

  // Explicit UTC offset (0) overrides IST default
  const eodUtc = normalizeDeadlineToEndOfDay('2026-12-20', 0);
  assert.equal(eodUtc.toISOString(), '2026-12-20T23:59:59.999Z');
  assert.equal(
    isDeadlinePassed('2026-12-20', new Date('2026-12-20T23:59:59.999Z'), { utcOffsetMinutes: 0 }),
    false
  );
  assert.equal(
    isDeadlinePassed('2026-12-20', new Date('2026-12-21T00:00:00.000Z'), { utcOffsetMinutes: 0 }),
    true
  );
});

test('Eligibility evaluation passes boundary values and treats empty eligibleDepartments as open to all', () => {
  const student = {
    CGPA: 7.5,
    backlogs: 0,
    department: 'mech',
    graduationYear: 2026,
  };
  const openToAllJob = buildValidJobData({ eligibleDepartments: [] });

  const academic = evaluateAcademicEligibility(student, openToAllJob);
  assert.equal(academic.isEligible, true);
  assert.deepEqual(academic.reasons, []);

  const readiness = evaluateApplicationEligibility(student, openToAllJob, {
    now: new Date('2026-12-10T10:00:00.000Z'),
  });
  assert.equal(readiness.canApply, true);
});

test('Eligibility evaluation reports clear reasons for every failed criterion and job state', () => {
  const ineligibleStudent = {
    CGPA: 6.4,
    backlogs: 2,
    department: 'MECH',
    graduationYear: 2025,
  };
  const job = buildValidJobData({
    status: 'closed',
    eligibleDepartments: ['CSE', 'IT'],
    minimumCGPA: 7.5,
    maximumBacklogs: 0,
    graduationYear: 2026,
    applicationDeadline: '2026-12-01',
  });

  const result = evaluateApplicationEligibility(ineligibleStudent, job, {
    now: new Date('2026-12-05T12:00:00.000Z'),
  });

  assert.equal(result.canApply, false);
  assert.equal(result.isAcademicallyEligible, false);
  assert.equal(result.isJobAcceptingApplications, false);
  assert.equal(result.availabilityReasons.length, 2);
  assert.equal(result.academicReasons.length, 4);
  assert.match(result.reasons.join('\n'), /Minimum CGPA required is 7\.50/);
  assert.match(result.reasons.join('\n'), /Maximum allowed backlogs is 0/);
  assert.match(result.reasons.join('\n'), /Open only to CSE, IT/);
  assert.match(result.reasons.join('\n'), /2026 graduating batch/);
  assert.match(result.reasons.join('\n'), /closed/);
  assert.match(result.reasons.join('\n'), /deadline/);
});

test('Deadline helper handles explicit ISO timezone offsets and JS Date midnight in target timezone', () => {
  // Explicit +05:30 midnight -> 23:59:59.999+05:30 == 2026-12-20T18:29:59.999Z
  const fromIsoOffset = normalizeDeadlineToEndOfDay('2026-12-20T00:00:00+05:30');
  assert.equal(fromIsoOffset.toISOString(), '2026-12-20T18:29:59.999Z');
  assert.equal(isDeadlinePassed('2026-12-20T00:00:00+05:30', new Date('2026-12-20T18:00:00.000Z')), false);
  assert.equal(isDeadlinePassed('2026-12-20T00:00:00+05:30', new Date('2026-12-20T18:35:00.000Z')), true);

  // JS Date representing Dec 20 00:00:00+05:30 (2026-12-19T18:30:00.000Z) with utcOffsetMinutes=330
  const fromDateInIst = normalizeDeadlineToEndOfDay(new Date('2026-12-19T18:30:00.000Z'), 330);
  assert.equal(fromDateInIst.toISOString(), '2026-12-20T18:29:59.999Z');
});

test('Mongoose setter preserves existing non-midnight deadlines during document updates', async () => {
  const istEndOfDay = '2026-12-20T18:29:59.999Z';
  const job = new Job(buildValidJobData({ applicationDeadline: istEndOfDay }));
  await job.validate();
  assert.equal(job.applicationDeadline.toISOString(), istEndOfDay);

  // Updating an unrelated field does not alter applicationDeadline
  job.set({ title: 'Senior SDE-1' });
  await job.validate();
  assert.equal(job.applicationDeadline.toISOString(), istEndOfDay);

  // Re-setting the existing non-midnight deadline preserves exact millisecond timestamp
  job.set({ applicationDeadline: new Date(istEndOfDay) });
  await job.validate();
  assert.equal(job.applicationDeadline.toISOString(), istEndOfDay);
});

test('Job query helpers consistently exclude soft-deleted jobs for student queries', () => {
  const notDeletedFilter = Job.find().notDeleted().getFilter();
  assert.deepEqual(notDeletedFilter, { isDeleted: { $ne: true } });

  const studentFilter = Job.find().studentVisible().getFilter();
  assert.deepEqual(studentFilter, { isDeleted: { $ne: true }, status: 'open' });
});


