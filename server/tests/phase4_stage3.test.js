import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import env from '../config/env.js';
import { configureSrvDnsFallback } from '../config/db.js';
import { Application, Interview, Job, StudentProfile, User } from '../models/index.js';

const BASE_URL = `http://127.0.0.1:${env.port}/api`;
const runTag = Date.now();
const sharedPass = crypto.randomBytes(12).toString('hex');

const stu1Email = `p4s3.stu1.${runTag}@hiretrack.test`;
const stu1Roll = `P43A_${runTag}`;
const stu2Email = `p4s3.stu2.${runTag}@hiretrack.test`;
const stu2Roll = `P43B_${runTag}`;

let adminToken = '';
let stu1Token = '';
let stu1Id = null;
let stu2Token = '';
let stu2Id = null;
let jobId = null;
let app1Id = null;
let app2RejectedId = null;
let app3Stu2Id = null;
let interview1Id = null;
let interview2CompletedId = null;
let interview3Stu2Id = null;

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

function getIstDateString(daysOffset = 0) {
  const istMs = Date.now() + 330 * 60 * 1000 + daysOffset * 86_400_000;
  const d = new Date(istMs);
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

  // Register Student 1 & Student 2
  const reg1 = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: `Kavya Menon ${runTag}`,
      email: stu1Email,
      password: sharedPass,
      rollNumber: stu1Roll,
      department: 'CSE',
      graduationYear: 2026,
      CGPA: 8.9,
      backlogs: 0,
      skills: ['JavaScript', 'MongoDB'],
    },
  });
  assert.equal(reg1.status, 201);
  stu1Token = reg1.data.token;
  stu1Id = reg1.data.user.id;

  const reg2 = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: `Rohan Verma ${runTag}`,
      email: stu2Email,
      password: sharedPass,
      rollNumber: stu2Roll,
      department: 'CSE',
      graduationYear: 2026,
      CGPA: 8.2,
      backlogs: 0,
    },
  });
  assert.equal(reg2.status, 201);
  stu2Token = reg2.data.token;
  stu2Id = reg2.data.user.id;

  // Create two open jobs
  const futureDeadline = getIstDateString(14);
  const job1Res = await apiRequest('/admin/jobs', {
    method: 'POST',
    token: adminToken,
    body: {
      title: `Platform SDE ${runTag}`,
      company: 'Swiggy',
      description: 'Distributed backend systems engineering role.',
      location: 'Bengaluru',
      jobType: 'full-time',
      workMode: 'hybrid',
      salary: '20 LPA',
      minimumCGPA: 7.0,
      maximumBacklogs: 0,
      eligibleDepartments: ['CSE'],
      graduationYear: 2026,
      openings: 4,
      applicationDeadline: futureDeadline,
      status: 'open',
    },
  });
  assert.equal(job1Res.status, 201);
  jobId = job1Res.data.job._id;

  const job2Res = await apiRequest('/admin/jobs', {
    method: 'POST',
    token: adminToken,
    body: {
      title: `Cloud Intern ${runTag}`,
      company: 'Postman',
      description: 'API platform cloud infrastructure internship.',
      location: 'Remote',
      jobType: 'internship',
      workMode: 'remote',
      salary: '70,000 / month',
      minimumCGPA: 7.0,
      maximumBacklogs: 0,
      eligibleDepartments: ['CSE'],
      graduationYear: 2026,
      openings: 2,
      applicationDeadline: futureDeadline,
      status: 'open',
    },
  });
  assert.equal(job2Res.status, 201);
  const job2Id = job2Res.data.job._id;

  // Student 1 applies to job 1 (shortlisted) and job 2 (rejected)
  const apply1 = await apiRequest(`/student/jobs/${jobId}/apply`, {
    method: 'POST',
    token: stu1Token,
    body: {},
  });
  assert.equal(apply1.status, 201);
  app1Id = apply1.data.application.id || apply1.data.application._id;
  assert.ok(app1Id);

  const shortlistRes = await apiRequest(`/admin/applications/${app1Id}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'shortlisted', notes: 'Cleared coding round' },
  });
  assert.equal(shortlistRes.status, 200);

  const apply2 = await apiRequest(`/student/jobs/${job2Id}/apply`, {
    method: 'POST',
    token: stu1Token,
    body: {},
  });
  assert.equal(apply2.status, 201);
  app2RejectedId = apply2.data.application.id || apply2.data.application._id;
  assert.ok(app2RejectedId);

  const rejectRes = await apiRequest(`/admin/applications/${app2RejectedId}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'rejected', notes: 'Criteria mismatch after test' },
  });
  assert.equal(rejectRes.status, 200);

  // Student 2 applies to job 2 (applied)
  const apply3 = await apiRequest(`/student/jobs/${job2Id}/apply`, {
    method: 'POST',
    token: stu2Token,
    body: {},
  });
  assert.equal(apply3.status, 201);
  app3Stu2Id = apply3.data.application.id || apply3.data.application._id;
  assert.ok(app3Stu2Id);
});

after(async () => {
  const userIds = [stu1Id, stu2Id]
    .filter(Boolean)
    .map((id) => new mongoose.Types.ObjectId(id));
  const appIds = [app1Id, app2RejectedId, app3Stu2Id]
    .filter(Boolean)
    .map((id) => new mongoose.Types.ObjectId(id));
  const interviewIds = [interview1Id, interview2CompletedId, interview3Stu2Id]
    .filter(Boolean)
    .map((id) => new mongoose.Types.ObjectId(id));

  if (interviewIds.length > 0) {
    await Interview.deleteMany({ _id: { $in: interviewIds } });
  }
  if (userIds.length > 0) {
    await Interview.deleteMany({ student: { $in: userIds } });
    await Application.deleteMany({ student: { $in: userIds } });
    await StudentProfile.deleteMany({ user: { $in: userIds } });
    await User.deleteMany({ _id: { $in: userIds } });
  }
  if (appIds.length > 0) {
    await Application.deleteMany({ _id: { $in: appIds } });
  }
  await Job.deleteMany({ title: new RegExp(String(runTag)) });
  await mongoose.disconnect();
});

test('Auth and RBAC protect admin and student interview endpoints', async () => {
  assert.equal((await apiRequest('/admin/interviews')).status, 401);
  assert.equal((await apiRequest('/student/interviews')).status, 401);
  assert.equal((await apiRequest('/admin/interviews', { token: stu1Token })).status, 403);
  assert.equal((await apiRequest('/student/interviews', { token: adminToken })).status, 403);
});

test('Admin interview scheduling validates input, IST date normalization, rejected apps, and duplicates', async () => {
  // Missing / invalid application ID
  assert.equal(
    (
      await apiRequest('/admin/interviews', {
        method: 'POST',
        token: adminToken,
        body: {
          applicationId: 'invalid-id',
          interviewDate: getIstDateString(2),
          interviewTime: '11:00 AM IST',
          interviewMode: 'online',
          meetingLink: 'https://meet.google.com/abc-defg-hij',
        },
      })
    ).status,
    400
  );

  // Rejected application cannot be scheduled
  const rejectedRes = await apiRequest('/admin/interviews', {
    method: 'POST',
    token: adminToken,
    body: {
      applicationId: app2RejectedId,
      interviewDate: getIstDateString(2),
      interviewTime: '11:00 AM IST',
      interviewMode: 'online',
      meetingLink: 'https://meet.google.com/abc-defg-hij',
    },
  });
  assert.equal(rejectedRes.status, 400);
  assert.match(rejectedRes.data.message, /rejected/i);

  // Online mode missing meetingLink rejected
  const missingLink = await apiRequest('/admin/interviews', {
    method: 'POST',
    token: adminToken,
    body: {
      applicationId: app1Id,
      interviewDate: getIstDateString(2),
      interviewTime: '11:00 AM IST',
      interviewMode: 'online',
      venue: 'Room 101',
    },
  });
  assert.equal(missingLink.status, 400);

  // Offline mode missing venue rejected
  const missingVenue = await apiRequest('/admin/interviews', {
    method: 'POST',
    token: adminToken,
    body: {
      applicationId: app1Id,
      interviewDate: getIstDateString(2),
      interviewTime: '11:00 AM IST',
      interviewMode: 'offline',
    },
  });
  assert.equal(missingVenue.status, 400);

  // Valid schedule on IST date "2026-12-20" -> 2026-12-19T18:30:00.000Z (00:00:00.000 IST)
  const createRes = await apiRequest('/admin/interviews', {
    method: 'POST',
    token: adminToken,
    body: {
      applicationId: app1Id,
      interviewDate: '2026-12-20',
      interviewTime: '10:30 AM IST',
      interviewMode: 'online',
      meetingLink: 'https://meet.google.com/hiretrack-test',
      notes: 'Technical Round 1',
    },
  });
  assert.equal(createRes.status, 201, JSON.stringify(createRes.data));
  interview1Id = createRes.data.interview._id;
  assert.equal(createRes.data.interview.interviewDate, '2026-12-19T18:30:00.000Z');
  assert.equal(createRes.data.interview.status, 'scheduled');
  assert.equal(createRes.data.interview.student.email, stu1Email);
  assert.equal(createRes.data.interview.studentProfile.rollNumber, stu1Roll);
  assert.equal(createRes.data.interview.job.company, 'Swiggy');

  // Duplicate active scheduled interview for same application returns 409
  const dupRes = await apiRequest('/admin/interviews', {
    method: 'POST',
    token: adminToken,
    body: {
      applicationId: app1Id,
      interviewDate: '2026-12-21',
      interviewTime: '02:00 PM IST',
      interviewMode: 'online',
      meetingLink: 'https://meet.google.com/dup-test',
    },
  });
  assert.equal(dupRes.status, 409);

  // Schedule an upcoming interview for Student 2 (offline)
  const stu2Create = await apiRequest('/admin/interviews', {
    method: 'POST',
    token: adminToken,
    body: {
      applicationId: app3Stu2Id,
      interviewDate: getIstDateString(3),
      interviewTime: '03:00 PM IST',
      interviewMode: 'offline',
      venue: 'Placement Cell Room 204',
      notes: 'Bring academic transcripts',
    },
  });
  assert.equal(stu2Create.status, 201);
  interview3Stu2Id = stu2Create.data.interview._id;
});

test('Admin can list, search, filter, view, edit, update status, and safely cancel interviews', async () => {
  // Search by rollNumber
  const byRoll = await apiRequest(`/admin/interviews?search=${stu1Roll}`, { token: adminToken });
  assert.equal(byRoll.status, 200);
  assert.equal(byRoll.data.totalInterviews, 1);
  assert.equal(byRoll.data.interviews[0]._id, interview1Id);

  // Search by student name + mode filter
  const byMode = await apiRequest(
    `/admin/interviews?search=${runTag}&interviewMode=offline`,
    { token: adminToken }
  );
  assert.equal(byMode.status, 200);
  assert.equal(byMode.data.totalInterviews, 1);
  assert.equal(byMode.data.interviews[0]._id, interview3Stu2Id);

  // IST Date range filter for 2026-12-20
  const byDate = await apiRequest(
    `/admin/interviews?search=${runTag}&startDate=2026-12-20&endDate=2026-12-20`,
    { token: adminToken }
  );
  assert.equal(byDate.status, 200);
  assert.equal(byDate.data.totalInterviews, 1);
  assert.equal(byDate.data.interviews[0]._id, interview1Id);

  // Invalid date / status / ID checks
  assert.equal((await apiRequest('/admin/interviews/invalid-id', { token: adminToken })).status, 400);
  assert.equal(
    (await apiRequest(`/admin/interviews/${new mongoose.Types.ObjectId()}`, { token: adminToken }))
      .status,
    404
  );

  // Detail endpoint
  const detail = await apiRequest(`/admin/interviews/${interview1Id}`, { token: adminToken });
  assert.equal(detail.status, 200);
  assert.equal(detail.data.interview.meetingLink, 'https://meet.google.com/hiretrack-test');

  // Update interview (reschedule)
  const upcomingStu1Date = getIstDateString(2);
  const updateRes = await apiRequest(`/admin/interviews/${interview1Id}`, {
    method: 'PUT',
    token: adminToken,
    body: {
      interviewDate: upcomingStu1Date,
      interviewTime: '04:15 PM IST',
      interviewMode: 'phone',
      venue: '+91-9876543210 (HR Desk)',
      meetingLink: '',
      notes: 'Updated to phone round',
    },
  });
  assert.equal(updateRes.status, 200);
  assert.equal(updateRes.data.interview.interviewMode, 'phone');
  assert.equal(updateRes.data.interview.interviewTime, '04:15 PM IST');

  // Mark Student 2 interview completed, then schedule a second round & cancel it cleanly
  const statusRes = await apiRequest(`/admin/interviews/${interview3Stu2Id}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'completed', notes: 'Completed panel interview' },
  });
  assert.equal(statusRes.status, 200);
  assert.equal(statusRes.data.interview.status, 'completed');

  const round2Res = await apiRequest('/admin/interviews', {
    method: 'POST',
    token: adminToken,
    body: {
      applicationId: app3Stu2Id,
      interviewDate: getIstDateString(5),
      interviewTime: '11:30 AM IST',
      interviewMode: 'online',
      meetingLink: 'https://meet.google.com/round-two',
    },
  });
  assert.equal(round2Res.status, 201);
  interview2CompletedId = round2Res.data.interview._id;

  // Cancel via DELETE (must set status='cancelled' without deleting Application)
  const cancelRes = await apiRequest(`/admin/interviews/${interview2CompletedId}`, {
    method: 'DELETE',
    token: adminToken,
  });
  assert.equal(cancelRes.status, 200);
  assert.equal(cancelRes.data.interview.status, 'cancelled');

  const preservedApp = await Application.findById(app3Stu2Id).lean();
  assert.ok(preservedApp, 'Associated application must remain preserved after interview cancel');
});

test('Student interview endpoint isolates student records and excludes scheduledBy', async () => {
  const stu1List = await apiRequest('/student/interviews', { token: stu1Token });
  assert.equal(stu1List.status, 200);
  assert.equal(stu1List.data.totalInterviews, 1);
  assert.equal(stu1List.data.interviews[0]._id, interview1Id);
  assert.equal(stu1List.data.interviews[0].scheduledBy, undefined);

  const stu1Upcoming = await apiRequest('/student/interviews?timeframe=upcoming', {
    token: stu1Token,
  });
  assert.equal(stu1Upcoming.status, 200);
  assert.equal(stu1Upcoming.data.totalInterviews, 1);

  // Student 2 must not see Student 1's interview and sees only their own past/cancelled ones
  const stu2List = await apiRequest('/student/interviews', { token: stu2Token });
  assert.equal(stu2List.status, 200);
  assert.equal(stu2List.data.totalInterviews, 2);
  const stu2Ids = stu2List.data.interviews.map((i) => i._id);
  assert.ok(!stu2Ids.includes(interview1Id));

  const stu2Past = await apiRequest('/student/interviews?timeframe=past', { token: stu2Token });
  assert.equal(stu2Past.status, 200);
  assert.equal(stu2Past.data.totalInterviews, 2);
});

test('Admin and Student analytics overviews expose live interview summaries', async () => {
  const adminOverview = await apiRequest('/admin/analytics/overview?limit=5', {
    token: adminToken,
  });
  assert.equal(adminOverview.status, 200);
  assert.ok(adminOverview.data.summary.upcomingInterviewsCount >= 1);
  assert.ok(Array.isArray(adminOverview.data.recentInterviews));

  const stu1Overview = await apiRequest('/student/analytics/overview?limit=5', {
    token: stu1Token,
  });
  assert.equal(stu1Overview.status, 200);
  assert.equal(stu1Overview.data.summary.upcomingInterviewsCount, 1);
  assert.ok(stu1Overview.data.nextUpcomingInterview);
  assert.equal(stu1Overview.data.nextUpcomingInterview._id, interview1Id);

  const stu2Overview = await apiRequest('/student/analytics/overview?limit=5', {
    token: stu2Token,
  });
  assert.equal(stu2Overview.status, 200);
  assert.equal(stu2Overview.data.summary.upcomingInterviewsCount, 0);
  assert.equal(stu2Overview.data.nextUpcomingInterview, null);
});

