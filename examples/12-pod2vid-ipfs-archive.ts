#!/usr/bin/env node
'use strict';
require.extensions['.ts'] = require.extensions['.js'];

const { getRuntimeConfig } = require('../src/config.ts');
const { Pod2VidClient } = require('../src/pod2vid/pod2vid-client.ts');

(async () => {
  const config = getRuntimeConfig();
  const jobId = process.env.POD2VID_JOB_ID;
  if (!config.pod2vidCreditKey) throw new Error('Missing E3D_POD2VID_CREDIT_KEY.');
  if (!jobId) throw new Error('Set POD2VID_JOB_ID=pod2vid_job_...');

  const client = new Pod2VidClient({
    baseUrl: config.pod2vidBaseUrl,
    creditKey: config.pod2vidCreditKey,
  });

  const archived = await client.archiveJob(jobId, {
    include: ['video', 'thumbnail', 'captions', 'manifest', 'metadata', 'social_copy'],
    strict: false,
  });
  console.log(JSON.stringify(archived, null, 2));
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
