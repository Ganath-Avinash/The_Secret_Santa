// Single place the UI talks to the backend. Always same-origin, cookies included.
export class ApiError extends Error {
  constructor(status, code, fields, data) {
    super(code || `HTTP ${status}`);
    this.status = status;
    this.code = code;
    this.fields = fields;
    this.data = data;
  }
}

export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'same-origin',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error, data.fields, data);
  return data;
}
