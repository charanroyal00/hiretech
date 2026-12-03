import api from './api';

/**
 * Admin Job Management APIs (/api/admin/jobs)
 */
export async function getAdminJobs(params = {}) {
  const response = await api.get('/admin/jobs', { params });
  return response.data;
}

export async function getAdminJobById(jobId) {
  const response = await api.get(`/admin/jobs/${jobId}`);
  return response.data;
}

export async function createAdminJob(payload) {
  const response = await api.post('/admin/jobs', payload);
  return response.data;
}

export async function updateAdminJob(jobId, payload) {
  const response = await api.put(`/admin/jobs/${jobId}`, payload);
  return response.data;
}

export async function updateAdminJobStatus(jobId, status) {
  const response = await api.patch(`/admin/jobs/${jobId}/status`, { status });
  return response.data;
}

export async function deleteAdminJob(jobId) {
  const response = await api.delete(`/admin/jobs/${jobId}`);
  return response.data;
}

/**
 * Student Job Browsing APIs (/api/student/jobs)
 */
export async function getStudentJobs(params = {}) {
  const response = await api.get('/student/jobs', { params });
  return response.data;
}

export async function getStudentJobById(jobId) {
  const response = await api.get(`/student/jobs/${jobId}`);
  return response.data;
}

