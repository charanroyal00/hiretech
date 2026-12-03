import api from './api';

/**
 * Student Application APIs (/api/student)
 */
export async function applyForJob(jobId, payload = {}) {
  const response = await api.post(`/student/jobs/${jobId}/apply`, payload);
  return response.data;
}

export async function getStudentApplications(params = {}) {
  const response = await api.get('/student/applications', { params });
  return response.data;
}

/**
 * Admin Application Management APIs (/api/admin/applications)
 */
export async function getAdminApplications(params = {}) {
  const response = await api.get('/admin/applications', { params });
  return response.data;
}

export async function getAdminApplicationById(applicationId) {
  const response = await api.get(`/admin/applications/${applicationId}`);
  return response.data;
}

export async function updateAdminApplicationStatus(applicationId, payload) {
  const response = await api.patch(`/admin/applications/${applicationId}/status`, payload);
  return response.data;
}
