import api from './api';

/**
 * Admin Interview Management APIs (/api/admin/interviews)
 */
export async function getAdminInterviews(params = {}) {
  const response = await api.get('/admin/interviews', { params });
  return response.data;
}

export async function getAdminInterviewById(interviewId) {
  const response = await api.get(`/admin/interviews/${interviewId}`);
  return response.data;
}

export async function scheduleAdminInterview(payload) {
  const response = await api.post('/admin/interviews', payload);
  return response.data;
}

export async function updateAdminInterview(interviewId, payload) {
  const response = await api.put(`/admin/interviews/${interviewId}`, payload);
  return response.data;
}

export async function updateAdminInterviewStatus(interviewId, payload) {
  const response = await api.patch(`/admin/interviews/${interviewId}/status`, payload);
  return response.data;
}

export async function cancelAdminInterview(interviewId, payload = {}) {
  const response = await api.delete(`/admin/interviews/${interviewId}`, { data: payload });
  return response.data;
}

/**
 * Student Interview Schedule APIs (/api/student/interviews)
 */
export async function getStudentInterviews(params = {}) {
  const response = await api.get('/student/interviews', { params });
  return response.data;
}

