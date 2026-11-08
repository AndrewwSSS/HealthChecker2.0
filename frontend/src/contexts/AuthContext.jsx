import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authApi } from '../api/auth';
import { sanitizeFormData } from '../utils/sanitize';

const AuthContext = createContext(null);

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
    const safe = sanitizeFormData({ username, password });
    const { data } = await authApi.login(safe.username, safe.password);
    window.__accessToken = data.access;
    localStorage.setItem('refreshToken', data.refresh);
    try {
      const meRes = await authApi.getMe();
      setUser(meRes.data);
    } catch {
      setUser({ username });
    }
  };

  const register = async (formData) => {
    const safe = sanitizeFormData(formData);
    await authApi.register(safe);
  };

  const updateMe = async (formData) => {
    const safe = sanitizeFormData(formData);
    const { data } = await authApi.updateMe(safe);
    setUser((prev) => ({ ...prev, ...data }));
    return data;
  };

  const changePassword = async (formData) => {
    const safe = sanitizeFormData(formData);
    return authApi.changePassword(safe);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, login, logout, register, updateMe, changePassword }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
