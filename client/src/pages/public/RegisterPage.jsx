import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Hash, Lock, Mail, User } from 'lucide-react';
import Button from '../../components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import { useAuth } from '../../context/AuthContext';
import { extractApiError } from '../../services/authService';

export default function RegisterPage() {
  const navigate = useNavigate();
  const { registerStudent } = useAuth();

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    rollNumber: '',
    department: 'CSE',
    graduationYear: '2026',
    CGPA: '',
    backlogs: '0',
    password: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (!formData.name.trim() || !formData.email.trim() || !formData.rollNumber.trim()) {
      setError('Please complete all required student details.');
      return;
    }

    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError('Password and confirmation password do not match.');
      return;
    }

    const cgpaValue = Number(formData.CGPA);
    if (formData.CGPA === '' || Number.isNaN(cgpaValue) || cgpaValue < 0 || cgpaValue > 10) {
      setError('CGPA must be a valid number between 0 and 10.');
      return;
    }

    const backlogsValue = Number(formData.backlogs);
    if (!Number.isInteger(backlogsValue) || backlogsValue < 0) {
      setError('Backlogs must be 0 or a positive whole number.');
      return;
    }

    setSubmitting(true);
    try {
      await registerStudent({
        name: formData.name.trim(),
        email: formData.email.trim(),
        password: formData.password,
        rollNumber: formData.rollNumber.trim(),
        department: formData.department,
        graduationYear: Number(formData.graduationYear),
        CGPA: cgpaValue,
        backlogs: backlogsValue,
      });
      navigate('/student', { replace: true });
    } catch (err) {
      setError(extractApiError(err, 'Registration failed. Please review your details.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-8rem)] max-w-lg items-center px-4 py-12 sm:px-6">
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-xl">Student Registration</CardTitle>
          <CardDescription>
            Create your HireTrack student account to track campus drives and placements.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {error && (
            <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Full Name"
              name="name"
              icon={User}
              placeholder="Aarav Sharma"
              value={formData.name}
              onChange={handleChange}
              required
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Institutional Email"
                name="email"
                type="email"
                icon={Mail}
                placeholder="aarav.sharma@campus.edu"
                value={formData.email}
                onChange={handleChange}
                required
              />
              <Input
                label="Roll Number"
                name="rollNumber"
                icon={Hash}
                placeholder="2022CSE048"
                value={formData.rollNumber}
                onChange={handleChange}
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                label="Department"
                name="department"
                value={formData.department}
                onChange={handleChange}
                options={[
                  { value: 'CSE', label: 'Computer Science (CSE)' },
                  { value: 'IT', label: 'Information Technology (IT)' },
                  { value: 'ECE', label: 'Electronics (ECE)' },
                  { value: 'EEE', label: 'Electrical (EEE)' },
                  { value: 'MECH', label: 'Mechanical (MECH)' },
                  { value: 'CIVIL', label: 'Civil Engineering (CIVIL)' },
                ]}
              />
              <Input
                label="Graduation Year"
                name="graduationYear"
                type="number"
                min="2000"
                max="2100"
                placeholder="2026"
                value={formData.graduationYear}
                onChange={handleChange}
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Current CGPA"
                name="CGPA"
                type="number"
                step="0.01"
                min="0"
                max="10"
                placeholder="8.65"
                value={formData.CGPA}
                onChange={handleChange}
                required
              />
              <Input
                label="Active Backlogs"
                name="backlogs"
                type="number"
                min="0"
                step="1"
                placeholder="0"
                value={formData.backlogs}
                onChange={handleChange}
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Password"
                name="password"
                type="password"
                icon={Lock}
                placeholder="Min. 6 characters"
                value={formData.password}
                onChange={handleChange}
                autoComplete="new-password"
                required
              />
              <Input
                label="Confirm Password"
                name="confirmPassword"
                type="password"
                icon={Lock}
                placeholder="Re-enter password"
                value={formData.confirmPassword}
                onChange={handleChange}
                autoComplete="new-password"
                required
              />
            </div>

            <Button type="submit" variant="primary" className="w-full" disabled={submitting}>
              {submitting ? 'Creating Account...' : 'Create Student Account'}
            </Button>
          </form>

          <p className="mt-5 text-center text-xs text-slate-600">
            Already registered?{' '}
            <Link to="/student/login" className="font-semibold text-indigo-600 hover:text-indigo-500">
              Sign in as Student
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
