
import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';
export const TOKEN_STORAGE_KEY = 'hiretrack_token';

/**
 * Shared Axios instance configured for the HireTrack backend API.
 * Automatically attaches Bearer JWT tokens from localStorage.
 */
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || '';
    const isAuthCredentialCall =
      requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register');

    if (status === 401 && !isAuthCredentialCall) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      window.dispatchEvent(new Event('hiretrack:unauthorized'));
    }

    return Promise.reject(error);
  }
);

/**
 * Queries GET /api/health to verify backend connectivity and database readiness.
 */
export async function checkBackendHealth() {
  const response = await api.get('/health');
  return response.data;
}

export default api;
