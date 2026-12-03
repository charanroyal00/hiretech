import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Pencil,
  RefreshCw,
  Save,
  X,
} from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { useAuth } from '../../context/AuthContext';
import { extractApiError, extractApiErrorDetails } from '../../services/authService';
import { getStudentProfile, updateStudentProfile } from '../../services/studentService';

function buildFormState(user, studentProfile) {
  return {
    name: user?.name || '',
    phoneNumber: studentProfile?.phoneNumber || '',
    department: studentProfile?.department || '',
    graduationYear:
      studentProfile?.graduationYear !== undefined && studentProfile?.graduationYear !== null
        ? String(studentProfile.graduationYear)
        : '',
    CGPA:
      studentProfile?.CGPA !== undefined && studentProfile?.CGPA !== null
        ? String(studentProfile.CGPA)
        : '',
    backlogs:
      studentProfile?.backlogs !== undefined && studentProfile?.backlogs !== null
        ? String(studentProfile.backlogs)
        : '0',
    skillsInput: Array.isArray(studentProfile?.skills) ? studentProfile.skills.join(', ') : '',
  };
}

function parseSkillsInput(rawText) {
  const seen = new Set();
  const parsed = [];
  for (const part of String(rawText || '').split(',')) {
    const cleaned = part.trim().replace(/\s+/g, ' ');
    if (cleaned) {
      const lower = cleaned.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        parsed.push(cleaned);
      }
    }
  }
  return parsed;
}

function validateProfileForm(form) {
  const errors = {};

  const trimmedName = form.name.trim().replace(/\s+/g, ' ');
  if (trimmedName.length < 2 || trimmedName.length > 100) {
    errors.name = 'Full name must be between 2 and 100 characters.';
  }

  const trimmedPhone = form.phoneNumber.trim();
  if (trimmedPhone !== '') {
    const digitsCount = trimmedPhone.replace(/\D/g, '').length;
    if (
      !/^[+\d\s()-]+$/.test(trimmedPhone) ||
      trimmedPhone.length > 20 ||
      digitsCount < 10 ||
      digitsCount > 15
    ) {
      errors.phoneNumber = 'Enter a valid 10 to 15 digit phone number (or leave blank).';
    }
  }

  const normalizedDept = form.department.trim().replace(/\s+/g, ' ').toUpperCase();
  if (
    normalizedDept.length < 2 ||
    normalizedDept.length > 50 ||
    !/^[A-Z0-9][A-Z0-9\s&/-]*$/.test(normalizedDept)
  ) {
    errors.department = 'Department must be 2 to 50 valid characters (e.g., CSE, ECE, IT).';
  }

  const gradYear = form.graduationYear.trim() === '' ? NaN : Number(form.graduationYear.trim());
  if (!Number.isInteger(gradYear) || gradYear < 2000 || gradYear > 2100) {
    errors.graduationYear = 'Graduation year must be a whole number between 2000 and 2100.';
  }

  const cgpa = form.CGPA.trim() === '' ? NaN : Number(form.CGPA.trim());
  if (Number.isNaN(cgpa) || !Number.isFinite(cgpa) || cgpa < 0 || cgpa > 10) {
    errors.CGPA = 'CGPA must be a number between 0 and 10.';
  }

  const backlogs = form.backlogs.trim() === '' ? NaN : Number(form.backlogs.trim());
  if (!Number.isInteger(backlogs) || backlogs < 0 || backlogs > 100) {
    errors.backlogs = 'Active backlogs must be a non-negative whole number.';
  }

  const parsedSkills = parseSkillsInput(form.skillsInput);
  if (parsedSkills.length > 30) {
    errors.skillsInput = 'You can list up to 30 skills.';
  } else if (parsedSkills.some((s) => s.length > 60)) {
    errors.skillsInput = 'Each skill cannot exceed 60 characters.';
  }

  return {
    errors,
    payload: {
      name: trimmedName,
      phoneNumber: trimmedPhone,
      department: normalizedDept,
      graduationYear: gradYear,
      CGPA: cgpa,
      backlogs,
      skills: parsedSkills,
    },
  };
}

export default function MyProfile() {
  const { user: authUser, studentProfile: authProfile, updateProfileSession } = useAuth();

  const [profileUser, setProfileUser] = useState(authUser);
  const [studentProfile, setStudentProfile] = useState(authProfile);
  const [hasStudentProfile, setHasStudentProfile] = useState(Boolean(authProfile));

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState(() => buildFormState(authUser, authProfile));
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saveErrorDetails, setSaveErrorDetails] = useState([]);
  const [successMessage, setSuccessMessage] = useState('');

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await getStudentProfile();
      const fetchedUser = data.user || null;
      const fetchedProfile = data.studentProfile || null;

      setProfileUser(fetchedUser);
      setStudentProfile(fetchedProfile);
      setHasStudentProfile(Boolean(fetchedProfile));
      setForm(buildFormState(fetchedUser, fetchedProfile));
      updateProfileSession(fetchedUser, fetchedProfile);
    } catch (err) {
      setLoadError(extractApiError(err, 'Unable to load your student profile.'));
    } finally {
      setLoading(false);
    }
  }, [updateProfileSession]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleFieldChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleStartEdit = () => {
    setForm(buildFormState(profileUser, studentProfile));
    setFieldErrors({});
    setSaveError('');
    setSaveErrorDetails([]);
    setSuccessMessage('');
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    if (saving) return;
    setForm(buildFormState(profileUser, studentProfile));
    setFieldErrors({});
    setSaveError('');
    setSaveErrorDetails([]);
    setIsEditing(false);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;

    setSaveError('');
    setSaveErrorDetails([]);
    setSuccessMessage('');

    const { errors, payload } = validateProfileForm(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setSaveError('Please fix the highlighted validation errors before saving.');
      return;
    }

    setSaving(true);
    try {
      const data = await updateStudentProfile(payload);
      const updatedUser = data.user || profileUser;
      const updatedProfile = data.studentProfile || studentProfile;

      setProfileUser(updatedUser);
      setStudentProfile(updatedProfile);
      setHasStudentProfile(Boolean(updatedProfile));
      setForm(buildFormState(updatedUser, updatedProfile));
      updateProfileSession(updatedUser, updatedProfile);

      setFieldErrors({});
      setIsEditing(false);
      setSuccessMessage(data.message || 'Profile updated successfully.');
    } catch (err) {
      setSaveError(extractApiError(err, 'Unable to update your profile.'));
      setSaveErrorDetails(extractApiErrorDetails(err));
    } finally {
      setSaving(false);
    }
  };

  const fullName = profileUser?.name || '';
  const initials =
    fullName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('') || 'ST';

  const displayedSkills = isEditing
    ? parseSkillsInput(form.skillsInput)
    : studentProfile?.skills || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Profile"
        description="View and update your authenticated student account and academic profile stored in HireTrack."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              icon={RefreshCw}
              onClick={loadProfile}
              disabled={loading || saving}
            >
              Refresh
            </Button>
            {!isEditing && hasStudentProfile && !loading && (
              <Button size="sm" icon={Pencil} onClick={handleStartEdit}>
                Edit Profile
              </Button>
            )}
          </>
        }
      />

      {successMessage && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{successMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMessage('')}
            className="text-xs font-medium text-emerald-700 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {loadError && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{loadError}</span>
          </div>
          <Button variant="outline" size="sm" onClick={loadProfile}>
            Retry
          </Button>
        </div>
      )}

      {!loading && !loadError && !hasStudentProfile && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">Academic profile record not found</p>
            <p className="mt-0.5 text-xs text-amber-700">
              Your user account is active, but no StudentProfile document exists yet. Please contact the placement cell to complete profile initialization before editing academic fields.
            </p>
          </div>
        </div>
      )}

      {loading ? (
        <Card>
          <CardContent className="flex items-center justify-center py-16 text-sm text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-600" />
            Loading your profile...
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Profile Summary Card */}
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-blue-900 text-lg font-bold text-white">
                  {initials}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-base font-semibold text-slate-900">
                    {fullName || 'Student'}
                  </h2>
                  <p className="truncate text-xs text-slate-500">
                    {studentProfile?.rollNumber || 'Roll number pending'}
                  </p>
                  <Badge variant={profileUser?.isActive ? 'success' : 'neutral'} className="mt-1.5">
                    {profileUser?.isActive ? 'Active Student Account' : 'Inactive'}
                  </Badge>
                </div>
              </div>

              <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
                <p>
                  <span className="font-medium text-slate-800">Department:</span>{' '}
                  {studentProfile?.department || '—'}
                </p>
                <p>
                  <span className="font-medium text-slate-800">Graduation Year:</span>{' '}
                  {studentProfile?.graduationYear || '—'}
                </p>
                <p>
                  <span className="font-medium text-slate-800">CGPA:</span>{' '}
                  {studentProfile?.CGPA !== undefined
                    ? Number(studentProfile.CGPA).toFixed(2)
                    : '—'}
                </p>
                <p>
                  <span className="font-medium text-slate-800">Active Backlogs:</span>{' '}
                  {studentProfile?.backlogs ?? '—'}
                </p>
              </div>

              <div className="mt-5 border-t border-slate-100 pt-4">
                <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {isEditing ? 'Skills Preview' : 'Skills'}
                </p>
                {displayedSkills.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {displayedSkills.map((skill) => (
                      <Badge key={skill} variant="indigo">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    No skills listed yet. Click Edit Profile to add your technical skills.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* View / Edit Profile Details Card */}
          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>
                  {isEditing ? 'Edit Academic & Contact Profile' : 'Academic & Contact Information'}
                </CardTitle>
                <CardDescription>
                  {isEditing
                    ? 'Update your editable profile details. Email and roll number are locked.'
                    : 'Loaded directly from your authenticated MongoDB User & StudentProfile records.'}
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                {saveError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
                    <div className="flex items-center gap-2 font-medium">
                      <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                      <span>{saveError}</span>
                    </div>
                    {saveErrorDetails.length > 1 && (
                      <ul className="mt-1.5 list-disc space-y-0.5 pl-5">
                        {saveErrorDetails.map((detail) => (
                          <li key={detail}>{detail}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Full Name"
                    name="name"
                    value={isEditing ? form.name : fullName}
                    onChange={(e) => handleFieldChange('name', e.target.value)}
                    readOnly={!isEditing}
                    disabled={saving}
                    error={isEditing ? fieldErrors.name : ''}
                    required
                  />

                  <Input
                    label="Roll Number"
                    name="rollNumber"
                    value={studentProfile?.rollNumber || 'Not assigned'}
                    readOnly
                    disabled
                    helperText={isEditing ? 'Institutional roll number cannot be edited.' : ''}
                  />

                  <Input
                    label="Email"
                    name="email"
                    type="email"
                    value={profileUser?.email || ''}
                    readOnly
                    disabled
                    helperText={isEditing ? 'Registered email address cannot be modified.' : ''}
                  />

                  <Input
                    label="Phone Number"
                    name="phoneNumber"
                    placeholder="e.g., +91 9876543210"
                    value={
                      isEditing
                        ? form.phoneNumber
                        : studentProfile?.phoneNumber || 'Not provided'
                    }
                    onChange={(e) => handleFieldChange('phoneNumber', e.target.value)}
                    readOnly={!isEditing}
                    disabled={saving}
                    error={isEditing ? fieldErrors.phoneNumber : ''}
                  />

                  <Input
                    label="Department"
                    name="department"
                    placeholder="e.g., CSE"
                    value={isEditing ? form.department : studentProfile?.department || ''}
                    onChange={(e) => handleFieldChange('department', e.target.value)}
                    readOnly={!isEditing}
                    disabled={saving}
                    error={isEditing ? fieldErrors.department : ''}
                    required
                  />

                  <Input
                    label="Graduation Year"
                    name="graduationYear"
                    type={isEditing ? 'number' : 'text'}
                    min={2000}
                    max={2100}
                    step={1}
                    value={
                      isEditing
                        ? form.graduationYear
                        : studentProfile?.graduationYear
                          ? String(studentProfile.graduationYear)
                          : ''
                    }
                    onChange={(e) => handleFieldChange('graduationYear', e.target.value)}
                    readOnly={!isEditing}
                    disabled={saving}
                    error={isEditing ? fieldErrors.graduationYear : ''}
                    required
                  />

                  <Input
                    label="CGPA"
                    name="CGPA"
                    type={isEditing ? 'number' : 'text'}
                    min={0}
                    max={10}
                    step="0.01"
                    value={
                      isEditing
                        ? form.CGPA
                        : studentProfile?.CGPA !== undefined
                          ? String(studentProfile.CGPA)
                          : ''
                    }
                    onChange={(e) => handleFieldChange('CGPA', e.target.value)}
                    readOnly={!isEditing}
                    disabled={saving}
                    error={isEditing ? fieldErrors.CGPA : ''}
                    required
                  />

                  <Input
                    label="Active Backlogs"
                    name="backlogs"
                    type={isEditing ? 'number' : 'text'}
                    min={0}
                    max={100}
                    step={1}
                    value={
                      isEditing
                        ? form.backlogs
                        : studentProfile?.backlogs !== undefined
                          ? String(studentProfile.backlogs)
                          : ''
                    }
                    onChange={(e) => handleFieldChange('backlogs', e.target.value)}
                    readOnly={!isEditing}
                    disabled={saving}
                    error={isEditing ? fieldErrors.backlogs : ''}
                    required
                  />
                </div>

                <Input
                  label="Technical Skills"
                  name="skillsInput"
                  placeholder="e.g., React, Node.js, MongoDB, Python"
                  value={
                    isEditing
                      ? form.skillsInput
                      : (studentProfile?.skills || []).join(', ') || 'No skills listed'
                  }
                  onChange={(e) => handleFieldChange('skillsInput', e.target.value)}
                  readOnly={!isEditing}
                  disabled={saving}
                  error={isEditing ? fieldErrors.skillsInput : ''}
                  helperText={
                    isEditing
                      ? 'Separate multiple skills with commas (duplicates are removed automatically).'
                      : ''
                  }
                />

                {isEditing && (
                  <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4">
                    <Button
                      type="button"
                      variant="outline"
                      icon={X}
                      onClick={handleCancelEdit}
                      disabled={saving}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" icon={Save} disabled={saving}>
                      {saving ? 'Saving Changes...' : 'Save Changes'}
                    </Button>
                  </div>
                )}
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
