const API_BASE_URL =
  import.meta.env?.VITE_API_BASE_URL || 'http://localhost:5000/api';
const UPLOADS_BASE_URL =
  import.meta.env?.VITE_UPLOADS_BASE_URL || 'http://localhost:5000';

let inMemoryCsrfToken = null;
let onUnauthorizedHandler = null;

export function setCsrfToken(token) {
  inMemoryCsrfToken = token || null;
}

export function setUnauthorizedHandler(handler) {
  onUnauthorizedHandler = handler;
}

export function getCsrfTokenFromCookie() {
  if (typeof document === 'undefined') return null;
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith('rentrelay_csrf='));
  return match ? decodeURIComponent(match.split('=')[1]) : null;
}

export function resolveImageUrl(path) {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
    return path;
  }
  return `${UPLOADS_BASE_URL}${path.startsWith('/') ? '' : '/'}${path}`;
}

export class ApiClientError extends Error {
  constructor(message, status, errors = null) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.errors = errors;
  }
}

async function request(endpoint, options = {}) {
  const {
    method = 'GET',
    body = null,
    isFormData = false,
    skipUnauthorizedEvent = false,
  } = options;

  const headers = {};
  if (!isFormData && body !== null) {
    headers['Content-Type'] = 'application/json';
  }

  const upperMethod = method.toUpperCase();
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(upperMethod)) {
    const csrf = inMemoryCsrfToken || getCsrfTokenFromCookie();
    if (csrf) {
      headers['X-CSRF-Token'] = csrf;
    }
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: upperMethod,
      headers,
      credentials: 'include',
      body: body === null ? undefined : isFormData ? body : JSON.stringify(body),
    });
  } catch (_networkErr) {
    throw new ApiClientError(
      'Unable to reach the RentRelay backend server. Please make sure the server is running.',
      0
    );
  }

  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const payload = isJson ? await response.json() : await response.text();

  if (!response.ok) {
    if (response.status === 401 && !skipUnauthorizedEvent && onUnauthorizedHandler) {
      onUnauthorizedHandler();
    }
    const message =
      (isJson && payload?.message) || `Request failed with status ${response.status}`;
    const errors = isJson ? payload?.errors || null : null;
    throw new ApiClientError(message, response.status, errors);
  }

  if (isJson && payload?.data?.csrfToken) {
    setCsrfToken(payload.data.csrfToken);
  }

  return payload;
}

export const api = {
  get: (endpoint, opts) => request(endpoint, { ...opts, method: 'GET' }),
  post: (endpoint, body, opts) => request(endpoint, { ...opts, method: 'POST', body }),
  put: (endpoint, body, opts) => request(endpoint, { ...opts, method: 'PUT', body }),
  patch: (endpoint, body, opts) => request(endpoint, { ...opts, method: 'PATCH', body }),
  delete: (endpoint, opts) => request(endpoint, { ...opts, method: 'DELETE' }),
  postForm: (endpoint, formData, opts) =>
    request(endpoint, { ...opts, method: 'POST', body: formData, isFormData: true }),
  putForm: (endpoint, formData, opts) =>
    request(endpoint, { ...opts, method: 'PUT', body: formData, isFormData: true }),
  patchForm: (endpoint, formData, opts) =>
    request(endpoint, { ...opts, method: 'PATCH', body: formData, isFormData: true }),

  async downloadCsv(endpoint, filename) {
    let response;
    try {
      response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: 'GET',
        credentials: 'include',
      });
    } catch (_networkErr) {
      throw new ApiClientError('Unable to reach the server to download CSV report.', 0);
    }
    if (!response.ok) {
      if (response.status === 401 && onUnauthorizedHandler) {
        onUnauthorizedHandler();
      }
      throw new ApiClientError('Failed to download CSV report.', response.status);
    }
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename || 'report.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};

export const authApi = {
  register: (data) => api.post('/auth/register', data, { skipUnauthorizedEvent: true }),
  login: (data) => api.post('/auth/login', data, { skipUnauthorizedEvent: true }),
  logout: () => api.post('/auth/logout', {}),
  getMe: () => api.get('/auth/me', { skipUnauthorizedEvent: true }),
  changePassword: (data) => api.patch('/auth/change-password', data),
};

export const equipmentApi = {
  list: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '' && val !== 'all') {
        query.set(key, String(val));
      }
    });
    const qs = query.toString();
    return api.get(`/equipment${qs ? `?${qs}` : ''}`);
  },
  listMine: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') {
        query.set(key, String(val));
      }
    });
    const qs = query.toString();
    return api.get(`/equipment/operator/mine${qs ? `?${qs}` : ''}`);
  },
  getById: (id) => api.get(`/equipment/${id}`),
  checkAvailability: (id, startDate, endDate, quantity = 1) =>
    api.get(
      `/equipment/${id}/availability?startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}&quantity=${encodeURIComponent(quantity)}`
    ),
  getCalendar: (id, startDate, endDate) => {
    const query = new URLSearchParams();
    if (startDate) query.set('startDate', startDate);
    if (endDate) query.set('endDate', endDate);
    const qs = query.toString();
    return api.get(`/equipment/${id}/availability/calendar${qs ? `?${qs}` : ''}`);
  },
  create: (formData) => api.postForm('/equipment', formData),
  update: (id, formData) => api.putForm(`/equipment/${id}`, formData),
  clearDamage: (id, data = {}) => api.patch(`/equipment/${id}/clear-damage`, data),
  remove: (id) => api.delete(`/equipment/${id}`),
};

export const accessoryApi = {
  list: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '' && val !== 'all') {
        query.set(key, String(val));
      }
    });
    const qs = query.toString();
    return api.get(`/accessories${qs ? `?${qs}` : ''}`);
  },
};

export const bookingApi = {
  create: (data) => api.post('/bookings', data),
  getMyBookings: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '' && val !== 'all') {
        query.set(key, String(val));
      }
    });
    const qs = query.toString();
    return api.get(`/bookings/my-bookings${qs ? `?${qs}` : ''}`);
  },
  list: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '' && val !== 'all') {
        query.set(key, String(val));
      }
    });
    const qs = query.toString();
    return api.get(`/bookings${qs ? `?${qs}` : ''}`);
  },
  getById: (id) => api.get(`/bookings/${id}`),
  getReceipt: (id) => api.get(`/bookings/${id}/receipt`),
  approve: (id) => api.patch(`/bookings/${id}/approve`, {}),
  reject: (id, reason = '') => api.patch(`/bookings/${id}/reject`, { reason }),
  cancel: (id, reason = '') => api.patch(`/bookings/${id}/cancel`, { reason }),
  complete: (id) => api.patch(`/bookings/${id}/complete`, {}),
};

export const handoverApi = {
  getQr: (bookingId) => api.get(`/handover/qr/${bookingId}`),
  regenerateQr: (bookingId) => api.post(`/handover/qr/${bookingId}/regenerate`, {}),
  verifyQr: (payload) => api.post('/handover/qr/verify', payload),
  scanQr: (payload, isFormData = false) =>
    isFormData
      ? api.postForm('/handover/qr/scan', payload)
      : api.post('/handover/qr/scan', payload),
  scanReturnQr: (payload, isFormData = false) =>
    isFormData
      ? api.postForm('/handover/qr/return-scan', payload)
      : api.post('/handover/qr/return-scan', payload),
  getByBookingId: (bookingId) => api.get(`/handover/${bookingId}`),
};

export const adminApi = {
  getDashboard: () => api.get('/admin/dashboard'),
  listUsers: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '' && val !== 'all') {
        query.set(key, String(val));
      }
    });
    const qs = query.toString();
    return api.get(`/admin/users${qs ? `?${qs}` : ''}`);
  },
  updateUserStatus: (id, accountStatus) =>
    api.patch(`/admin/users/${id}/status`, { accountStatus }),
  approveOperator: (id) => api.patch(`/admin/operators/${id}/approve`, {}),
  listAuditLogs: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') {
        query.set(key, String(val));
      }
    });
    const qs = query.toString();
    return api.get(`/admin/audit-logs${qs ? `?${qs}` : ''}`);
  },
  exportBookingsCsv: () =>
    api.downloadCsv('/admin/reports/bookings.csv', 'rentrelay-bookings-report.csv'),
};

export default api;
