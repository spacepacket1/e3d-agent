#!/usr/bin/env node
'use strict';
require.extensions['.ts'] = require.extensions['.js'];

const { getRuntimeConfig } = require('../src/config.ts');
const { Pod2VidClient } = require('../src/pod2vid/pod2vid-client.ts');
const { buildPod2VidJobRequest } = require('../src/cli.ts');

(async () => {
  const config = getRuntimeConfig();
  const webhookUrl = process.env.POD2VID_WEBHOOK_URL;
  const transcript = process.env.POD2VID_TRANSCRIPT_FILE;
  if (!config.pod2vidCreditKey) throw new Error('Missing E3D_POD2VID_CREDIT_KEY.');
  if (!webhookUrl) throw new Error('Set POD2VID_WEBHOOK_URL=https://agent.example.com/hooks/pod2vid');
  if (!transcript) throw new Error('Set POD2VID_TRANSCRIPT_FILE=./script.txt');

  const client = new Pod2VidClient({
    baseUrl: config.pod2vidBaseUrl,
    creditKey: config.pod2vidCreditKey,
  });

  const created = await client.createJob(buildPod2VidJobRequest({
    transcript,
    preset: process.env.POD2VID_PRESET || 'transcript_short',
    webhook: webhookUrl,
  }));

  console.log(JSON.stringify({
    submitted: created,
    webhookUrl,
    note: 'The hosted service will call the webhook when the job completes or fails.',
  }, null, 2));
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
