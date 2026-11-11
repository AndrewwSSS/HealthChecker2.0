import { useState, useEffect, useCallback } from 'react';
import { authApi } from '../api/auth';
import { refreshAccessToken } from '../api/client';
import { sanitizeFormData, sanitizeString } from '../utils/sanitize';
import { AuthContext } from './auth';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Forgets the session in this tab only.
  const clearSession = useCallback(() => {
    window.__accessToken = null;
    setUser(null);
  }, []);

  // "Log out": ends the session on the server, which also deletes the refresh
  // token cookie. This tab is cleared even if that request fails.
  const logout = useCallback(() => {
    authApi.logout().catch(() => {});
    clearSession();
  }, [clearSession]);

  // The API client ends the session when a refresh fails (it was already rejected).
  useEffect(() => {
    window.addEventListener('auth:logout', clearSession);
    return () => window.removeEventListener('auth:logout', clearSession);
  }, [clearSession]);

  // Restore session on mount
  useEffect(() => {
    const restore = async () => {
      // Older versions kept the refresh token here; it's in a cookie now.
      try { localStorage.removeItem('refreshToken'); } catch { /* storage blocked */ }
      try {
        await refreshAccessToken();
        const meRes = await authApi.getMe();
        setUser(meRes.data);
      } catch {
        // No cookie, or the session has ended: show the login page.
        window.__accessToken = null;
      } finally {
        setLoading(false);
      }
    };
    restore();
  }, []);

  const login = async (username, password) => {
    // Passwords are sent exactly as typed: cleaning would change them (see docs/architecture.md).
    const { data } = await authApi.login(sanitizeString(username), password);
    window.__accessToken = data.access;
    try {
      const meRes = await authApi.getMe();
      setUser(meRes.data);
    } catch {
      setUser({ username });
    }
  };

  const register = async ({ password, ...rest }) => {
    await authApi.register({ ...sanitizeFormData(rest), password });
  };

  const updateMe = async (formData) => {
    const safe = sanitizeFormData(formData);
    const { data } = await authApi.updateMe(safe);
    setUser((prev) => ({ ...prev, ...data }));
    return data;
  };

  // Only passwords here, so nothing is cleaned. The server ends every other
  // session and returns a new access token for this one.
  const changePassword = async ({ current_password, new_password }) => {
    const { data } = await authApi.changePassword({ current_password, new_password });
    if (data?.access) window.__accessToken = data.access;
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, login, logout, register, updateMe, changePassword }}
    >
      {children}
    </AuthContext.Provider>
  );
}
