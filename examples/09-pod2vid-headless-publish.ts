#!/usr/bin/env node
'use strict';
require.extensions['.ts'] = require.extensions['.js'];

const { bearer, joinUrl } = require('../src/http.ts');
const { getRuntimeConfig } = require('../src/config.ts');
const { Pod2VidClient } = require('../src/pod2vid/pod2vid-client.ts');
const { buildPod2VidJobRequest, waitForPod2VidJob } = require('../src/cli.ts');

(async () => {
  const config = getRuntimeConfig();
  if (!config.pod2vidCreditKey) throw new Error('Missing E3D_POD2VID_CREDIT_KEY.');

  const transcript = process.env.POD2VID_TRANSCRIPT_FILE;
  if (!transcript) throw new Error('Set POD2VID_TRANSCRIPT_FILE=./script.txt');

  const client = new Pod2VidClient({
    baseUrl: config.pod2vidBaseUrl,
    creditKey: config.pod2vidCreditKey,
    token: config.agentServiceToken,
  });

  const created = await client.createJob(buildPod2VidJobRequest({
    transcript,
    preset: process.env.POD2VID_PRESET || 'youtube',
  }));
  const final = await waitForPod2VidJob(client, created.jobId, { 'poll-ms': 1000, 'timeout-ms': 120000 });

  if (process.env.POD2VID_PUBLISH !== 'true') {
    console.log(JSON.stringify({
      submitted: created,
      final,
      publishSkipped: true,
      note: 'Set POD2VID_PUBLISH=true and explicit publish credentials before calling /publish.',
    }, null, 2));
    return;
  }

  const res = await fetch(joinUrl(config.pod2vidBaseUrl, `/api/cast/jobs/${created.jobId}/publish`), {
    method: 'POST',
    headers: {
      ...bearer(config.pod2vidCreditKey),
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      platform: process.env.POD2VID_PUBLISH_PLATFORM || 'youtube',
      credentialsRef: process.env.POD2VID_PUBLISH_CREDENTIALS_REF,
    }),
  });
  console.log(JSON.stringify({
    submitted: created,
    final,
    publishStatus: res.status,
    publishBody: await res.text(),
  }, null, 2));
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
