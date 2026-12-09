import { env } from '../../api/config/env.js';

export function createApiClient(getBaseUrl) {
  const resolveBaseUrl = () => {
    const base = typeof getBaseUrl === 'function' ? getBaseUrl() : env.apiBaseUrl;
    return base.replace(/\/+$/, '');
  };

  async function request(endpoint, { method = 'GET', token, body, file } = {}) {
    const headers = {};
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    let requestBody;
    if (file) {
      const formData = new FormData();
      if (body && typeof body === 'object') {
        for (const [key, val] of Object.entries(body)) {
          if (val !== undefined && val !== null) {
            formData.append(key, String(val));
          }
        }
      }
      const blob = new Blob([file.buffer], { type: file.mimetype || 'image/png' });
      formData.append(file.fieldname || 'file', blob, file.originalname || 'upload.png');
      requestBody = formData;
    } else if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      requestBody = JSON.stringify(body);
    }

    const response = await fetch(`${resolveBaseUrl()}${endpoint}`, {
      method,
      headers,
      body: requestBody,
    });

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json')
      ? await response.json().catch(() => null)
      : null;

    if (!response.ok) {
      const error = new Error(data?.message || 'Ocurrió un error al comunicarse con el servidor.');
      error.status = response.status;
      error.data = data;
      throw error;
    }

    return data;
  }

  return { request };
}

export function buildQueryString(params = {}) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      sp.set(k, String(v).trim());
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}
