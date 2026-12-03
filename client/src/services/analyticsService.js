import api from './api';

/**
 * Admin Analytics APIs (/api/admin/analytics)
 */
export async function getAdminAnalyticsOverview(params = {}) {
  const response = await api.get('/admin/analytics/overview', { params });
  return response.data;
}

export async function getAdminApplicationAnalytics(params = {}) {
  const response = await api.get('/admin/analytics/applications', { params });
  return response.data;
}

export async function getAdminDepartmentAnalytics() {
  const response = await api.get('/admin/analytics/departments');
  return response.data;
}

export async function getAdminJobAnalytics(params = {}) {
  const response = await api.get('/admin/analytics/jobs', { params });
  return response.data;
}

/**
 * Student Analytics API (/api/student/analytics)
 */
export async function getStudentAnalyticsOverview(params = {}) {
  const response = await api.get('/student/analytics/overview', { params });
  return response.data;
}

