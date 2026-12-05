/* Shared API client for the Multitalent website */
(function () {
  'use strict';

  const TOKEN_KEY = 'mtjs_admin_token';

  class ApiError extends Error {
    constructor(message, status, data) {
      super(message);
      this.name = 'ApiError';
      this.status = status;
      this.data = data || {};
      this.errors = (data && data.errors) || null;
    }
  }

  function getToken() {
    try {
      return localStorage.getItem(TOKEN_KEY) || '';
    } catch {
      return '';
    }
  }

  function setToken(token) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      else localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* storage may be unavailable */
    }
  }

  async function request(path, options = {}) {
    const { method = 'GET', body, auth = false } = options;
    const headers = { Accept: 'application/json' };

    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (auth) {
      const token = getToken();
      if (token) headers.Authorization = `Bearer ${token}`;
    }

    let response;
    try {
      response = await fetch(`/api${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body)
      });
    } catch {
      throw new ApiError(
        'Could not reach the school server. Please check your connection and try again.',
        0
      );
    }

    let data = {};
    try {
      data = await response.json();
    } catch {
      /* empty or non-JSON response */
    }

    if (!response.ok) {
      throw new ApiError(data.message || 'Something went wrong. Please try again.', response.status, data);
    }
    return data;
  }

  window.API = {
    get: (path, auth = false) => request(path, { auth }),
    post: (path, body, auth = false) => request(path, { method: 'POST', body, auth }),
    put: (path, body, auth = false) => request(path, { method: 'PUT', body, auth }),
    patch: (path, body, auth = false) => request(path, { method: 'PATCH', body, auth }),
    del: (path, auth = false) => request(path, { method: 'DELETE', auth }),
    login: (username, password) =>
      request('/auth/login', { method: 'POST', body: { username, password } }),
    me: () => request('/auth/me', { auth: true }),
    getToken,
    setToken,
    clearToken: () => setToken(''),
    isSignedIn: () => Boolean(getToken()),
    ApiError
  };
})();
