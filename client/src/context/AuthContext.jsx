import { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest, getToken, pingHealth, setToken } from '../api/client';

const AuthContext = createContext(null);
const USER_CACHE_KEY = 'contribook_user';

function readCachedUser() {
  try {
    if (!getToken()) return null;
    const raw = localStorage.getItem(USER_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeCachedUser(user) {
  if (user) {
    localStorage.setItem(USER_CACHE_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(USER_CACHE_KEY);
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => readCachedUser());
  const [loading, setLoading] = useState(() => Boolean(getToken()) && !readCachedUser());
  const [wakingUp, setWakingUp] = useState(false);

  useEffect(() => {
    let active = true;
    const wakeTimer = setTimeout(() => {
      if (active) setWakingUp(true);
    }, 1500);

    async function init() {
      try {
        if (getToken()) {
          const data = await apiRequest('/api/auth/me');
          if (active) {
            setUser(data.user);
            writeCachedUser(data.user);
          }
        } else {
          await pingHealth();
        }
      } catch (err) {
        if (err?.status === 401) {
          setToken(null);
          writeCachedUser(null);
          if (active) setUser(null);
        }
      } finally {
        clearTimeout(wakeTimer);
        if (active) {
          setWakingUp(false);
          setLoading(false);
        }
      }
    }

    init();
    return () => {
      active = false;
      clearTimeout(wakeTimer);
    };
  }, []);

  async function login(email, password) {
    const data = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setToken(data.token);
    writeCachedUser(data.user);
    setUser(data.user);
    return data.user;
  }

  async function register(name, email, password) {
    const data = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
    if (data.pendingApproval) {
      return data;
    }
    setToken(data.token);
    writeCachedUser(data.user);
    setUser(data.user);
    return data;
  }

  async function changePassword(currentPassword, newPassword) {
    const data = await apiRequest('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    writeCachedUser(data.user);
    setUser(data.user);
    return data.user;
  }

  async function updateProfile(name, email) {
    const data = await apiRequest('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify({ name, email }),
    });
    writeCachedUser(data.user);
    setUser(data.user);
    return data.user;
  }

  async function generateRecoveryKey() {
    const data = await apiRequest('/api/auth/recovery-key', {
      method: 'POST',
    });
    writeCachedUser(data.user);
    setUser(data.user);
    return data.recoveryKey;
  }

  function logout() {
    setToken(null);
    writeCachedUser(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        wakingUp,
        login,
        register,
        changePassword,
        updateProfile,
        generateRecoveryKey,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
