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

const student1Email = `p4s1.stu1.${runTag}@hiretrack.test`;
const student1Roll = `P4A_${runTag}`;
const student2Email = `p4s1.stu2.${runTag}@hiretrack.test`;
const student2Roll = `P4B_${runTag}`;

let adminToken = '';
let adminId = null;
let student1Token = '';
let student1Id = null;
let student2Token = '';
let student2Id = null;

const createdJobIds = [];
const jobIds = {};
const appIds = {};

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

function getFutureDateIso(daysAhead = 15) {
  const d = new Date(Date.now() + daysAhead * 86_400_000);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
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
  adminId = adminLogin.data.user.id;

  const reg1 = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: `Aarav Test ${runTag}`,
      email: student1Email,
      password: sharedPass,
      rollNumber: student1Roll,
      department: 'CSE',
      graduationYear: 2026,
      CGPA: 8.9,
      backlogs: 0,
    },
  });
  assert.equal(reg1.status, 201);
  student1Token = reg1.data.token;
  student1Id = reg1.data.user.id;

  const reg2 = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: `Diya Test ${runTag}`,
      email: student2Email,
      password: sharedPass,
      rollNumber: student2Roll,
      department: 'IT',
      graduationYear: 2026,
      CGPA: 8.5,
      backlogs: 0,
    },
  });
  assert.equal(reg2.status, 201);
  student2Token = reg2.data.token;
  student2Id = reg2.data.user.id;

  const deadline = getFutureDateIso(15);

  const job1Res = await apiRequest('/admin/jobs', {
    method: 'POST',
    token: adminToken,
    body: {
      title: `Cloud Engineer ${runTag}`,
      company: 'Razorpay',
      description: 'Build cloud-native payment infrastructure and APIs.',
      location: 'Bengaluru',
      jobType: 'full-time',
      workMode: 'hybrid',
      salary: '19 LPA',
      minimumCGPA: 7.5,
      maximumBacklogs: 0,
      eligibleDepartments: ['CSE', 'IT'],
      graduationYear: 2026,
      openings: 3,
      applicationDeadline: deadline,
      status: 'open',
    },
  });
  assert.equal(job1Res.status, 201);
  jobIds.cloud = job1Res.data.job._id;
  createdJobIds.push(jobIds.cloud);

  const job2Res = await apiRequest('/admin/jobs', {
    method: 'POST',
    token: adminToken,
    body: {
      title: `Product Intern ${runTag}`,
      company: 'Atlassian',
      description: 'Collaborate on frontend product workflows in React.',
      location: 'Remote',
      jobType: 'internship',
      workMode: 'remote',
      salary: '65,000 / month',
      minimumCGPA: 7.0,
      maximumBacklogs: 0,
      eligibleDepartments: [],
      graduationYear: 2026,
      openings: 2,
      applicationDeadline: deadline,
      status: 'open',
    },
  });
  assert.equal(job2Res.status, 201);
  jobIds.intern = job2Res.data.job._id;
  createdJobIds.push(jobIds.intern);

  // Student 1 applies to both jobs; Student 2 applies to cloud job
  const a1 = await apiRequest(`/student/jobs/${jobIds.cloud}/apply`, {
    method: 'POST',
    token: student1Token,
    body: { notes: 'Cloud experience with AWS & Node.js' },
  });
  const a2 = await apiRequest(`/student/jobs/${jobIds.intern}/apply`, {
    method: 'POST',
    token: student1Token,
  });
  const a3 = await apiRequest(`/student/jobs/${jobIds.cloud}/apply`, {
    method: 'POST',
    token: student2Token,
  });
  assert.equal(a1.status, 201);
  assert.equal(a2.status, 201);
  assert.equal(a3.status, 201);

  appIds.s1Cloud = a1.data.application.id;
  appIds.s1Intern = a2.data.application.id;
  appIds.s2Cloud = a3.data.application.id;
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

test('Admin application routes enforce authentication (401) and admin RBAC (403)', async () => {
  assert.equal((await apiRequest('/admin/applications')).status, 401);
  assert.equal((await apiRequest('/admin/applications', { token: student1Token })).status, 403);
  assert.equal(
    (await apiRequest(`/admin/applications/${appIds.s1Cloud}`, { token: student1Token })).status,
    403
  );
  assert.equal(
    (
      await apiRequest(`/admin/applications/${appIds.s1Cloud}/status`, {
        method: 'PATCH',
        token: student1Token,
        body: { status: 'shortlisted' },
      })
    ).status,
    403
  );
});

test('Admin can list, paginate, sort, search (name/email/roll/job), and filter applications', async () => {
  // Search by student name
  const byName = await apiRequest(
    `/admin/applications?search=${encodeURIComponent(`Aarav Test ${runTag}`)}`,
    { token: adminToken }
  );
  assert.equal(byName.status, 200);
  assert.equal(byName.data.totalApplications, 2);
  assert.equal(byName.data.applications[0].student.password, undefined);
  assert.equal(byName.data.applications[0].studentProfile.rollNumber, student1Roll);

  // Search by student email
  const byEmail = await apiRequest(
    `/admin/applications?search=${encodeURIComponent(student2Email)}`,
    { token: adminToken }
  );
  assert.equal(byEmail.status, 200);
  assert.equal(byEmail.data.totalApplications, 1);
  assert.equal(byEmail.data.applications[0]._id, appIds.s2Cloud);

  // Search by roll number
  const byRoll = await apiRequest(`/admin/applications?search=${encodeURIComponent(student1Roll)}`, {
    token: adminToken,
  });
  assert.equal(byRoll.status, 200);
  assert.equal(byRoll.data.totalApplications, 2);

  // Search by job title + filter by jobId
  const byJob = await apiRequest(
    `/admin/applications?jobId=${jobIds.intern}&search=${encodeURIComponent(`Product Intern ${runTag}`)}`,
    { token: adminToken }
  );
  assert.equal(byJob.status, 200);
  assert.equal(byJob.data.totalApplications, 1);
  assert.equal(byJob.data.applications[0]._id, appIds.s1Intern);

  // Pagination & sort
  const page1 = await apiRequest(`/admin/applications?jobId=${jobIds.cloud}&page=1&limit=1&sort=oldest`, {
    token: adminToken,
  });
  assert.equal(page1.status, 200);
  assert.equal(page1.data.totalApplications, 2);
  assert.equal(page1.data.totalPages, 2);
  assert.equal(page1.data.applications.length, 1);
  assert.equal(page1.data.applications[0]._id, appIds.s1Cloud);

  // Invalid query parameters rejected
  assert.equal((await apiRequest('/admin/applications?status=invalid', { token: adminToken })).status, 400);
  assert.equal((await apiRequest('/admin/applications?jobId=bad-id', { token: adminToken })).status, 400);
  assert.equal((await apiRequest('/admin/applications?sort=random', { token: adminToken })).status, 400);
});

test('Admin application detail view populates student, StudentProfile, Job, and handles invalid/missing IDs', async () => {
  assert.equal((await apiRequest('/admin/applications/not-an-id', { token: adminToken })).status, 400);
  assert.equal(
    (await apiRequest(`/admin/applications/${new mongoose.Types.ObjectId()}`, { token: adminToken }))
      .status,
    404
  );

  const detailRes = await apiRequest(`/admin/applications/${appIds.s1Cloud}`, { token: adminToken });
  assert.equal(detailRes.status, 200);
  assert.equal(detailRes.data.application.student.email, student1Email);
  assert.equal(detailRes.data.application.student.password, undefined);
  assert.equal(detailRes.data.application.studentProfile.rollNumber, student1Roll);
  assert.equal(detailRes.data.application.job.company, 'Razorpay');
  assert.equal(detailRes.data.application.notes, 'Cloud experience with AWS & Node.js');
});

test('Admin can update application status with history audit trail and rejects invalid transitions', async () => {
  // Invalid status & unchanged status rejected
  const invalidStatus = await apiRequest(`/admin/applications/${appIds.s1Cloud}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'hired' },
  });
  assert.equal(invalidStatus.status, 400);

  const unchangedStatus = await apiRequest(`/admin/applications/${appIds.s1Cloud}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'applied' },
  });
  assert.equal(unchangedStatus.status, 400);

  // Transition 1: applied -> shortlisted (tampered student/job in body must be ignored)
  const step1 = await apiRequest(`/admin/applications/${appIds.s1Cloud}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: {
      status: 'shortlisted',
      note: 'Cleared coding round',
      student: student2Id,
      job: jobIds.intern,
    },
  });
  assert.equal(step1.status, 200);
  assert.equal(step1.data.application.status, 'shortlisted');
  assert.equal(step1.data.application.student._id, student1Id);
  assert.equal(step1.data.application.job._id, jobIds.cloud);
  assert.equal(step1.data.application.statusHistory.length, 1);
  assert.equal(step1.data.application.statusHistory[0].previousStatus, 'applied');
  assert.equal(step1.data.application.statusHistory[0].newStatus, 'shortlisted');
  assert.equal(step1.data.application.statusHistory[0].changedBy._id, adminId);
  assert.equal(step1.data.application.statusHistory[0].note, 'Cleared coding round');

  // Transition 2: shortlisted -> selected
  const step2 = await apiRequest(`/admin/applications/${appIds.s1Cloud}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'selected', note: 'Final offer approved' },
  });
  assert.equal(step2.status, 200);
  assert.equal(step2.data.application.status, 'selected');
  assert.equal(step2.data.application.statusHistory.length, 2);
  assert.equal(step2.data.application.statusHistory[1].previousStatus, 'shortlisted');
  assert.equal(step2.data.application.statusHistory[1].newStatus, 'selected');

  // Backward compatibility: legacy doc with undefined statusHistory works cleanly
  await Application.collection.updateOne(
    { _id: new mongoose.Types.ObjectId(appIds.s1Intern) },
    { $unset: { statusHistory: '' } }
  );
  const legacyTransition = await apiRequest(`/admin/applications/${appIds.s1Intern}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'rejected' },
  });
  assert.equal(legacyTransition.status, 200);
  assert.equal(legacyTransition.data.application.statusHistory.length, 1);
  assert.equal(legacyTransition.data.application.statusHistory[0].previousStatus, 'applied');
  assert.equal(legacyTransition.data.application.statusHistory[0].newStatus, 'rejected');

  // Filter admin list by updated status
  const selectedFilter = await apiRequest(
    `/admin/applications?jobId=${jobIds.cloud}&status=selected`,
    { token: adminToken }
  );
  assert.equal(selectedFilter.status, 200);
  assert.equal(selectedFilter.data.totalApplications, 1);
  assert.equal(selectedFilter.data.applications[0]._id, appIds.s1Cloud);
});

test('Updated statuses appear on Student pages without exposing admin statusHistory or other students', async () => {
  // Student 1 My Applications shows updated statuses and omits statusHistory
  const s1Apps = await apiRequest('/student/applications', { token: student1Token });
  assert.equal(s1Apps.status, 200);
  assert.equal(s1Apps.data.totalApplications, 2);
  const cloudApp = s1Apps.data.applications.find((a) => a._id === appIds.s1Cloud);
  assert.equal(cloudApp.status, 'selected');
  assert.equal(cloudApp.statusHistory, undefined, 'Admin statusHistory must not be exposed to students');

  // Student 1 Overview reflects selected & rejected counts without exposing statusHistory
  const s1Overview = await apiRequest('/student/analytics/overview', { token: student1Token });
  assert.equal(s1Overview.status, 200);
  assert.equal(s1Overview.data.summary.selectedApplications, 1);
  assert.equal(s1Overview.data.summary.rejectedApplications, 1);
  assert.equal(s1Overview.data.recentlyUpdatedStatuses[0].statusHistory, undefined);

  // Student 2 cannot see Student 1's applications
  const s2Apps = await apiRequest('/student/applications', { token: student2Token });
  assert.equal(s2Apps.status, 200);
  assert.equal(s2Apps.data.totalApplications, 1);
  assert.equal(s2Apps.data.applications[0]._id, appIds.s2Cloud);
  assert.equal(s2Apps.data.applications[0].status, 'applied');
});

