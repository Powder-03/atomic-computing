const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/+$/, '');
const TOKEN_KEY = 'flowboard_token';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

function extractErrorMessage(payload, fallback) {
  if (!payload) return fallback;
  if (typeof payload.detail === 'string') return payload.detail;
  if (Array.isArray(payload.detail) && payload.detail.length > 0) {
    return payload.detail.map((item) => item.msg || JSON.stringify(item)).join(', ');
  }
  return fallback;
}

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 204) {
    return null;
  }

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json();
  }

  if (!response.ok) {
    throw new ApiError(
      extractErrorMessage(data, `Request failed (${response.status})`),
      response.status,
    );
  }
  return data;
}

export const authApi = {
  register: (payload) =>
    request('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) =>
    request('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  me: () => request('/api/auth/me'),
};

export const boardsApi = {
  list: () => request('/api/boards'),
  create: (title) => request('/api/boards', { method: 'POST', body: JSON.stringify({ title }) }),
  get: (boardId) => request(`/api/boards/${boardId}`),
  rename: (boardId, title) =>
    request(`/api/boards/${boardId}`, { method: 'PATCH', body: JSON.stringify({ title }) }),
  remove: (boardId) => request(`/api/boards/${boardId}`, { method: 'DELETE' }),
  listMembers: (boardId) => request(`/api/boards/${boardId}/members`),
  addMember: (boardId, payload) =>
    request(`/api/boards/${boardId}/members`, { method: 'POST', body: JSON.stringify(payload) }),
  updateMemberRole: (boardId, userId, role) =>
    request(`/api/boards/${boardId}/members/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),
  removeMember: (boardId, userId) =>
    request(`/api/boards/${boardId}/members/${userId}`, { method: 'DELETE' }),
  getSummary: (boardId) => request(`/api/boards/${boardId}/summary`),
  generateSummary: (boardId) =>
    request(`/api/boards/${boardId}/summary`, { method: 'POST' }),
};

export const listsApi = {
  create: (boardId, title) =>
    request(`/api/boards/${boardId}/lists`, { method: 'POST', body: JSON.stringify({ title }) }),
  rename: (listId, title) =>
    request(`/api/lists/${listId}`, { method: 'PATCH', body: JSON.stringify({ title }) }),
  move: (listId, position) =>
    request(`/api/lists/${listId}/move`, { method: 'PATCH', body: JSON.stringify({ position }) }),
  remove: (listId) => request(`/api/lists/${listId}`, { method: 'DELETE' }),
};

export const cardsApi = {
  create: (listId, payload) =>
    request(`/api/lists/${listId}/cards`, { method: 'POST', body: JSON.stringify(payload) }),
  update: (cardId, payload) =>
    request(`/api/cards/${cardId}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  move: (cardId, targetListId, position) =>
    request(`/api/cards/${cardId}/move`, {
      method: 'PATCH',
      body: JSON.stringify({ target_list_id: targetListId, position }),
    }),
  remove: (cardId) => request(`/api/cards/${cardId}`, { method: 'DELETE' }),
};
