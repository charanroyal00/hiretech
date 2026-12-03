import mongoose from 'mongoose';
import { StudentProfile, User } from '../models/index.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { signToken } from '../utils/jwt.js';

function ensureDatabaseConnected() {
  if (mongoose.connection.readyState !== 1) {
    throw new ApiError(
      503,
      'Database connection is unavailable. Configure MONGO_URI in server/.env.'
    );
  }
}

function sanitizeUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

/**
 * Validates and parses student registration payload before DB writes.
 */
function validateStudentRegistration(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError(400, 'Request body must be a JSON object.');
  }

  const {
    name,
    email,
    password,
    role,
    rollNumber,
    department,
    graduationYear,
    CGPA,
    backlogs,
    phoneNumber,
    skills,
  } = body;

  if (role && role !== 'student') {
    throw new ApiError(403, 'Public registration is restricted to students only.');
  }

  const errors = [];

  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    errors.push('Full name must be at least 2 characters.');
  }

  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!normalizedEmail || !/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
    errors.push('A valid email address is required.');
  }

  if (!password || typeof password !== 'string' || password.length < 6) {
    errors.push('Password must be at least 6 characters.');
  }

  const normalizedRollNumber =
    typeof rollNumber === 'string' ? rollNumber.trim().toUpperCase() : '';
  if (!normalizedRollNumber) {
    errors.push('Roll number is required.');
  }

  const normalizedDepartment =
    typeof department === 'string' ? department.trim().toUpperCase() : '';
  if (!normalizedDepartment) {
    errors.push('Department is required.');
  }

  const parsedGradYear = Number(graduationYear);
  if (!Number.isInteger(parsedGradYear) || parsedGradYear < 2000 || parsedGradYear > 2100) {
    errors.push('A valid graduation year (2000-2100) is required.');
  }

  const hasCgpa = CGPA !== undefined && CGPA !== null && CGPA !== '';
  const parsedCgpa = Number(CGPA);
  if (!hasCgpa || Number.isNaN(parsedCgpa) || parsedCgpa < 0 || parsedCgpa > 10) {
    errors.push('CGPA must be a number between 0 and 10.');
  }

  const hasBacklogs = backlogs !== undefined && backlogs !== null && backlogs !== '';
  const parsedBacklogs = hasBacklogs ? Number(backlogs) : 0;
  if (!Number.isInteger(parsedBacklogs) || parsedBacklogs < 0) {
    errors.push('Backlogs must be a non-negative whole number.');
  }

  if (errors.length > 0) {
    throw new ApiError(400, errors[0], errors);
  }

  return {
    name: name.trim(),
    email: normalizedEmail,
    password,
    rollNumber: normalizedRollNumber,
    department: normalizedDepartment,
    graduationYear: parsedGradYear,
    CGPA: parsedCgpa,
    backlogs: parsedBacklogs,
    phoneNumber: typeof phoneNumber === 'string' ? phoneNumber.trim() : '',
    skills: Array.isArray(skills)
      ? skills.map((s) => String(s).trim()).filter(Boolean)
      : [],
  };
}

/**
 * POST /api/auth/register
 * Registers a student account along with their StudentProfile.
 * Public admin creation is explicitly disallowed.
 */
export const register = asyncHandler(async (req, res) => {
  const data = validateStudentRegistration(req.body);
  ensureDatabaseConnected();

  const existingUser = await User.findOne({ email: data.email });
  if (existingUser) {
    throw new ApiError(409, 'An account with this email already exists.');
  }

  const existingRoll = await StudentProfile.findOne({ rollNumber: data.rollNumber });
  if (existingRoll) {
    throw new ApiError(409, 'A student with this roll number is already registered.');
  }

  const user = await User.create({
    name: data.name,
    email: data.email,
    password: data.password,
    role: 'student',
  });

  let studentProfile;
  try {
    studentProfile = await StudentProfile.create({
      user: user._id,
      rollNumber: data.rollNumber,
      department: data.department,
      graduationYear: data.graduationYear,
      CGPA: data.CGPA,
      backlogs: data.backlogs,
      phoneNumber: data.phoneNumber,
      skills: data.skills,
    });
  } catch (err) {
    // Compensate if profile creation fails so no orphaned User remains
    await User.findByIdAndDelete(user._id);
    throw err;
  }

  const token = signToken({ id: user._id.toString(), role: user.role });

  res.status(201).json({
    success: true,
    message: 'Student account registered successfully.',
    token,
    user: sanitizeUser(user),
    studentProfile,
  });
});

/**
 * POST /api/auth/login
 * Authenticates a student or admin using email and password and issues a JWT.
 */
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body && typeof req.body === 'object' ? req.body : {};

  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!normalizedEmail || !password || typeof password !== 'string') {
    throw new ApiError(400, 'Email and password are required.');
  }

  ensureDatabaseConnected();

  const user = await User.findOne({ email: normalizedEmail }).select('+password');
  if (!user) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'Your account is deactivated. Contact the placement cell.');
  }

  let studentProfile = null;
  if (user.role === 'student') {
    studentProfile = await StudentProfile.findOne({ user: user._id });
  }

  const token = signToken({ id: user._id.toString(), role: user.role });

  res.status(200).json({
    success: true,
    message: 'Signed in successfully.',
    token,
    user: sanitizeUser(user),
    studentProfile,
  });
});

/**
 * GET /api/auth/me
 * Returns the authenticated user's profile from the verified JWT.
 */
export const getMe = asyncHandler(async (req, res) => {
  let studentProfile = null;
  if (req.user.role === 'student') {
    studentProfile = await StudentProfile.findOne({ user: req.user._id });
  }

  res.status(200).json({
    success: true,
    user: sanitizeUser(req.user),
    studentProfile,
  });
});

