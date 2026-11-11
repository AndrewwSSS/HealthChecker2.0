import { useState, useEffect, useCallback } from 'react';
import { authApi } from '../api/auth';
import { sanitizeFormData, sanitizeString } from '../utils/sanitize';
import { AuthContext } from './auth';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    window.__accessToken = null;
    localStorage.removeItem('refreshToken');
    setUser(null);
  }, []);

  // Listen for forced logout from API interceptor
  useEffect(() => {
    window.addEventListener('auth:logout', logout);
    return () => window.removeEventListener('auth:logout', logout);
  }, [logout]);

  // Restore session on mount
  useEffect(() => {
    const restore = async () => {
      const refreshToken = localStorage.getItem('refreshToken');
      if (!refreshToken) {
        setLoading(false);
        return;
      }
      try {
        const { data } = await authApi.refresh(refreshToken);
        window.__accessToken = data.access;
        if (data.refresh) localStorage.setItem('refreshToken', data.refresh);
        const meRes = await authApi.getMe();
        setUser(meRes.data);
      } catch {
        localStorage.removeItem('refreshToken');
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
    localStorage.setItem('refreshToken', data.refresh);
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

  // Only passwords here, so nothing is cleaned.
  const changePassword = async ({ current_password, new_password }) =>
    authApi.changePassword({ current_password, new_password });

  return (
    <AuthContext.Provider
      value={{ user, loading, login, logout, register, updateMe, changePassword }}
    >
      {children}
    </AuthContext.Provider>
  );
}
