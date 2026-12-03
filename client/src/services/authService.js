import api from './api';

export async function loginRequest(credentials) {
  const response = await api.post('/auth/login', credentials);
  return response.data;
}

export async function registerStudentRequest(payload) {
  const response = await api.post('/auth/register', payload);
  return response.data;
}

export async function fetchMeRequest() {
  const response = await api.get('/auth/me');
  return response.data;
}

/**
 * Extracts a human-readable error message from Axios error payloads.
 */
export function extractApiError(error, fallback = 'Something went wrong. Please try again.') {
  if (error.response?.data?.message) {
    return error.response.data.message;
  }
  if (error.code === 'ERR_NETWORK') {
    return 'Unable to connect to the server. Make sure the backend is running.';
  }
  return error.message || fallback;
}

/**
 * Extracts optional validation/eligibility detail list from API error payloads.
 */
export function extractApiErrorDetails(error) {
  const details = error.response?.data?.details;
  return Array.isArray(details) ? details : [];
}

