import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

// Attach access token to every request
api.interceptors.request.use((config) => {
  const token = window.__accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Each refresh token works once (the server blacklists it after use), so two
// refreshes must never send the same token:
// - in this tab, everyone shares one request;
// - across tabs, a browser lock makes them take turns, and each reads the token
//   the previous one saved.
let refreshPromise = null;

async function refreshOnce() {
  const refreshToken = localStorage.getItem('refreshToken');
  if (!refreshToken) throw new Error('No session');
  const { data } = await axios.post(`${BASE_URL}/api/v1/token/refresh/`, { refresh: refreshToken });
  window.__accessToken = data.access;
  // Refresh tokens rotate: keep the new one, the old one no longer works.
  if (data.refresh) localStorage.setItem('refreshToken', data.refresh);
  return data.access;
}

/**
 * Gets a new access token with the stored refresh token and saves both.
 * Returns the access token; throws if there is no session or it has ended.
 */
export function refreshAccessToken() {
  if (!refreshPromise) {
    const run = navigator.locks
      ? navigator.locks.request('auth-token-refresh', refreshOnce)
      : refreshOnce(); // very old browsers: no lock between tabs
    refreshPromise = run.finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

// On 401, refresh once and repeat the request. Requests that fail at the same
// time all wait for the same refresh (see refreshAccessToken).
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (
      error.response?.status !== 401 ||
      !originalRequest ||
      originalRequest._retry ||
      originalRequest.url.includes('/token/')
    ) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;
    try {
      const access = await refreshAccessToken();
      originalRequest.headers.Authorization = `Bearer ${access}`;
      return api(originalRequest);
    } catch (refreshError) {
      localStorage.removeItem('refreshToken');
      window.__accessToken = null;
      window.dispatchEvent(new Event('auth:logout'));
      return Promise.reject(refreshError);
    }
  }
);

export default api;
