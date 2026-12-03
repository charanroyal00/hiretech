import React from 'react';
import { Route, Routes } from 'react-router-dom';
import PublicLayout from '../layouts/PublicLayout';
import DashboardLayout from '../layouts/DashboardLayout';
import { GuestOnlyRoute, ProtectedRoute } from '../components/auth/ProtectedRoute';

import LandingPage from '../pages/public/LandingPage';
import LoginPage from '../pages/public/LoginPage';
import RegisterPage from '../pages/public/RegisterPage';

import StudentOverview from '../pages/student/StudentOverview';
import BrowseJobs from '../pages/student/BrowseJobs';
import JobDetailsPage from '../pages/student/JobDetailsPage';
import MyApplications from '../pages/student/MyApplications';
import InterviewSchedule from '../pages/student/InterviewSchedule';
import MyProfile from '../pages/student/MyProfile';

import AdminOverview from '../pages/admin/AdminOverview';
import ManageJobs from '../pages/admin/ManageJobs';
import AdminJobDetailsPage from '../pages/admin/AdminJobDetailsPage';
import ManageApplications from '../pages/admin/ManageApplications';
import ManageInterviews from '../pages/admin/ManageInterviews';
import StudentsPage from '../pages/admin/StudentsPage';
import PlacementAnalytics from '../pages/admin/PlacementAnalytics';

import NotFoundPage from '../pages/NotFoundPage';

/**
 * Application route tree enforcing role-based protection on student and admin workspaces.
 */
export default function AppRoutes() {
  return (
    <Routes>
      {/* Public Routes */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<LandingPage />} />
        <Route element={<GuestOnlyRoute />}>
          <Route path="/login" element={<LoginPage key="general" mode="general" />} />
          <Route path="/student/login" element={<LoginPage key="student" mode="student" />} />
          <Route path="/admin/login" element={<LoginPage key="admin" mode="admin" />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      {/* Protected Student Dashboard Routes */}
      <Route element={<ProtectedRoute allowedRoles={['student']} />}>
        <Route path="/student" element={<DashboardLayout role="student" />}>
          <Route index element={<StudentOverview />} />
          <Route path="jobs" element={<BrowseJobs />} />
          <Route path="jobs/:jobId" element={<JobDetailsPage />} />
          <Route path="applications" element={<MyApplications />} />
          <Route path="interviews" element={<InterviewSchedule />} />
          <Route path="profile" element={<MyProfile />} />
        </Route>
      </Route>

      {/* Protected Admin Dashboard Routes */}
      <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
        <Route path="/admin" element={<DashboardLayout role="admin" />}>
          <Route index element={<AdminOverview />} />
          <Route path="jobs" element={<ManageJobs />} />
          <Route path="jobs/:jobId" element={<AdminJobDetailsPage />} />
          <Route path="applications" element={<ManageApplications />} />
          <Route path="interviews" element={<ManageInterviews />} />
          <Route path="students" element={<StudentsPage />} />
          <Route path="analytics" element={<PlacementAnalytics />} />
        </Route>
      </Route>
    </Routes>
  );
}
