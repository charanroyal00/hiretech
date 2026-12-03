import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import env from '../config/env.js';
import { configureSrvDnsFallback } from '../config/db.js';
import { Application, Job, StudentProfile, User } from '../models/index.js';

const BASE_URL = `http://127.0.0.1:${env.port}/api`;
const runTag = Date.now();
const sharedPass = crypto.randomBytes(12).toString('hex');

const student1Email = `s5.stu1.${runTag}@hiretrack.test`;
const student1Roll = `S5A_${runTag}`;
const student2Email = `s5.stu2.${runTag}@hiretrack.test`;
const student2Roll = `S5B_${runTag}`;

let adminToken = '';
let student1Token = '';
let student1Id = null;
let student2Token = '';
let student2Id = null;
let baselineAdminOverview = null;

const createdJobIds = [];
const jobIds = {};

async function apiRequest(path, { method = 'GET', token = '', body = undefined } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json();
  return { status: res.status, data };
}

function getDateOffsetIso(daysFromToday) {
  const d = new Date(Date.now() + daysFromToday * 86_400_000);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

async function createAdminJob(payload) {
  const res = await apiRequest('/admin/jobs', {
    method: 'POST',
    token: adminToken,
    body: payload,
  });
  assert.equal(res.status, 201);
  createdJobIds.push(res.data.job._id);
  return res.data.job;
}

before(async () => {
  configureSrvDnsFallback(env.mongoUri);
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 5000 });

  const adminLogin = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: env.adminEmail, password: env.adminPassword },
  });
  assert.equal(adminLogin.status, 200);
  adminToken = adminLogin.data.token;

  // Capture baseline before inserting test entities
  const baseRes = await apiRequest('/admin/analytics/overview', { token: adminToken });
  assert.equal(baseRes.status, 200);
  baselineAdminOverview = baseRes.data;

  // Register Student 1 (CSE 2026) and Student 2 (IT 2026 - kept empty of applications)
  const reg1 = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Stage 5 Student One',
      email: student1Email,
      password: sharedPass,
      rollNumber: student1Roll,
      department: 'CSE',
      graduationYear: 2026,
      CGPA: 8.8,
      backlogs: 0,
    },
  });
  assert.equal(reg1.status, 201);
  student1Token = reg1.data.token;
  student1Id = reg1.data.user.id;

  const reg2 = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Stage 5 Student Two',
      email: student2Email,
      password: sharedPass,
      rollNumber: student2Roll,
      department: 'IT',
      graduationYear: 2026,
      CGPA: 8.2,
      backlogs: 0,
    },
  });
  assert.equal(reg2.status, 201);
  student2Token = reg2.data.token;
  student2Id = reg2.data.user.id;

  const futureDate = getDateOffsetIso(10);

  // Create 1 open full-time, 1 open internship, 1 closed full-time, and 1 soft-deleted job
  const openFullTime = await createAdminJob({
    title: `Analytics SDE ${runTag}`,
    company: 'Razorpay',
    description: 'Platform backend engineering role for campus analytics test.',
    location: 'Bengaluru',
    jobType: 'full-time',
    workMode: 'hybrid',
    salary: '18 LPA',
    minimumCGPA: 7.5,
    maximumBacklogs: 0,
    eligibleDepartments: ['CSE'],
    graduationYear: 2026,
    openings: 3,
    applicationDeadline: futureDate,
    status: 'open',
  });
  jobIds.openFullTime = openFullTime._id;

  const openIntern = await createAdminJob({
    title: `Analytics Intern ${runTag}`,
    company: 'Atlassian',
    description: 'Product UI engineering internship role for campus analytics test.',
    location: 'Remote',
    jobType: 'internship',
    workMode: 'remote',
    salary: '60,000 / month',
    minimumCGPA: 7.0,
    maximumBacklogs: 0,
    eligibleDepartments: [],
    graduationYear: 2026,
    openings: 2,
    applicationDeadline: futureDate,
    status: 'open',
  });
  jobIds.openIntern = openIntern._id;

  const closedJob = await createAdminJob({
    title: `Analytics Closed ${runTag}`,
    company: 'ClosedCo',
    description: 'Closed role for job status breakdown verification.',
    location: 'Pune',
    jobType: 'full-time',
    workMode: 'on-site',
    salary: '11 LPA',
    minimumCGPA: 7.0,
    maximumBacklogs: 0,
    eligibleDepartments: ['CSE'],
    graduationYear: 2026,
    openings: 1,
    applicationDeadline: futureDate,
    status: 'closed',
  });
  jobIds.closedJob = closedJob._id;

  const deletedJob = await createAdminJob({
    title: `Analytics Deleted ${runTag}`,
    company: 'DeletedCo',
    description: 'Soft-deleted role that must be excluded from job counts.',
    location: 'Mumbai',
    jobType: 'full-time',
    workMode: 'on-site',
    salary: '14 LPA',
    minimumCGPA: 7.0,
    maximumBacklogs: 0,
    eligibleDepartments: ['CSE'],
    graduationYear: 2026,
    openings: 1,
    applicationDeadline: futureDate,
    status: 'open',
  });
  jobIds.deletedJob = deletedJob._id;

  // Student 1 applies to openFullTime, openIntern, and deletedJob (before deletion)
  const a1 = await apiRequest(`/student/jobs/${jobIds.openFullTime}/apply`, {
    method: 'POST',
    token: student1Token,
  });
  const a2 = await apiRequest(`/student/jobs/${jobIds.openIntern}/apply`, {
    method: 'POST',
    token: student1Token,
  });
  const a3 = await apiRequest(`/student/jobs/${jobIds.deletedJob}/apply`, {
    method: 'POST',
    token: student1Token,
  });
  assert.equal(a1.status, 201);
  assert.equal(a2.status, 201);
  assert.equal(a3.status, 201);

  // Set distinct statuses directly in DB to verify breakdown counts
  await Application.findByIdAndUpdate(a2.data.application.id, { status: 'shortlisted' });
  await Application.findByIdAndUpdate(a3.data.application.id, { status: 'selected' });

  // Soft-delete deletedJob
  const delRes = await apiRequest(`/admin/jobs/${jobIds.deletedJob}`, {
    method: 'DELETE',
    token: adminToken,
  });
  assert.equal(delRes.status, 200);
});

after(async () => {
  if (mongoose.connection.readyState === 1) {
    const userIds = [student1Id, student2Id].filter(Boolean);
    if (createdJobIds.length > 0) {
      await Application.deleteMany({ job: { $in: createdJobIds } });
      await Job.deleteMany({ _id: { $in: createdJobIds } });
    }
    if (userIds.length > 0) {
      await Application.deleteMany({ student: { $in: userIds } });
      await StudentProfile.deleteMany({ user: { $in: userIds } });
      await User.deleteMany({ _id: { $in: userIds } });
    }
    await mongoose.disconnect();
  }
});

test('Admin analytics RBAC and query validation', async () => {
  assert.equal((await apiRequest('/admin/analytics/overview')).status, 401);
  assert.equal((await apiRequest('/admin/analytics/overview', { token: student1Token })).status, 403);
  assert.equal((await apiRequest('/admin/analytics/applications', { token: student1Token })).status, 403);
  assert.equal((await apiRequest('/admin/analytics/departments', { token: student1Token })).status, 403);
  assert.equal((await apiRequest('/admin/analytics/jobs', { token: student1Token })).status, 403);

  assert.equal((await apiRequest('/admin/analytics/overview?limit=0', { token: adminToken })).status, 400);
  assert.equal(
    (await apiRequest('/admin/analytics/applications?status=unknown', { token: adminToken })).status,
    400
  );
});

test('Admin analytics returns accurate counts, breakdowns, department stats, and excludes soft-deleted jobs', async () => {
  const overviewRes = await apiRequest('/admin/analytics/overview?limit=10', { token: adminToken });
  assert.equal(overviewRes.status, 200);
  const { summary, applicationStatusBreakdown, jobTypeDistribution, recentJobs } = overviewRes.data;
  const baseSum = baselineAdminOverview.summary;

  assert.equal(summary.totalStudents, baseSum.totalStudents + 2);
  // 4 created, 1 soft-deleted -> +3 non-deleted jobs (2 open, 1 closed)
  assert.equal(summary.totalJobs, baseSum.totalJobs + 3);
  assert.equal(summary.openJobs, baseSum.openJobs + 2);
  assert.equal(summary.closedJobs, baseSum.closedJobs + 1);
  assert.equal(summary.totalApplications, baseSum.totalApplications + 3);
  assert.equal(summary.pendingApplications, baseSum.pendingApplications + 1);
  assert.equal(summary.shortlistedApplications, baseSum.shortlistedApplications + 1);
  assert.equal(summary.selectedApplications, baseSum.selectedApplications + 1);

  assert.equal(
    applicationStatusBreakdown.applied +
      applicationStatusBreakdown.shortlisted +
      applicationStatusBreakdown.selected +
      applicationStatusBreakdown.rejected,
    summary.totalApplications
  );

  // Soft-deleted job must not appear in recentJobs or jobTypeDistribution
  assert.ok(!recentJobs.some((j) => j._id === jobIds.deletedJob));
  assert.equal(
    jobTypeDistribution.fullTime,
    baselineAdminOverview.jobTypeDistribution.fullTime + 2
  );
  assert.equal(
    jobTypeDistribution.internship,
    baselineAdminOverview.jobTypeDistribution.internship + 1
  );

  // Department analytics
  const deptRes = await apiRequest('/admin/analytics/departments', { token: adminToken });
  assert.equal(deptRes.status, 200);
  const cseDept = deptRes.data.departments.find((d) => d.department === 'CSE');
  assert.ok(cseDept);
  assert.ok(cseDept.studentsCount >= 1);
  assert.ok(cseDept.totalApplications >= 3);
  assert.ok(cseDept.shortlisted >= 1);
  assert.ok(cseDept.selected >= 1);

  // Applications & jobs dedicated endpoints
  const appsRes = await apiRequest('/admin/analytics/applications?status=shortlisted', {
    token: adminToken,
  });
  assert.equal(appsRes.status, 200);
  assert.ok(appsRes.data.recentApplications.every((a) => a.status === 'shortlisted'));

  const jobsRes = await apiRequest('/admin/analytics/jobs?limit=10', { token: adminToken });
  assert.equal(jobsRes.status, 200);
  assert.ok(!jobsRes.data.topAppliedJobs.some((j) => j._id === jobIds.deletedJob));
});

test('Student analytics enforces RBAC, isolates student data, and handles empty student state', async () => {
  // Unauthenticated and Admin blocked
  assert.equal((await apiRequest('/student/analytics/overview')).status, 401);
  assert.equal((await apiRequest('/student/analytics/overview', { token: adminToken })).status, 403);

  // Student 1 sees their 3 applications (1 pending, 1 shortlisted, 1 selected) and eligible open jobs
  const s1Res = await apiRequest('/student/analytics/overview?limit=10', { token: student1Token });
  assert.equal(s1Res.status, 200);
  assert.equal(s1Res.data.summary.totalApplications, 3);
  assert.equal(s1Res.data.summary.pendingApplications, 1);
  assert.equal(s1Res.data.summary.shortlistedApplications, 1);
  assert.equal(s1Res.data.summary.selectedApplications, 1);
  assert.equal(s1Res.data.summary.rejectedApplications, 0);
  assert.equal(s1Res.data.recentlyAppliedJobs.length, 3);
  assert.equal(s1Res.data.recentlyUpdatedStatuses.length, 3);
  assert.ok(s1Res.data.eligibleOpenJobs.some((j) => j._id === jobIds.openFullTime));
  assert.ok(s1Res.data.eligibleOpenJobs.some((j) => j._id === jobIds.openIntern));
  assert.ok(!s1Res.data.eligibleOpenJobs.some((j) => j._id === jobIds.deletedJob));

  // Student 2 has 0 applications and cannot see Student 1's applications; only sees openIntern (all depts)
  const s2Res = await apiRequest('/student/analytics/overview?limit=10', { token: student2Token });
  assert.equal(s2Res.status, 200);
  assert.equal(s2Res.data.summary.totalApplications, 0);
  assert.equal(s2Res.data.summary.pendingApplications, 0);
  assert.equal(s2Res.data.recentlyAppliedJobs.length, 0);
  assert.equal(s2Res.data.recentlyUpdatedStatuses.length, 0);
  assert.ok(s2Res.data.eligibleOpenJobs.some((j) => j._id === jobIds.openIntern));
  assert.ok(!s2Res.data.eligibleOpenJobs.some((j) => j._id === jobIds.openFullTime));
});

