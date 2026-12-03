import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { TOKEN_STORAGE_KEY } from '../services/api';
import {
  fetchMeRequest,
  loginRequest,
  registerStudentRequest,
} from '../services/authService';

const AuthContext = createContext(null);

/**
 * Provides authenticated user state, studentProfile, and auth actions across the app.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [studentProfile, setStudentProfile] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [isLoading, setIsLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_STORAGE_KEY)));

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setStudentProfile(null);
  }, []);

  const persistSession = useCallback((nextToken, nextUser, nextProfile = null) => {
    localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
    setToken(nextToken);
    setUser(nextUser);
    setStudentProfile(nextProfile);
  }, []);

  const refreshUser = useCallback(async () => {
    const storedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!storedToken) {
      clearSession();
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const data = await fetchMeRequest();
      setToken(storedToken);
      setUser(data.user);
      setStudentProfile(data.studentProfile || null);
    } catch {
      clearSession();
    } finally {
      setIsLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const handleUnauthorized = () => {
      clearSession();
    };
    window.addEventListener('hiretrack:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('hiretrack:unauthorized', handleUnauthorized);
  }, [clearSession]);

  const login = useCallback(
    async (credentials, expectedRole = null) => {
      const data = await loginRequest(credentials);
      if (expectedRole && data.user?.role !== expectedRole) {
        const portalError = new Error(
          expectedRole === 'admin'
            ? 'This account is registered as a Student. Please sign in via Student Login.'
            : 'This account has Administrator privileges. Please sign in via Admin Login.'
        );
        portalError.code = 'ROLE_PORTAL_MISMATCH';
        portalError.actualRole = data.user?.role;
        throw portalError;
      }
      persistSession(data.token, data.user, data.studentProfile || null);
      return data;
    },
    [persistSession]
  );

  const registerStudent = useCallback(
    async (payload) => {
      const data = await registerStudentRequest(payload);
      persistSession(data.token, data.user, data.studentProfile || null);
      return data;
    },
    [persistSession]
  );

  const logout = useCallback(() => {
    clearSession();
  }, [clearSession]);

  const updateProfileSession = useCallback((nextUser, nextStudentProfile) => {
    if (nextUser) {
      setUser(nextUser);
    }
    if (nextStudentProfile !== undefined) {
      setStudentProfile(nextStudentProfile);
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      studentProfile,
      token,
      isAuthenticated: Boolean(user && token),
      isLoading,
      login,
      registerStudent,
      logout,
      refreshUser,
      updateProfileSession,
    }),
    [
      user,
      studentProfile,
      token,
      isLoading,
      login,
      registerStudent,
      logout,
      refreshUser,
      updateProfileSession,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

