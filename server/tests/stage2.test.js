import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import env from '../config/env.js';
import { configureSrvDnsFallback } from '../config/db.js';
import { Application, Job, StudentProfile, User } from '../models/index.js';

const BASE_URL = `http://127.0.0.1:${env.port}/api`;
const runTag = Date.now();
const testStudentEmail = `stage2.student.${runTag}@hiretrack.test`;
const testStudentRoll = `S2_${runTag}`;
const testStudentPass = crypto.randomBytes(12).toString('hex');

let adminToken = '';
let studentToken = '';
let studentUserId = null;
const createdJobIds = [];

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

before(async () => {
  configureSrvDnsFallback(env.mongoUri);
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 5000 });

  // Login using the seeded admin account from server/.env
  const adminLogin = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: env.adminEmail, password: env.adminPassword },
  });
  assert.equal(adminLogin.status, 200, 'Seeded admin must be able to login');
  adminToken = adminLogin.data.token;

  // Register a temporary student to verify RBAC & application preservation
  const studentReg = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Stage 2 Test Student',
      email: testStudentEmail,
      password: testStudentPass,
      rollNumber: testStudentRoll,
      department: 'CSE',
      graduationYear: 2026,
      CGPA: 8.5,
      backlogs: 0,
    },
  });
  assert.equal(studentReg.status, 201, 'Test student registration must succeed');
  studentToken = studentReg.data.token;
  studentUserId = studentReg.data.user.id;
});

after(async () => {
  if (mongoose.connection.readyState === 1) {
    if (createdJobIds.length > 0) {
      await Application.deleteMany({ job: { $in: createdJobIds } });
      await Job.deleteMany({ _id: { $in: createdJobIds } });
    }
    if (studentUserId) {
      await StudentProfile.deleteMany({ user: studentUserId });
      await User.deleteOne({ _id: studentUserId });
    }
    await mongoose.disconnect();
  }
});

test('Admin job routes enforce authentication (401) and admin role (403)', async () => {
  const unauthRes = await apiRequest('/admin/jobs');
  assert.equal(unauthRes.status, 401);

  const studentListRes = await apiRequest('/admin/jobs', { token: studentToken });
  assert.equal(studentListRes.status, 403);

  const studentCreateRes = await apiRequest('/admin/jobs', {
    method: 'POST',
    token: studentToken,
    body: { title: 'Blocked Job' },
  });
  assert.equal(studentCreateRes.status, 403);
});

test('Admin can create jobs and invalid job payloads return 400', async () => {
  const invalidRes = await apiRequest('/admin/jobs', {
    method: 'POST',
    token: adminToken,
    body: {
      title: 'A',
      company: 'TestCo',
      description: 'Short',
      location: 'Bengaluru',
      jobType: 'full-time',
      workMode: 'hybrid',
      salary: '10 LPA',
      minimumCGPA: 12,
      graduationYear: 2026,
      openings: 0,
      applicationDeadline: '2026-02-30',
    },
  });
  assert.equal(invalidRes.status, 400);

  const createOpen = await apiRequest('/admin/jobs', {
    method: 'POST',
    token: adminToken,
    body: {
      title: `C++ Systems Engineer ${runTag}`,
      company: 'Razorpay',
      description: 'Build high-throughput core payment processing infrastructure.',
      location: 'Bengaluru',
      jobType: 'full-time',
      workMode: 'hybrid',
      salary: '18.5 LPA',
      requiredSkills: ['C++', 'Linux', 'c++'],
      minimumCGPA: 7.5,
      maximumBacklogs: 0,
      eligibleDepartments: ['cse', 'it'],
      graduationYear: 2026,
      openings: 4,
      applicationDeadline: '2026-12-20',
      status: 'open',
      isDeleted: true, // Must be ignored
    },
  });
  assert.equal(createOpen.status, 201);
  assert.equal(createOpen.data.job.status, 'open');
  assert.equal(createOpen.data.job.isDeleted, false);
  assert.equal(createOpen.data.job.applicantsCount, 0);
  assert.equal(createOpen.data.job.applicationDeadline, '2026-12-20T18:29:59.999Z');
  assert.deepEqual(createOpen.data.job.eligibleDepartments, ['CSE', 'IT']);
  assert.deepEqual(createOpen.data.job.requiredSkills, ['C++', 'Linux']);
  createdJobIds.push(createOpen.data.job._id);

  const createDraft = await apiRequest('/admin/jobs', {
    method: 'POST',
    token: adminToken,
    body: {
      title: `Frontend Intern ${runTag}`,
      company: 'Atlassian',
      description: 'Work with product design systems and React UI architecture.',
      location: 'Remote',
      jobType: 'internship',
      workMode: 'remote',
      salary: '60,000 / month',
      requiredSkills: ['React.js', 'Tailwind CSS'],
      minimumCGPA: 8.0,
      maximumBacklogs: 0,
      eligibleDepartments: [],
      graduationYear: 2026,
      openings: 2,
      applicationDeadline: '2026-12-25',
      status: 'draft',
    },
  });
  assert.equal(createDraft.status, 201);
  assert.equal(createDraft.data.job.status, 'draft');
  createdJobIds.push(createDraft.data.job._id);
});

test('Admin can list, search (including regex chars), filter, and inspect jobs by ID', async () => {
  const searchRes = await apiRequest(
    `/admin/jobs?search=${encodeURIComponent(`C++ Systems Engineer ${runTag}`)}`,
    { token: adminToken }
  );
  assert.equal(searchRes.status, 200);
  assert.equal(searchRes.data.jobs.length, 1);
  assert.equal(searchRes.data.jobs[0].company, 'Razorpay');

  const filterRes = await apiRequest(
    '/admin/jobs?status=draft&jobType=internship&workMode=remote',
    { token: adminToken }
  );
  assert.equal(filterRes.status, 200);
  assert.ok(filterRes.data.jobs.some((j) => j._id === createdJobIds[1]));

  const badFilterRes = await apiRequest('/admin/jobs?status=active', { token: adminToken });
  assert.equal(badFilterRes.status, 400);

  const badIdRes = await apiRequest('/admin/jobs/not-an-object-id', { token: adminToken });
  assert.equal(badIdRes.status, 400);

  const missingIdRes = await apiRequest(`/admin/jobs/${new mongoose.Types.ObjectId()}`, {
    token: adminToken,
  });
  assert.equal(missingIdRes.status, 404);

  const detailRes = await apiRequest(`/admin/jobs/${createdJobIds[0]}`, { token: adminToken });
  assert.equal(detailRes.status, 200);
  assert.equal(detailRes.data.job._id, createdJobIds[0]);
});

test('Admin can update job details and transition statuses while preserving deadlines', async () => {
  const updateRes = await apiRequest(`/admin/jobs/${createdJobIds[0]}`, {
    method: 'PUT',
    token: adminToken,
    body: {
      salary: '20.0 LPA',
      openings: 6,
      applicationDeadline: '2026-12-20T18:29:59.999Z',
    },
  });
  assert.equal(updateRes.status, 200);
  assert.equal(updateRes.data.job.salary, '20.0 LPA');
  assert.equal(updateRes.data.job.openings, 6);
  assert.equal(updateRes.data.job.applicationDeadline, '2026-12-20T18:29:59.999Z');

  const badStatusRes = await apiRequest(`/admin/jobs/${createdJobIds[0]}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'active' },
  });
  assert.equal(badStatusRes.status, 400);

  const closeRes = await apiRequest(`/admin/jobs/${createdJobIds[0]}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'closed' },
  });
  assert.equal(closeRes.status, 200);
  assert.equal(closeRes.data.job.status, 'closed');

  const reopenRes = await apiRequest(`/admin/jobs/${createdJobIds[0]}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'open' },
  });
  assert.equal(reopenRes.status, 200);
  assert.equal(reopenRes.data.job.status, 'open');
});

test('Admin soft-delete excludes job from listings while preserving linked Application history', async () => {
  const jobId = createdJobIds[0];

  // Create a linked Application record to verify history preservation and applicant counts
  const appDoc = await Application.create({
    student: studentUserId,
    job: jobId,
    status: 'applied',
  });

  const beforeDeleteDetail = await apiRequest(`/admin/jobs/${jobId}`, { token: adminToken });
  assert.equal(beforeDeleteDetail.status, 200);
  assert.equal(beforeDeleteDetail.data.job.applicantsCount, 1);

  const deleteRes = await apiRequest(`/admin/jobs/${jobId}`, {
    method: 'DELETE',
    token: adminToken,
  });
  assert.equal(deleteRes.status, 200);
  assert.equal(deleteRes.data.preservedApplicationsCount, 1);

  // Soft-deleted job excluded from admin list and detail endpoints
  const afterList = await apiRequest(
    `/admin/jobs?search=${encodeURIComponent(`C++ Systems Engineer ${runTag}`)}`,
    { token: adminToken }
  );
  assert.equal(afterList.status, 200);
  assert.equal(afterList.data.jobs.length, 0);

  const afterDetail = await apiRequest(`/admin/jobs/${jobId}`, { token: adminToken });
  assert.equal(afterDetail.status, 404);

  const secondDelete = await apiRequest(`/admin/jobs/${jobId}`, {
    method: 'DELETE',
    token: adminToken,
  });
  assert.equal(secondDelete.status, 404);

  // Verify historical Application record is still intact and can still populate job info
  const preservedApp = await Application.findById(appDoc._id).populate('job', 'title company isDeleted');
  assert.ok(preservedApp, 'Application record must not be deleted when job is soft-deleted');
  assert.equal(preservedApp.job.company, 'Razorpay');
  assert.equal(preservedApp.job.isDeleted, true);
});

