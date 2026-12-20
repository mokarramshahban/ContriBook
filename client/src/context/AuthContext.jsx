import { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest, getToken, pingHealth, setToken } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [wakingUp, setWakingUp] = useState(false);

  useEffect(() => {
    let active = true;
    const wakeTimer = setTimeout(() => {
      if (active) setWakingUp(true);
    }, 1200);

    async function init() {
      try {
        await pingHealth();
        if (active) setWakingUp(false);

        if (getToken()) {
          const data = await apiRequest('/api/auth/me');
          if (active) setUser(data.user);
        }
      } catch {
        setToken(null);
        if (active) setUser(null);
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
    setUser(data.user);
    return data.user;
  }

  async function register(name, email, password) {
    const data = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }

  async function changePassword(currentPassword, newPassword) {
    const data = await apiRequest('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    setUser(data.user);
    return data.user;
  }

  async function updateProfile(name, email) {
    const data = await apiRequest('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify({ name, email }),
    });
    setUser(data.user);
    return data.user;
  }

  async function generateRecoveryKey() {
    const data = await apiRequest('/api/auth/recovery-key', {
      method: 'POST',
    });
    setUser(data.user);
    return data.recoveryKey;
  }

  function logout() {
    setToken(null);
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
