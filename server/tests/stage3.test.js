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

const student1Email = `s3.stu1.${runTag}@hiretrack.test`;
const student1Roll = `S3A_${runTag}`;
const student2Email = `s3.stu2.${runTag}@hiretrack.test`;
const student2Roll = `S3B_${runTag}`;
const student3Email = `s3.stu3.${runTag}@hiretrack.test`;
const student3Roll = `S3C_${runTag}`;

let adminToken = '';
let student1Token = '';
let student1Id = null;
let student2Token = '';
let student2Id = null;
let student3Token = '';
let student3Id = null;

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
  assert.equal(res.status, 201, `Failed creating job ${payload.title}: ${res.data.message}`);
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

  // Student 1: Eligible CSE 2026, CGPA 8.6, 0 backlogs
  const reg1 = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Stage 3 Student One',
      email: student1Email,
      password: sharedPass,
      rollNumber: student1Roll,
      department: 'CSE',
      graduationYear: 2026,
      CGPA: 8.6,
      backlogs: 0,
    },
  });
  assert.equal(reg1.status, 201);
  student1Token = reg1.data.token;
  student1Id = reg1.data.user.id;

  // Student 2: Ineligible MECH 2025, CGPA 6.2, 2 backlogs (used for isolation & ineligibility tests)
  const reg2 = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Stage 3 Student Two',
      email: student2Email,
      password: sharedPass,
      rollNumber: student2Roll,
      department: 'MECH',
      graduationYear: 2025,
      CGPA: 6.2,
      backlogs: 2,
    },
  });
  assert.equal(reg2.status, 201);
  student2Token = reg2.data.token;
  student2Id = reg2.data.user.id;

  // Student 3: CSE 2026 whose profile will be removed to test missing-profile handling
  const reg3 = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Stage 3 Student Three',
      email: student3Email,
      password: sharedPass,
      rollNumber: student3Roll,
      department: 'CSE',
      graduationYear: 2026,
      CGPA: 8.9,
      backlogs: 0,
    },
  });
  assert.equal(reg3.status, 201);
  student3Token = reg3.data.token;
  student3Id = reg3.data.user.id;
  await StudentProfile.deleteOne({ user: student3Id });

  const futureDate = getDateOffsetIso(14);
  const expiredDate = getDateOffsetIso(-3);

  const openCse = await createAdminJob({
    title: `SDE-1 Platform ${runTag}`,
    company: 'Razorpay',
    description: 'Build reliable distributed payment services and merchant APIs.',
    location: 'Bengaluru',
    jobType: 'full-time',
    workMode: 'hybrid',
    salary: '18.5 LPA',
    requiredSkills: ['Node.js', 'MongoDB'],
    minimumCGPA: 7.5,
    maximumBacklogs: 0,
    eligibleDepartments: ['CSE', 'IT'],
    graduationYear: 2026,
    openings: 4,
    applicationDeadline: futureDate,
    status: 'open',
  });
  jobIds.openCse = openCse._id;

  const openAllDept = await createAdminJob({
    title: `Frontend Intern ${runTag}`,
    company: 'Atlassian',
    description: 'Create accessible product components with React and Tailwind CSS.',
    location: 'Hyderabad',
    jobType: 'internship',
    workMode: 'remote',
    salary: '65,000 / month',
    requiredSkills: ['React.js'],
    minimumCGPA: 7.0,
    maximumBacklogs: 0,
    eligibleDepartments: [], // Open to all departments
    graduationYear: 2026,
    openings: 3,
    applicationDeadline: futureDate,
    status: 'open',
  });
  jobIds.openAllDept = openAllDept._id;

  const openConcurrent = await createAdminJob({
    title: `Backend Engineer ${runTag}`,
    company: 'Flipkart',
    description: 'Design resilient inventory and fulfillment microservices.',
    location: 'Bengaluru',
    jobType: 'full-time',
    workMode: 'on-site',
    salary: '21.0 LPA',
    requiredSkills: ['Java', 'SQL'],
    minimumCGPA: 8.0,
    maximumBacklogs: 0,
    eligibleDepartments: ['CSE'],
    graduationYear: 2026,
    openings: 2,
    applicationDeadline: futureDate,
    status: 'open',
  });
  jobIds.openConcurrent = openConcurrent._id;

  const closedJob = await createAdminJob({
    title: `Closed Role ${runTag}`,
    company: 'ClosedCorp',
    description: 'Closed role used to verify rejection of applications.',
    location: 'Pune',
    jobType: 'full-time',
    workMode: 'on-site',
    salary: '10 LPA',
    minimumCGPA: 6.0,
    maximumBacklogs: 2,
    eligibleDepartments: [],
    graduationYear: 2026,
    openings: 1,
    applicationDeadline: futureDate,
    status: 'closed',
  });
  jobIds.closed = closedJob._id;

  const draftJob = await createAdminJob({
    title: `Draft Role ${runTag}`,
    company: 'DraftCorp',
    description: 'Unpublished draft role used for student visibility tests.',
    location: 'Chennai',
    jobType: 'internship',
    workMode: 'remote',
    salary: '30,000 / month',
    minimumCGPA: 6.0,
    maximumBacklogs: 2,
    eligibleDepartments: [],
    graduationYear: 2026,
    openings: 1,
    applicationDeadline: futureDate,
    status: 'draft',
  });
  jobIds.draft = draftJob._id;

  const expiredJob = await createAdminJob({
    title: `Expired Role ${runTag}`,
    company: 'ExpiredCorp',
    description: 'Open role whose application deadline has already passed.',
    location: 'Delhi',
    jobType: 'full-time',
    workMode: 'hybrid',
    salary: '12 LPA',
    minimumCGPA: 6.0,
    maximumBacklogs: 2,
    eligibleDepartments: [],
    graduationYear: 2026,
    openings: 2,
    applicationDeadline: expiredDate,
    status: 'open',
  });
  jobIds.expired = expiredJob._id;

  const softDeletedJob = await createAdminJob({
    title: `Soft Deleted Role ${runTag}`,
    company: 'DeletedCorp',
    description: 'Role created then soft-deleted to verify student exclusion.',
    location: 'Mumbai',
    jobType: 'full-time',
    workMode: 'on-site',
    salary: '14 LPA',
    minimumCGPA: 6.0,
    maximumBacklogs: 0,
    eligibleDepartments: [],
    graduationYear: 2026,
    openings: 1,
    applicationDeadline: futureDate,
    status: 'open',
  });
  jobIds.softDeleted = softDeletedJob._id;
  await apiRequest(`/admin/jobs/${jobIds.softDeleted}`, {
    method: 'DELETE',
    token: adminToken,
  });
});

after(async () => {
  if (mongoose.connection.readyState === 1) {
    const userIds = [student1Id, student2Id, student3Id].filter(Boolean);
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

test('1-5. Student job listing, search, filters, pagination, and eligibility enrichment', async () => {
  const listRes = await apiRequest(`/student/jobs?search=${runTag}&limit=10`, {
    token: student1Token,
  });
  assert.equal(listRes.status, 200);
  const returnedIds = listRes.data.jobs.map((j) => j._id);
  // Closed, draft, and soft-deleted jobs must NOT appear
  assert.ok(returnedIds.includes(jobIds.openCse));
  assert.ok(returnedIds.includes(jobIds.openAllDept));
  assert.ok(!returnedIds.includes(jobIds.closed));
  assert.ok(!returnedIds.includes(jobIds.draft));
  assert.ok(!returnedIds.includes(jobIds.softDeleted));
  // No createdBy leaked
  assert.equal(listRes.data.jobs[0].createdBy, undefined);
  // Eligibility attached
  const cseJob = listRes.data.jobs.find((j) => j._id === jobIds.openCse);
  assert.equal(cseJob.eligibility.isEligible, true);

  // Search by company
  const byCompany = await apiRequest(`/student/jobs?search=Atlassian&limit=10`, {
    token: student1Token,
  });
  assert.equal(byCompany.status, 200);
  assert.ok(byCompany.data.jobs.some((j) => j._id === jobIds.openAllDept));

  // Filter by jobType, workMode, location, and department (including empty eligibleDepartments)
  const filtered = await apiRequest(
    `/student/jobs?search=${runTag}&jobType=internship&workMode=remote&location=Hyderabad&department=MECH`,
    { token: student1Token }
  );
  assert.equal(filtered.status, 200);
  assert.equal(filtered.data.jobs.length, 1);
  assert.equal(filtered.data.jobs[0]._id, jobIds.openAllDept);

  // Pagination
  const page1 = await apiRequest(`/student/jobs?search=${runTag}&page=1&limit=2`, {
    token: student1Token,
  });
  assert.equal(page1.status, 200);
  assert.equal(page1.data.currentPage, 1);
  assert.equal(page1.data.jobs.length, 2);
  assert.ok(page1.data.totalJobs >= 4);
  assert.ok(page1.data.totalPages >= 2);

  // Invalid query parameter validation
  const badPage = await apiRequest('/student/jobs?page=0', { token: student1Token });
  assert.equal(badPage.status, 400);
});

test('6 & 21. Student job details return eligibility reasons and handle invalid/hidden IDs', async () => {
  const detailStudent2 = await apiRequest(`/student/jobs/${jobIds.openCse}`, {
    token: student2Token,
  });
  assert.equal(detailStudent2.status, 200);
  assert.equal(detailStudent2.data.job.eligibility.isEligible, false);
  assert.equal(detailStudent2.data.job.eligibility.canApply, false);
  assert.ok(detailStudent2.data.job.eligibility.reasons.length >= 4);
  assert.equal(detailStudent2.data.job.hasApplied, false);

  // Closed, draft, and soft-deleted jobs return 404 on student detail endpoint
  assert.equal((await apiRequest(`/student/jobs/${jobIds.closed}`, { token: student1Token })).status, 404);
  assert.equal((await apiRequest(`/student/jobs/${jobIds.draft}`, { token: student1Token })).status, 404);
  assert.equal((await apiRequest(`/student/jobs/${jobIds.softDeleted}`, { token: student1Token })).status, 404);

  // Invalid ObjectIds return 400
  assert.equal((await apiRequest('/student/jobs/invalid-id', { token: student1Token })).status, 400);
  assert.equal(
    (await apiRequest('/student/jobs/invalid-id/apply', { method: 'POST', token: student1Token })).status,
    400
  );
});

test('7, 8, 9, 10, 11. Apply validation, duplicate/concurrent rejection, ineligible & missing profile', async () => {
  // 8. Ineligible student rejected with clear reasons
  const ineligibleApply = await apiRequest(`/student/jobs/${jobIds.openCse}/apply`, {
    method: 'POST',
    token: student2Token,
  });
  assert.equal(ineligibleApply.status, 400);
  assert.ok(Array.isArray(ineligibleApply.data.details));
  assert.ok(ineligibleApply.data.details.length >= 4);

  // 9. Missing academic profile rejected cleanly
  const missingProfileApply = await apiRequest(`/student/jobs/${jobIds.openCse}/apply`, {
    method: 'POST',
    token: student3Token,
  });
  assert.equal(missingProfileApply.status, 400);
  assert.match(missingProfileApply.data.message, /academic profile/i);

  // 7. Eligible student applies successfully (tampered student/status in body must be ignored)
  const applyRes = await apiRequest(`/student/jobs/${jobIds.openCse}/apply`, {
    method: 'POST',
    token: student1Token,
    body: { status: 'selected', student: student2Id, notes: 'Excited to apply' },
  });
  assert.equal(applyRes.status, 201);
  assert.equal(applyRes.data.application.status, 'applied');
  assert.equal(applyRes.data.application.student, student1Id);

  // Detail endpoint now reflects hasApplied: true
  const detailAfterApply = await apiRequest(`/student/jobs/${jobIds.openCse}`, {
    token: student1Token,
  });
  assert.equal(detailAfterApply.status, 200);
  assert.equal(detailAfterApply.data.job.hasApplied, true);
  assert.equal(detailAfterApply.data.job.applicationStatus, 'applied');

  // 10. Sequential duplicate application rejected with 409
  const dupApply = await apiRequest(`/student/jobs/${jobIds.openCse}/apply`, {
    method: 'POST',
    token: student1Token,
  });
  assert.equal(dupApply.status, 409);

  // 11. Simultaneous duplicate application requests -> 1 succeeds (201), 1 rejected (409)
  const [r1, r2] = await Promise.all([
    apiRequest(`/student/jobs/${jobIds.openConcurrent}/apply`, {
      method: 'POST',
      token: student1Token,
    }),
    apiRequest(`/student/jobs/${jobIds.openConcurrent}/apply`, {
      method: 'POST',
      token: student1Token,
    }),
  ]);
  const statuses = [r1.status, r2.status].sort((a, b) => a - b);
  assert.deepEqual(statuses, [201, 409]);
});

test('12, 13, 14, 15. Closed, draft, soft-deleted, and expired-deadline job applications are rejected', async () => {
  const closedRes = await apiRequest(`/student/jobs/${jobIds.closed}/apply`, {
    method: 'POST',
    token: student1Token,
  });
  assert.equal(closedRes.status, 400);

  const draftRes = await apiRequest(`/student/jobs/${jobIds.draft}/apply`, {
    method: 'POST',
    token: student1Token,
  });
  assert.equal(draftRes.status, 400);

  const deletedRes = await apiRequest(`/student/jobs/${jobIds.softDeleted}/apply`, {
    method: 'POST',
    token: student1Token,
  });
  assert.equal(deletedRes.status, 404);

  const expiredRes = await apiRequest(`/student/jobs/${jobIds.expired}/apply`, {
    method: 'POST',
    token: student1Token,
  });
  assert.equal(expiredRes.status, 400);
  assert.match(expiredRes.data.message, /deadline/i);
});

test('16, 17, 18, 22. Application history, status filter, student isolation, and soft-delete preservation', async () => {
  // Student 1 also applies to openAllDept, and mark one application shortlisted directly in DB to test filter
  const applyAllDept = await apiRequest(`/student/jobs/${jobIds.openAllDept}/apply`, {
    method: 'POST',
    token: student1Token,
  });
  assert.equal(applyAllDept.status, 201);
  await Application.findByIdAndUpdate(applyAllDept.data.application.id, { status: 'shortlisted' });

  // Soft-delete openCse AFTER Student 1 applied
  const softDelRes = await apiRequest(`/admin/jobs/${jobIds.openCse}`, {
    method: 'DELETE',
    token: adminToken,
  });
  assert.equal(softDelRes.status, 200);
  assert.equal(softDelRes.data.preservedApplicationsCount, 1);

  // 16 & 22. Student 1 sees all 3 applications, including soft-deleted openCse with populated job details
  const historyRes = await apiRequest('/student/applications?page=1&limit=10', {
    token: student1Token,
  });
  assert.equal(historyRes.status, 200);
  assert.equal(historyRes.data.totalApplications, 3);
  const softDeletedApp = historyRes.data.applications.find((a) => a.job._id === jobIds.openCse);
  assert.ok(softDeletedApp, 'Application for soft-deleted job must remain in history');
  assert.equal(softDeletedApp.job.company, 'Razorpay');
  assert.equal(softDeletedApp.job.salary, '18.5 LPA');

  // 17. Filter by status
  const shortlistedOnly = await apiRequest('/student/applications?status=shortlisted', {
    token: student1Token,
  });
  assert.equal(shortlistedOnly.status, 200);
  assert.equal(shortlistedOnly.data.totalApplications, 1);
  assert.equal(shortlistedOnly.data.applications[0].status, 'shortlisted');

  const invalidStatus = await apiRequest('/student/applications?status=invalid', {
    token: student1Token,
  });
  assert.equal(invalidStatus.status, 400);

  // 18. Student 2 cannot see Student 1's applications
  const student2History = await apiRequest('/student/applications', { token: student2Token });
  assert.equal(student2History.status, 200);
  assert.equal(student2History.data.totalApplications, 0);
  assert.equal(student2History.data.applications.length, 0);
});

test('19 & 20. Strict RBAC separation between Admin and Student endpoints', async () => {
  assert.equal((await apiRequest('/student/jobs', { token: adminToken })).status, 403);
  assert.equal((await apiRequest(`/student/jobs/${jobIds.openAllDept}`, { token: adminToken })).status, 403);
  assert.equal(
    (await apiRequest(`/student/jobs/${jobIds.openAllDept}/apply`, { method: 'POST', token: adminToken })).status,
    403
  );
  assert.equal((await apiRequest('/student/applications', { token: adminToken })).status, 403);

  assert.equal((await apiRequest('/admin/jobs', { token: student1Token })).status, 403);
});

