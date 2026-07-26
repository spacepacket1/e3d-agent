'use strict';

async function requestJson(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  const body = text ? JSON.parse(text) : {};
  if (!res.ok) {
    const err = new Error(body.message || `HTTP ${res.status}`);
    err.status = res.status;
    err.code = body.code || body.error || body.reason;
    err.body = body;
    throw err;
  }
  return body;
}

function bearer(token) {
  if (!token) throw new Error('Missing bearer token');
  return { authorization: `Bearer ${token}` };
}

function optionalBearer(token) {
  return token ? bearer(token) : {};
}

function joinUrl(baseUrl, path) {
  const base = String(baseUrl || '').replace(/\/+$/, '');
  const suffix = String(path || '').replace(/^\/+/, '');
  return `${base}/${suffix}`;
}

function e3dApiUrl(baseUrl, apiPath) {
  const base = String(baseUrl || '').replace(/\/+$/, '');
  const path = String(apiPath || '').replace(/^\/+/, '');
  return joinUrl(base, path.startsWith('api/') ? path : `api/${path}`);
}

module.exports = { requestJson, bearer, optionalBearer, joinUrl, e3dApiUrl };
