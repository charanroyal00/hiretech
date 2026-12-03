import axios from 'axios';

const DEV_FALLBACK_API_URL = import.meta.env.DEV ? 'http://localhost:5000/api' : '';
export const TOKEN_STORAGE_KEY = 'hiretrack_token';

/**
 * Resolves and normalizes the backend API base URL from Vite environment config.
 * Preserves localhost fallback only during local development; fails explicitly in production.
 */
export function resolveApiBaseUrl(env = import.meta.env) {
  const rawUrl =
    typeof env?.VITE_API_BASE_URL === 'string' ? env.VITE_API_BASE_URL.trim() : '';
  const normalizedUrl = rawUrl.replace(/\/+$/, '');

  if (normalizedUrl) {
    return normalizedUrl;
  }

  if (env?.PROD || !DEV_FALLBACK_API_URL) {
    throw new Error(
      'VITE_API_BASE_URL is required in production. Configure VITE_API_BASE_URL in your Vercel environment variables.'
    );
  }

  return DEV_FALLBACK_API_URL;
}

let resolvedApiBaseUrl = '';
let apiConfigurationError = null;

try {
  resolvedApiBaseUrl = resolveApiBaseUrl(import.meta.env);
} catch (err) {
  apiConfigurationError = err;
  console.error(`[HireTrack API Configuration Error] ${err.message}`);
}

export const API_BASE_URL = resolvedApiBaseUrl;

/**
 * Shared Axios instance configured for the HireTrack backend API.
 * Automatically attaches Bearer JWT tokens from localStorage.
 */
const api = axios.create({
  baseURL: API_BASE_URL || undefined,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  if (apiConfigurationError) {
    return Promise.reject(apiConfigurationError);
  }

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
