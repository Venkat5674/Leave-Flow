import axios from 'axios';

const rawBaseUrl = import.meta.env.VITE_API_BASE_URL;
const API_BASE_URL = (rawBaseUrl || 'http://localhost:8000/api/v1').replace(/\/+$/, '');

if (import.meta.env.PROD && (!rawBaseUrl || rawBaseUrl.includes('localhost'))) {
  console.warn(
    '[LeaveFlow] VITE_API_BASE_URL is missing or points to localhost in a production build. ' +
      'Configure VITE_API_BASE_URL in Vercel Project Settings -> Environment Variables.'
  );
}

const CSRF_COOKIE_NAME = 'leaveflow_csrf_token';
const CSRF_STORAGE_KEY = 'leaveflow_csrf_token';
const SAFE_METHODS = new Set(['get', 'head', 'options']);

let runtimeCsrfToken = null;

export function setRuntimeCsrfToken(token) {
  runtimeCsrfToken = token || null;
  try {
    if (token) {
      sessionStorage.setItem(CSRF_STORAGE_KEY, token);
    } else {
      sessionStorage.removeItem(CSRF_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors (e.g., restricted browser privacy modes)
  }
}

function getStoredCsrfToken() {
  if (runtimeCsrfToken) return runtimeCsrfToken;
  try {
    return sessionStorage.getItem(CSRF_STORAGE_KEY);
  } catch {
    return null;
  }
}

function readCookie(name) {
  if (typeof document === 'undefined') return null;
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split('=').slice(1).join('=')) : null;
}

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

// Attach double-submit CSRF header on mutating cookie-authenticated requests
apiClient.interceptors.request.use((config) => {
  const method = (config.method || 'get').toLowerCase();
  if (!SAFE_METHODS.has(method)) {
    const csrf = readCookie(CSRF_COOKIE_NAME) || getStoredCsrfToken();
    if (csrf) {
      config.headers['X-CSRF-Token'] = csrf;
    }
  }
  return config;
});

let unauthorizedHandler = null;
export function registerUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const url = error?.config?.url || '';
    if (
      status === 401 &&
      !url.includes('/auth/login') &&
      !url.includes('/auth/me') &&
      typeof unauthorizedHandler === 'function'
    ) {
      unauthorizedHandler();
    }
    return Promise.reject(error);
  }
);

export default apiClient;
