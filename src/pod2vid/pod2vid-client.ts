'use strict';

const { requestJson, bearer, optionalBearer, joinUrl } = require('../http.ts');

function requestPod2VidJson(url, options) {
  return requestJson(url, options).catch((err) => {
    throw upgradePod2VidError(err);
  });
}

class Pod2VidClient {
  constructor({ baseUrl, token, creditKey } = {}) {
    this.baseUrl = String(baseUrl || 'https://cast.e3d.ai').replace(/\/+$/, '');
    this.token = token || '';
    this.creditKey = creditKey || '';
  }

  capabilities() {
    return requestPod2VidJson(joinUrl(this.baseUrl, '/api/cast/capabilities'), {
      method: 'GET',
      headers: optionalBearer(this.creditKey || this.token),
    });
  }

  quoteJob(payload) {
    return requestPod2VidJson(joinUrl(this.baseUrl, '/api/cast/jobs/quote'), {
      method: 'POST',
      headers: optionalBearer(this.creditKey || this.token),
      body: JSON.stringify(payload || {}),
    });
  }

  createJob(payload, { idempotencyKey } = {}) {
    return requestPod2VidJson(joinUrl(this.baseUrl, '/api/cast/jobs'), {
      method: 'POST',
      headers: {
        ...bearer(this.creditKey),
        ...(idempotencyKey ? { 'idempotency-key': idempotencyKey } : {}),
      },
      body: JSON.stringify(payload || {}),
    });
  }

  getJob(jobId) {
    return requestPod2VidJson(joinUrl(this.baseUrl, `/api/cast/jobs/${encodeURIComponent(jobId)}`), {
      method: 'GET',
      headers: optionalBearer(this.creditKey || this.token),
    });
  }

  listArtifacts(jobId) {
    return requestPod2VidJson(joinUrl(this.baseUrl, `/api/cast/jobs/${encodeURIComponent(jobId)}/artifacts`), {
      method: 'GET',
      headers: optionalBearer(this.creditKey || this.token),
    });
  }

  reviseJob(jobId, payload, { idempotencyKey } = {}) {
    return requestPod2VidJson(joinUrl(this.baseUrl, `/api/cast/jobs/${encodeURIComponent(jobId)}/revise`), {
      method: 'POST',
      headers: {
        ...bearer(this.creditKey),
        ...(idempotencyKey ? { 'idempotency-key': idempotencyKey } : {}),
      },
      body: JSON.stringify(payload || {}),
    });
  }

  archiveJob(jobId, payload) {
    return requestPod2VidJson(joinUrl(this.baseUrl, `/api/cast/jobs/${encodeURIComponent(jobId)}/archive-ipfs`), {
      method: 'POST',
      headers: bearer(this.creditKey),
      body: JSON.stringify(payload || {}),
    });
  }

  async downloadArtifact(jobId, artifactId) {
    const auth = this.creditKey || this.token;
    const res = await fetch(joinUrl(this.baseUrl, `/api/cast/jobs/${encodeURIComponent(jobId)}/artifacts/${encodeURIComponent(artifactId)}`), {
      method: 'GET',
      headers: optionalBearer(auth),
    });
    if (!res.ok) {
      const text = await res.text();
      let body = {};
      try {
        body = text ? JSON.parse(text) : {};
      } catch {
        body = { message: text };
      }
      const err = new Error(body.message || `HTTP ${res.status}`);
      err.status = res.status;
      err.code = body.code || body.error || body.reason;
      err.body = body;
      throw upgradePod2VidError(err);
    }
    const arrayBuffer = await res.arrayBuffer();
    return Buffer.from(arrayBuffer);
  }
}

function upgradePod2VidError(err) {
  if (!err || err.status !== 402 || !err.body || typeof err.body !== 'object') return err;
  const upgraded = new Error(err.body.message || 'Insufficient Pod2Vid credits');
  upgraded.status = err.status;
  upgraded.code = err.code || 'INSUFFICIENT_CREDITS';
  upgraded.body = err.body;
  upgraded.upgradePath = err.body.upgradePath || 'e3d-agent pod2vid buy-credits --amount 1000';
  upgraded.getE3DUrl = err.body.getE3DUrl || 'https://e3d.ai/token';
  return upgraded;
}

module.exports = { Pod2VidClient, upgradePod2VidError };
