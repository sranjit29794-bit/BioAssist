import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import * as authApi from "@/api/auth";
import { clearSession, readSession, writeSession } from "@/lib/session";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const session = readSession();

    if (!session?.token) {
      setLoading(false);
      return undefined;
    }

    setToken(session.token);
    setUser(
      session.user
        ? { ...session.user, role: authApi.normalizeRole(session.user.role) }
        : null
    );

    authApi
      .me()
      .then((freshUser) => {
        if (active) setUser(freshUser);
      })
      .catch(() => {
        if (!active) return;
        clearSession();
        setUser(null);
        setToken(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (credentials) => {
    const session = await authApi.login(credentials);
    writeSession(session);
    setToken(session.token);
    setUser(session.user);
    return session.user;
  }, []);

  const changePassword = useCallback(async (payload) => {
    const session = await authApi.changePassword(payload);
    writeSession(session);
    setToken(session.token);
    setUser(session.user);
    return session.user;
  }, []);

  const completeProfile = useCallback(async (payload) => {
    const session = await authApi.completeProfile(payload);
    writeSession(session);
    setToken(session.token);
    setUser(session.user);
    return session.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      clearSession();
      setUser(null);
      setToken(null);
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      role: user?.role ?? null,
      loading,
      isAuthenticated: Boolean(user),
      login,
      changePassword,
      completeProfile,
      logout,
    }),
    [user, token, loading, login, changePassword, completeProfile, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}