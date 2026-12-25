import React, { createContext, useState, useContext, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const getRoleRedirectPath = (role) => {
  if (!role) return '/home';
  const normalized = role.toLowerCase().replace(/[_\s]/g, '');
  if (normalized === 'admin' || normalized === 'superadmin') {
    return '/admin';
  }
  if (normalized === 'complaintmoderator') {
    return '/moderator';
  }
  if (normalized === 'gymowner') {
    return '/gym-owner';
  }
  if (normalized === 'fitnessinstructor') {
    return '/fitness-instructor';
  }
  if (normalized === 'gymtrainer') {
    return '/gym-trainer';
  }
  if (normalized === 'storemanager') {
    return '/store-manager';
  }
  return '/home'; // Standard user redirects to Homepage feed
};

const readInitialUser = () => {
  const token = localStorage.getItem('gymsync_token');
  const role = localStorage.getItem('gymsync_role');
  const name = localStorage.getItem('gymsync_user_name');
  const userInfoStr = localStorage.getItem('userInfo');

  if (userInfoStr && userInfoStr !== 'undefined' && userInfoStr !== 'null') {
    try {
      return JSON.parse(userInfoStr);
    } catch {
      // fall through
    }
  }
  if (token && role && role !== 'guest') {
    return { name, role, token };
  }
  if (role === 'guest') {
    return { name: name || 'Guest User', role: 'guest', isGuest: true };
  }
  return null;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(readInitialUser);
  const [loading, setLoading] = useState(false);

  const logout = () => {
    localStorage.removeItem('userInfo');
    localStorage.removeItem('gymsync_token');
    localStorage.removeItem('gymsync_role');
    localStorage.removeItem('gymsync_user_name');
    localStorage.removeItem('gymsync_subscribed');
    setUser(null);
  };

  useEffect(() => {
    // Axios response interceptor for expired tokens
    const interceptor = axios.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response && error.response.status === 401 && error.response.data?.message?.toLowerCase().includes('token')) {
          logout();
          toast.error("Your session has expired. Please log in again.");
          if (window.location.pathname !== '/' && window.location.pathname !== '/login') {
            window.location.href = '/';
          }
        }
        return Promise.reject(error);
      }
    );

    // Check if user is logged in via token or localStorage metadata
    const token = localStorage.getItem('gymsync_token');
    const role = localStorage.getItem('gymsync_role');
    const name = localStorage.getItem('gymsync_user_name');
    const userInfoStr = localStorage.getItem('userInfo');

    if (userInfoStr && userInfoStr !== 'undefined' && userInfoStr !== 'null') {
      try {
        setUser(JSON.parse(userInfoStr));
      } catch (e) {
        if (token && role && role !== 'guest') {
          setUser({ name, role, token });
        } else if (role === 'guest') {
          setUser({ name: name || 'Guest User', role: 'guest', isGuest: true });
        } else {
          setUser(null);
        }
      }
    } else if (token && role && role !== 'guest') {
      setUser({ name, role, token });
    } else if (role === 'guest') {
      setUser({ name: name || 'Guest User', role: 'guest', isGuest: true });
    } else {
      setUser(null);
    }

    // Authoritative session verification against backend
    if (token) {
      axios.get('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` }
      }).then(({ data }) => {
        const validatedUser = {
          ...data,
          token
        };
        setUser(validatedUser);
        localStorage.setItem('userInfo', JSON.stringify(validatedUser));
        localStorage.setItem('gymsync_role', data.role || 'User');
        localStorage.setItem('gymsync_user_name', data.name || 'User');
      }).catch((err) => {
        if (err.response?.status === 401 || err.response?.status === 404) {
          localStorage.removeItem('userInfo');
          localStorage.removeItem('gymsync_token');
          localStorage.removeItem('gymsync_role');
          localStorage.removeItem('gymsync_user_name');
          setUser(null);
        }
      });
    }

    setLoading(false);

    return () => {
      axios.interceptors.response.eject(interceptor);
    };
  }, []);

  const login = async (email, password) => {
    try {
      const config = { headers: { 'Content-Type': 'application/json' } };
      const { data } = await axios.post('/api/auth/login', { email, password }, config);

      setUser(data);
      localStorage.setItem('userInfo', JSON.stringify(data));
      localStorage.setItem('gymsync_token', data.token);
      localStorage.setItem('gymsync_role', data.role || 'User');
      localStorage.setItem('gymsync_user_name', data.name || 'User');

      return { success: true, user: data, redirectPath: getRoleRedirectPath(data.role) };
    } catch (error) {
      return { success: false, message: error.response?.data?.message || 'Login failed' };
    }
  };

  const register = async (name, email, password, role) => {
    try {
      const config = { headers: { 'Content-Type': 'application/json' } };
      const { data } = await axios.post('/api/auth/register', { name, email, password, role }, config);

      setUser(data);
      localStorage.setItem('userInfo', JSON.stringify(data));
      localStorage.setItem('gymsync_token', data.token);
      localStorage.setItem('gymsync_role', data.role || 'User');
      localStorage.setItem('gymsync_user_name', data.name || 'User');

      return { success: true, user: data, redirectPath: getRoleRedirectPath(data.role) };
    } catch (error) {
      return { success: false, message: error.response?.data?.message || 'Registration failed' };
    }
  };

  const acceptDisclaimer = async (version = '1.0') => {
    try {
      const currentToken = token || localStorage.getItem('gymsync_token');
      const { data } = await axios.post('/api/users/accept-disclaimer', { version }, {
        headers: { Authorization: `Bearer ${currentToken}` }
      });
      const updatedUser = {
        ...(user || {}),
        disclaimerAcceptedAt: data.disclaimerAcceptedAt,
        disclaimerVersion: data.disclaimerVersion
      };
      setUser(updatedUser);
      localStorage.setItem('userInfo', JSON.stringify(updatedUser));
      return { success: true, data };
    } catch (err) {
      console.error('acceptDisclaimer error:', err);
      return { success: false, message: err.response?.data?.message || 'Failed to accept disclaimer' };
    }
  };

  const token = user?.token || localStorage.getItem('gymsync_token') || '';
  const userName = user?.name || '';
  const userRole = user?.role || localStorage.getItem('gymsync_role') || 'User';
  const userId = user?._id || user?.id || '';
  const isGuest = userRole.toLowerCase() === 'guest' && !token;
  const isAuthenticated = Boolean((user && (user.token || localStorage.getItem('gymsync_token'))) || isGuest);

  return (
    <AuthContext.Provider value={{
      user,
      token,
      userName,
      userRole,
      userId,
      isGuest,
      isAuthenticated,
      login,
      register,
      acceptDisclaimer,
      logout,
      loading,
      getRoleRedirectPath
    }}>
      {children}
    </AuthContext.Provider>
  );
};
