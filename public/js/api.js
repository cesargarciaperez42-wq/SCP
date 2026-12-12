/**
 * Cliente HTTP JSON hacia el servidor Node.js/Express (SRS §3.1.3).
 */
export async function apiRequest(url, options = {}) {
  const config = {
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  };

  if (config.body && typeof config.body !== 'string') {
    config.body = JSON.stringify(config.body);
  }

  const res = await fetch(url, config);
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    const err = new Error((data && data.error) || 'Error en la comunicación con el servidor');
    err.status = res.status;
    err.fields = data && data.fields;
    err.code = data && data.code;
    throw err;
  }

  return data;
}
