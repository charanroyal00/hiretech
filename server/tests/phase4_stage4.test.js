import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import env from '../config/env.js';
import { configureSrvDnsFallback } from '../config/db.js';
import { StudentProfile, User } from '../models/index.js';
import { persistStudentProfileUpdates } from '../controllers/studentController.js';

const BASE_URL = `http://127.0.0.1:${env.port}/api`;
const runTag = Date.now();
const sharedPass = crypto.randomBytes(12).toString('hex');

const stu1Email = `p4s4.stu1.${runTag}@hiretrack.test`;
const stu1Roll = `P44A_${runTag}`;
const stu2Email = `p4s4.stu2.${runTag}@hiretrack.test`;
const stu2Roll = `P44B_${runTag}`;
const noProfEmail = `p4s4.noprof.${runTag}@hiretrack.test`;

let adminToken = '';
let stu1Token = '';
let stu1Id = null;
let stu2Token = '';
let stu2Id = null;
let noProfToken = '';
let noProfId = null;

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

  const adminLogin = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: env.adminEmail, password: env.adminPassword },
  });
  assert.equal(adminLogin.status, 200);
  adminToken = adminLogin.data.token;

  const reg1 = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: `Meera Krishnan ${runTag}`,
      email: stu1Email,
      password: sharedPass,
      rollNumber: stu1Roll,
      department: 'CSE',
      graduationYear: 2026,
      CGPA: 8.45,
      backlogs: 1,
      phoneNumber: '9876543210',
      skills: ['JavaScript', 'React'],
    },
  });
  assert.equal(reg1.status, 201);
  stu1Token = reg1.data.token;
  stu1Id = reg1.data.user.id;

  const reg2 = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: `Arjun Nair ${runTag}`,
      email: stu2Email,
      password: sharedPass,
      rollNumber: stu2Roll,
      department: 'IT',
      graduationYear: 2027,
      CGPA: 7.8,
      backlogs: 0,
      phoneNumber: '9123456789',
      skills: ['Python'],
    },
  });
  assert.equal(reg2.status, 201);
  stu2Token = reg2.data.token;
  stu2Id = reg2.data.user.id;

  // Create student user WITHOUT a StudentProfile to test safe missing-profile handling
  const noProfUser = await User.create({
    name: `Missing Profile ${runTag}`,
    email: noProfEmail,
    password: sharedPass,
    role: 'student',
  });
  noProfId = noProfUser._id.toString();

  const noProfLogin = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: noProfEmail, password: sharedPass },
  });
  assert.equal(noProfLogin.status, 200);
  noProfToken = noProfLogin.data.token;
});

after(async () => {
  const userIds = [stu1Id, stu2Id, noProfId]
    .filter(Boolean)
    .map((id) => new mongoose.Types.ObjectId(id));

  if (userIds.length > 0) {
    await StudentProfile.deleteMany({ user: { $in: userIds } });
    await User.deleteMany({ _id: { $in: userIds } });
  }
  await mongoose.disconnect();
});

test('1-2. Profile endpoints require authentication (401) and reject admin role (403)', async () => {
  assert.equal((await apiRequest('/student/profile')).status, 401);
  assert.equal(
    (await apiRequest('/student/profile', { method: 'PUT', body: { name: 'Hacker' } })).status,
    401
  );

  assert.equal((await apiRequest('/student/profile', { token: adminToken })).status, 403);
  assert.equal(
    (
      await apiRequest('/student/profile', {
        method: 'PUT',
        token: adminToken,
        body: { name: 'Admin Edit' },
      })
    ).status,
    403
  );
});

test('3-4 & 13. Authenticated student retrieves profile, updates allowed fields with normalization, and changes persist in MongoDB', async () => {
  const initialRes = await apiRequest('/student/profile', { token: stu1Token });
  assert.equal(initialRes.status, 200);
  assert.equal(initialRes.data.user.email, stu1Email);
  assert.equal(initialRes.data.user.password, undefined);
  assert.equal(initialRes.data.studentProfile.rollNumber, stu1Roll);
  assert.equal(initialRes.data.hasStudentProfile, true);

  const updateRes = await apiRequest('/student/profile', {
    method: 'PUT',
    token: stu1Token,
    body: {
      name: `  Meera   K. ${runTag} `,
      phoneNumber: '+91 98765-01234',
      department: ' ece  ',
      graduationYear: 2027,
      CGPA: 9.15,
      backlogs: 0,
      skills: [' Node.js ', 'node.js', 'MongoDB', '  Express  '],
    },
  });
  assert.equal(updateRes.status, 200, JSON.stringify(updateRes.data));
  assert.equal(updateRes.data.user.name, `Meera K. ${runTag}`);
  assert.equal(updateRes.data.user.password, undefined);
  assert.equal(updateRes.data.studentProfile.department, 'ECE');
  assert.equal(updateRes.data.studentProfile.graduationYear, 2027);
  assert.equal(updateRes.data.studentProfile.CGPA, 9.15);
  assert.equal(updateRes.data.studentProfile.backlogs, 0);
  assert.equal(updateRes.data.studentProfile.phoneNumber, '+91 98765-01234');
  assert.deepEqual(updateRes.data.studentProfile.skills, ['Node.js', 'MongoDB', 'Express']);

  // Verify persistence directly in MongoDB and via /api/auth/me + /api/student/profile
  const [dbUser, dbProfile, meRes, refetchRes] = await Promise.all([
    User.findById(stu1Id).lean(),
    StudentProfile.findOne({ user: stu1Id }).lean(),
    apiRequest('/auth/me', { token: stu1Token }),
    apiRequest('/student/profile', { token: stu1Token }),
  ]);

  assert.equal(dbUser.name, `Meera K. ${runTag}`);
  assert.equal(dbUser.email, stu1Email);
  assert.equal(dbProfile.department, 'ECE');
  assert.equal(dbProfile.CGPA, 9.15);
  assert.equal(dbProfile.backlogs, 0);
  assert.equal(dbProfile.graduationYear, 2027);
  assert.deepEqual(dbProfile.skills, ['Node.js', 'MongoDB', 'Express']);
  assert.equal(meRes.status, 200);
  assert.equal(meRes.data.user.name, `Meera K. ${runTag}`);
  assert.equal(refetchRes.data.studentProfile.CGPA, 9.15);
});

test('5-6 & 14. Student cannot target another student or change email, role, password, or rollNumber, and login still works', async () => {
  // Attempt passing another student's ID in payload
  const crossIdRes = await apiRequest('/student/profile', {
    method: 'PUT',
    token: stu1Token,
    body: {
      studentId: stu2Id,
      userId: stu2Id,
      name: 'Hijacked Name',
    },
  });
  assert.equal(crossIdRes.status, 400);

  // Confirm Student 2 remains completely unchanged
  const stu2Profile = await StudentProfile.findOne({ user: stu2Id }).lean();
  const stu2User = await User.findById(stu2Id).lean();
  assert.equal(stu2User.name, `Arjun Nair ${runTag}`);
  assert.equal(stu2Profile.rollNumber, stu2Roll);

  // Reject email, role, password, isActive, rollNumber
  for (const forbiddenBody of [
    { email: `hacked.${runTag}@hiretrack.test` },
    { role: 'admin' },
    { password: 'newpassword123' },
    { isActive: false },
    { rollNumber: `HACK_${runTag}` },
  ]) {
    const res = await apiRequest('/student/profile', {
      method: 'PUT',
      token: stu1Token,
      body: forbiddenBody,
    });
    assert.equal(res.status, 400);
  }

  // Verify original email/role/password still work cleanly for authentication
  const loginRes = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: stu1Email, password: sharedPass },
  });
  assert.equal(loginRes.status, 200);
  assert.equal(loginRes.data.user.role, 'student');
});

test('7-11. Invalid CGPA, backlogs, graduationYear, phoneNumber, and unknown/empty fields are rejected', async () => {
  const invalidPayloads = [
    // Empty body
    {},
    // Invalid CGPA
    { CGPA: -0.1 },
    { CGPA: 10.01 },
    { CGPA: 'not-a-number' },
    { CGPA: true },
    // Invalid backlogs
    { backlogs: -1 },
    { backlogs: 1.5 },
    { backlogs: 'abc' },
    // Invalid graduation year
    { graduationYear: 1999 },
    { graduationYear: 2101 },
    { graduationYear: 2026.5 },
    // Invalid phone number
    { phoneNumber: '12345' },
    { phoneNumber: '98765abcde' },
    { phoneNumber: '12345678901234567890' },
    // Invalid name & department
    { name: 'A' },
    { department: '!' },
    // Invalid skills type
    { skills: 12345 },
    { skills: ['valid', 99] },
    // Unknown fields
    { unknownField: 'surprise' },
    { isAdmin: true },
  ];

  for (const body of invalidPayloads) {
    const res = await apiRequest('/student/profile', {
      method: 'PUT',
      token: stu1Token,
      body,
    });
    assert.equal(res.status, 400, `Expected 400 for payload: ${JSON.stringify(body)}`);
  }
});

test('12. Missing StudentProfile is handled safely on GET and PUT', async () => {
  const getMissing = await apiRequest('/student/profile', { token: noProfToken });
  assert.equal(getMissing.status, 200);
  assert.equal(getMissing.data.user.email, noProfEmail);
  assert.equal(getMissing.data.studentProfile, null);
  assert.equal(getMissing.data.hasStudentProfile, false);

  const putMissing = await apiRequest('/student/profile', {
    method: 'PUT',
    token: noProfToken,
    body: { name: 'Valid Name', CGPA: 8.5 },
  });
  assert.equal(putMissing.status, 404);
});

test('15. Single-collection updates avoid writing the unmodified document', async () => {
  const beforeUser = await User.findById(stu1Id).lean();
  const beforeProfile = await StudentProfile.findOne({ user: stu1Id }).lean();

  // Updating only name (even if unchanged skills are sent) must not touch StudentProfile.updatedAt
  const onlyNameRes = await apiRequest('/student/profile', {
    method: 'PUT',
    token: stu1Token,
    body: {
      name: `Meera SingleSave ${runTag}`,
      skills: beforeProfile.skills,
    },
  });
  assert.equal(onlyNameRes.status, 200);

  const midUser = await User.findById(stu1Id).lean();
  const midProfile = await StudentProfile.findOne({ user: stu1Id }).lean();
  assert.equal(midUser.name, `Meera SingleSave ${runTag}`);
  assert.equal(midProfile.updatedAt.getTime(), beforeProfile.updatedAt.getTime());

  // Updating only StudentProfile fields must not touch User.updatedAt
  const onlyProfileRes = await apiRequest('/student/profile', {
    method: 'PUT',
    token: stu1Token,
    body: { CGPA: 9.25 },
  });
  assert.equal(onlyProfileRes.status, 200);

  const afterUser = await User.findById(stu1Id).lean();
  const afterProfile = await StudentProfile.findOne({ user: stu1Id }).lean();
  assert.equal(afterUser.updatedAt.getTime(), midUser.updatedAt.getTime());
  assert.equal(afterProfile.CGPA, 9.25);
});

test('16. Failure during second save rolls back User and StudentProfile updates atomically via MongoDB transaction', async () => {
  const userDoc = await User.findById(stu1Id);
  const profileDoc = await StudentProfile.findOne({ user: stu1Id });

  const originalName = userDoc.name;
  const originalCgpa = profileDoc.CGPA;

  userDoc.name = `Rolled Back ${runTag}`;
  profileDoc.CGPA = 6.5;

  let userSaveCalledWithSession = false;
  const originalUserSave = userDoc.save.bind(userDoc);
  userDoc.save = async (options) => {
    userSaveCalledWithSession = Boolean(options?.session);
    return originalUserSave(options);
  };

  // Simulate an unexpected persistence failure on the second save inside the transaction
  profileDoc.save = async () => {
    throw new Error('Simulated StudentProfile save failure');
  };

  await assert.rejects(
    () =>
      persistStudentProfileUpdates({
        user: userDoc,
        studentProfile: profileDoc,
        userChanged: true,
        profileChanged: true,
      }),
    /Simulated StudentProfile save failure/
  );

  assert.equal(userSaveCalledWithSession, true);

  // Confirm zero partial commit remains in MongoDB
  const [freshUser, freshProfile] = await Promise.all([
    User.findById(stu1Id).lean(),
    StudentProfile.findOne({ user: stu1Id }).lean(),
  ]);

  assert.equal(freshUser.name, originalName);
  assert.equal(freshProfile.CGPA, originalCgpa);
});
