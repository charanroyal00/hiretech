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

const stu1Email = `p4s2.stu1.${runTag}@hiretrack.test`;
const stu1Roll = `P42A_${runTag}`;
const stu2Email = `p4s2.stu2.${runTag}@hiretrack.test`;
const stu2Roll = `P42B_${runTag}`;
const stuNoProfEmail = `p4s2.noprof.${runTag}@hiretrack.test`;

let adminToken = '';
let adminId = null;
let stu1Token = '';
let stu1Id = null;
let stu2Token = '';
let stu2Id = null;
let stuNoProfId = null;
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

function getFutureDateIso(daysAhead = 14) {
  const d = new Date(Date.now() + daysAhead * 86_400_000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
    d.getUTCDate()
  ).padStart(2, '0')}`;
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

  // Student 1: CSE 2026, CGPA 9.1
  const reg1 = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: `Zara Alpha ${runTag}`,
      email: stu1Email,
      password: sharedPass,
      rollNumber: stu1Roll,
      department: 'CSE',
      graduationYear: 2026,
      CGPA: 9.1,
      backlogs: 0,
      skills: ['React.js', 'Node.js'],
    },
  });
  assert.equal(reg1.status, 201);
  stu1Token = reg1.data.token;
  stu1Id = reg1.data.user.id;

  // Student 2: IT 2027, CGPA 7.4
  const reg2 = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: `Aarav Beta ${runTag}`,
      email: stu2Email,
      password: sharedPass,
      rollNumber: stu2Roll,
      department: 'IT',
      graduationYear: 2027,
      CGPA: 7.4,
      backlogs: 1,
    },
  });
  assert.equal(reg2.status, 201);
  stu2Token = reg2.data.token;
  stu2Id = reg2.data.user.id;

  // Student 3: Registered user WITHOUT a StudentProfile
  const noProfUser = await User.create({
    name: `NoProfile Gamma ${runTag}`,
    email: stuNoProfEmail,
    password: sharedPass,
    role: 'student',
  });
  stuNoProfId = noProfUser._id.toString();

  // Create 2 open jobs and submit applications for Student 1
  const deadline = getFutureDateIso(14);
  const j1 = await apiRequest('/admin/jobs', {
    method: 'POST',
    token: adminToken,
    body: {
      title: `Backend Role ${runTag}`,
      company: 'Razorpay',
      description: 'Core payment APIs engineering role.',
      location: 'Bengaluru',
      jobType: 'full-time',
      workMode: 'hybrid',
      salary: '19 LPA',
      minimumCGPA: 7.0,
      maximumBacklogs: 0,
      eligibleDepartments: ['CSE'],
      graduationYear: 2026,
      openings: 3,
      applicationDeadline: deadline,
      status: 'open',
    },
  });
  const j2 = await apiRequest('/admin/jobs', {
    method: 'POST',
    token: adminToken,
    body: {
      title: `Frontend Intern ${runTag}`,
      company: 'Atlassian',
      description: 'Design systems UI engineering internship.',
      location: 'Remote',
      jobType: 'internship',
      workMode: 'remote',
      salary: '60,000 / month',
      minimumCGPA: 7.0,
      maximumBacklogs: 0,
      eligibleDepartments: [],
      graduationYear: 2026,
      openings: 2,
      applicationDeadline: deadline,
      status: 'open',
    },
  });
  assert.equal(j1.status, 201);
  assert.equal(j2.status, 201);
  createdJobIds.push(j1.data.job._id, j2.data.job._id);

  const app1 = await apiRequest(`/student/jobs/${j1.data.job._id}/apply`, {
    method: 'POST',
    token: stu1Token,
  });
  const app2 = await apiRequest(`/student/jobs/${j2.data.job._id}/apply`, {
    method: 'POST',
    token: stu1Token,
  });
  assert.equal(app1.status, 201);
  assert.equal(app2.status, 201);

  await apiRequest(`/admin/applications/${app1.data.application.id}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'shortlisted' },
  });
  await apiRequest(`/admin/applications/${app2.data.application.id}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'selected' },
  });
});

after(async () => {
  if (mongoose.connection.readyState === 1) {
    const userIds = [stu1Id, stu2Id, stuNoProfId].filter(Boolean);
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

test('Student directory routes enforce 401 unauthenticated and 403 for students', async () => {
  assert.equal((await apiRequest('/admin/students')).status, 401);
  assert.equal((await apiRequest(`/admin/students/${stu1Id}`)).status, 401);

  assert.equal((await apiRequest('/admin/students', { token: stu1Token })).status, 403);
  assert.equal((await apiRequest(`/admin/students/${stu1Id}`, { token: stu2Token })).status, 403);
});

test('Admin can list, paginate, sort, and safely include students without profiles (no password leaked)', async () => {
  const listRes = await apiRequest(`/admin/students?search=${runTag}&limit=2&page=1&sort=name_asc`, {
    token: adminToken,
  });
  assert.equal(listRes.status, 200);
  assert.equal(listRes.data.totalStudents, 3);
  assert.equal(listRes.data.totalPages, 2);
  assert.equal(listRes.data.students.length, 2);

  // Page 2 contains the remaining student
  const page2 = await apiRequest(`/admin/students?search=${runTag}&limit=2&page=2&sort=name_asc`, {
    token: adminToken,
  });
  assert.equal(page2.status, 200);
  assert.equal(page2.data.students.length, 1);

  const allThree = [...listRes.data.students, ...page2.data.students];
  for (const s of allThree) {
    assert.equal(s.password, undefined, 'Password must never be exposed');
  }

  // Student without profile handled safely
  const noProf = allThree.find((s) => s._id === stuNoProfId);
  assert.ok(noProf);
  assert.equal(noProf.studentProfile, null);
  assert.equal(noProf.applicationSummary.totalApplications, 0);

  // Student 1 application counts & status summary accurate
  const stu1 = allThree.find((s) => s._id === stu1Id);
  assert.equal(stu1.applicationSummary.totalApplications, 2);
  assert.equal(stu1.applicationSummary.shortlisted, 1);
  assert.equal(stu1.applicationSummary.selected, 1);
  assert.equal(stu1.applicationSummary.applied, 0);
});

test('Admin directory supports search (name, email, rollNumber) and department, graduationYear, CGPA filters', async () => {
  // Search by email
  const byEmail = await apiRequest(`/admin/students?search=${encodeURIComponent(stu2Email)}`, {
    token: adminToken,
  });
  assert.equal(byEmail.status, 200);
  assert.equal(byEmail.data.totalStudents, 1);
  assert.equal(byEmail.data.students[0]._id, stu2Id);

  // Search by rollNumber
  const byRoll = await apiRequest(`/admin/students?search=${encodeURIComponent(stu1Roll)}`, {
    token: adminToken,
  });
  assert.equal(byRoll.status, 200);
  assert.equal(byRoll.data.totalStudents, 1);
  assert.equal(byRoll.data.students[0]._id, stu1Id);

  // Department + graduationYear + CGPA range filters
  const filtered = await apiRequest(
    `/admin/students?search=${runTag}&department=cse&graduationYear=2026&minCgpa=8.5&maxCgpa=9.5`,
    { token: adminToken }
  );
  assert.equal(filtered.status, 200);
  assert.equal(filtered.data.totalStudents, 1);
  assert.equal(filtered.data.students[0]._id, stu1Id);

  // Invalid query parameters rejected with 400
  assert.equal((await apiRequest('/admin/students?minCgpa=12', { token: adminToken })).status, 400);
  assert.equal(
    (await apiRequest('/admin/students?minCgpa=9&maxCgpa=7', { token: adminToken })).status,
    400
  );
  assert.equal(
    (await apiRequest('/admin/students?graduationYear=1990', { token: adminToken })).status,
    400
  );
  assert.equal((await apiRequest('/admin/students?sort=invalid', { token: adminToken })).status, 400);
});

test('Admin student detail returns full profile, application history, and handles 400 / 404 safely', async () => {
  assert.equal((await apiRequest('/admin/students/invalid-id', { token: adminToken })).status, 400);
  assert.equal(
    (await apiRequest(`/admin/students/${new mongoose.Types.ObjectId()}`, { token: adminToken }))
      .status,
    404
  );
  // Requesting an admin user's ID on /admin/students/:id must return 404
  assert.equal((await apiRequest(`/admin/students/${adminId}`, { token: adminToken })).status, 404);

  const detail1 = await apiRequest(`/admin/students/${stu1Id}`, { token: adminToken });
  assert.equal(detail1.status, 200);
  assert.equal(detail1.data.student.password, undefined);
  assert.equal(detail1.data.student.studentProfile.rollNumber, stu1Roll);
  assert.equal(detail1.data.student.applicationSummary.totalApplications, 2);
  assert.equal(detail1.data.student.applicationSummary.shortlisted, 1);
  assert.equal(detail1.data.student.applicationSummary.selected, 1);
  assert.equal(detail1.data.student.applications.length, 2);
  assert.ok(detail1.data.student.applications[0].job.title);

  // Student without profile detail succeeds cleanly with studentProfile: null
  const detailNoProf = await apiRequest(`/admin/students/${stuNoProfId}`, { token: adminToken });
  assert.equal(detailNoProf.status, 200);
  assert.equal(detailNoProf.data.student.studentProfile, null);
  assert.equal(detailNoProf.data.student.applications.length, 0);
});

