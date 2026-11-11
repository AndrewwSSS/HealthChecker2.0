import { useState, useEffect, useCallback } from 'react';
import { authApi } from '../api/auth';
import { refreshAccessToken } from '../api/client';
import { sanitizeFormData, sanitizeString } from '../utils/sanitize';
import { AuthContext } from './auth';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Forgets the session in this browser only.
  const clearSession = useCallback(() => {
    window.__accessToken = null;
    localStorage.removeItem('refreshToken');
    setUser(null);
  }, []);

  // "Log out": also ends the session on the server, so a copied refresh token
  // stops working. The browser is cleared even if that request fails.
  const logout = useCallback(() => {
    const refreshToken = localStorage.getItem('refreshToken');
    if (refreshToken) authApi.logout(refreshToken).catch(() => {});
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
      if (!localStorage.getItem('refreshToken')) {
        setLoading(false);
        return;
      }
      try {
        await refreshAccessToken();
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
