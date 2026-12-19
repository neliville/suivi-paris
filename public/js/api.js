// Client de l'API locale : une seule fonction, des erreurs lisibles.
export class ApiError extends Error {
  constructor(message, status, issues = []) {
    super(message);
    this.status = status;
    this.issues = issues;
  }
}

async function request(method, url, body) {
  let res;
  try {
    res = await fetch(url, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Le serveur local ne répond pas. Lance « npm start » puis recharge la page.', 0);
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error || `Erreur ${res.status}`, res.status, data.issues);
  return data;
}

export const api = {
  stats: () => request('GET', '/api/stats'),
  tickets: (status) => request('GET', `/api/tickets${status ? `?status=${status}` : ''}`),
  ticket: (id) => request('GET', `/api/tickets/${id}`),
  createTicket: (t) => request('POST', '/api/tickets', t),
  updateTicket: (id, t) => request('PUT', `/api/tickets/${id}`, t),
  deleteTicket: (id) => request('DELETE', `/api/tickets/${id}`),
  checkTicket: (t) => request('POST', '/api/tickets/check', t),
  settings: () => request('GET', '/api/settings'),
  saveSettings: (s) => request('PUT', '/api/settings', s),
  health: () => request('GET', '/api/health'),
  importScreenshot: (image) => request('POST', '/api/import/screenshot', { image }),
};
