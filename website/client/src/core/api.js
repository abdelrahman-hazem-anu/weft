// One small door to the server. Every page goes through here, so errors always look the same.
import { incoming, outgoing } from './pictures.js';
import { send } from './send.js';

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error || 'Something went wrong. Please try again.');
    this.status = status; this.fields = body?.fields || {}; this.body = body || {};
  }
}

export async function api(path, { method = 'GET', body, signal, file } = {}) {
  const init = { method, signal, credentials: 'same-origin', headers: {} };
  if (file) { init.body = file; init.headers['Content-Type'] = file.type || 'application/octet-stream'; }
  else if (body !== undefined) { init.body = JSON.stringify(body, outgoing); init.headers['Content-Type'] = 'application/json'; }
  let res;
  try { res = await send(path, init); }
  catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new ApiError(0, { error: 'The shop cannot be reached right now. Check your connection and try again.' });
  }
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text, incoming) : null; } catch { /* not JSON: handled below */ }
  if (!res.ok || data === null) throw new ApiError(res.status, data || { error: 'The shop did not answer properly. Please try again in a moment.' });
  return data;
}
export const get = (path, signal) => api(path, { signal });
export const post = (path, body = {}) => api(path, { method: 'POST', body });
export const put = (path, body = {}) => api(path, { method: 'PUT', body });
export const del = path => api(path, { method: 'DELETE' });
export const upload = (path, file) => api(path, { method: 'POST', file });

/** {a: 1, b: ''} -> "?a=1" (empty values are left out). */
export function qs(params) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '' || v === false || (Array.isArray(v) && !v.length)) continue;
    p.set(k, v === true ? '1' : Array.isArray(v) ? v.join(',') : v);
  }
  const s = p.toString();
  return s ? '?' + s : '';
}
