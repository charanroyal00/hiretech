import api from './api';

/**
 * Student Self-Service Profile APIs (/api/student/profile)
 */
export async function getStudentProfile() {
  const response = await api.get('/student/profile');
  return response.data;
}

export async function updateStudentProfile(payload) {
  const response = await api.put('/student/profile', payload);
  return response.data;
}

/**
 * Admin Student Directory APIs (/api/admin/students)
 */
export async function getAdminStudents(params = {}) {
  const response = await api.get('/admin/students', { params });
  return response.data;
}

export async function getAdminStudentById(studentId) {
  const response = await api.get(`/admin/students/${studentId}`);
  return response.data;
}

