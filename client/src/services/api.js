import axios from 'axios';

export const TOKEN_KEY = 'token';

/** An error from the API, with the HTTP status and any per-field messages. */
export class ApiError extends Error {
  constructor(message, { status = 0, fieldErrors = {}, cause } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
    this.cause = cause;
  }
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  timeout: 30000,
});

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

// Called when the server says the session is no longer valid (expired token,
// password changed elsewhere, account deleted). AuthContext registers it.
let onUnauthorized = null;
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

// These endpoints answer 401 for a wrong password, which is not a dead session.
const AUTH_ENDPOINTS = ['/auth/login', '/auth/register', '/auth/reset-password', '/auth/forgot-password'];

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isCancel(error)) return Promise.reject(error);

    const status = error.response?.status ?? 0;
    const body = error.response?.data;
    let message = body?.message;
    if (!message) {
      if (!error.response) message = "Can't reach the server. Check your connection and try again.";
      else if (status >= 500) message = 'Something went wrong on our side. Please try again.';
      else message = 'Something went wrong. Please try again.';
    }

    const url = error.config?.url ?? '';
    if (status === 401 && getToken() && !AUTH_ENDPOINTS.some((path) => url.startsWith(path))) {
      onUnauthorized?.();
    }

    return Promise.reject(new ApiError(message, { status, fieldErrors: body?.fieldErrors ?? {}, cause: error }));
  }
);

/** Unwraps the { success, data } envelope. */
export async function request(config) {
  const res = await api.request(config);
  return res.data?.data;
}

export default api;
