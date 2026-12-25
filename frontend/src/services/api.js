// Core API HTTP wrapper with automatic Authorization Bearer token insertion

const API_BASE = (import.meta.env?.VITE_API_URL || '').replace(/\/+$/, '');

const resolveApiUrl = (url) => {
  if (!API_BASE || /^https?:\/\//i.test(url)) return url;
  if (url.startsWith('/api') || url.startsWith('/uploads')) {
    return `${API_BASE}${url}`;
  }
  return url;
};

export const getStoredToken = () => {
  const direct = localStorage.getItem('gymsync_token');
  if (direct && direct !== 'undefined' && direct !== 'null') return direct;
  const adminToken = localStorage.getItem('gymsync_admin_token');
  if (adminToken && adminToken !== 'undefined' && adminToken !== 'null') return adminToken;
  try {
    const userInfo = JSON.parse(localStorage.getItem('userInfo') || '{}');
    if (userInfo?.token && userInfo.token !== 'undefined' && userInfo.token !== 'null') {
      return userInfo.token;
    }
  } catch {
    // ignore malformed userInfo
  }
  return '';
};

const getAuthHeaders = (isJson = true) => {
  const token = getStoredToken();
  return {
    ...(isJson ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  };
};

export const apiFetch = async (url, options = {}) => {
  const isFormData = options.body instanceof FormData;
  const headers = {
    ...getAuthHeaders(!isFormData),
    ...(options.headers || {})
  };

  const response = await fetch(resolveApiUrl(url), {
    ...options,
    headers
  });

  return response;
};

export const apiJson = async (url, options = {}) => {
  const res = await apiFetch(url, options);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    const err = new Error(errorData.message || errorData.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = errorData;
    throw err;
  }
  return await res.json();
};

export const get = async (endpoint) => {
  const url = endpoint.startsWith('/api') ? endpoint : `/api${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;
  return await apiJson(url, { method: 'GET' });
};

export const post = async (endpoint, data) => {
  const url = endpoint.startsWith('/api') ? endpoint : `/api${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;
  return await apiJson(url, {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const put = async (endpoint, data) => {
  const url = endpoint.startsWith('/api') ? endpoint : `/api${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;
  return await apiJson(url, {
    method: 'PUT',
    body: JSON.stringify(data)
  });
};

export const patch = async (endpoint, data = {}) => {
  const url = endpoint.startsWith('/api') ? endpoint : `/api${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;
  return await apiJson(url, {
    method: 'PATCH',
    body: JSON.stringify(data)
  });
};

export const del = async (endpoint) => {
  const url = endpoint.startsWith('/api') ? endpoint : `/api${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;
  return await apiJson(url, { method: 'DELETE' });
};
