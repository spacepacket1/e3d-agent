#!/usr/bin/env node
'use strict';
require.extensions['.ts'] = require.extensions['.js'];

const { getRuntimeConfig } = require('../src/config.ts');
const { Pod2VidClient } = require('../src/pod2vid/pod2vid-client.ts');
const { waitForPod2VidJob } = require('../src/cli.ts');

(async () => {
  const config = getRuntimeConfig();
  const jobId = process.env.POD2VID_JOB_ID;
  if (!config.pod2vidCreditKey) throw new Error('Missing E3D_POD2VID_CREDIT_KEY.');
  if (!jobId) throw new Error('Set POD2VID_JOB_ID=pod2vid_job_...');

  const client = new Pod2VidClient({
    baseUrl: config.pod2vidBaseUrl,
    creditKey: config.pod2vidCreditKey,
  });

  const created = await client.reviseJob(jobId, {
    revisionType: 'subtitle_style',
    options: {
      subtitleStyle: process.env.POD2VID_SUBTITLE_STYLE || 'bold_mobile',
    },
  });
  const final = await waitForPod2VidJob(client, created.jobId, { 'poll-ms': 1000, 'timeout-ms': 120000 });
  console.log(JSON.stringify({ submitted: created, final }, null, 2));
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
