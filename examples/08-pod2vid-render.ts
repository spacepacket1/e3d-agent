#!/usr/bin/env node
'use strict';
require.extensions['.ts'] = require.extensions['.js'];

const fs = require('fs');
const path = require('path');
const { getRuntimeConfig } = require('../src/config.ts');
const { Pod2VidClient } = require('../src/pod2vid/pod2vid-client.ts');
const { buildPod2VidJobRequest, waitForPod2VidJob } = require('../src/cli.ts');

(async () => {
  const config = getRuntimeConfig();
  if (!config.pod2vidCreditKey) {
    throw new Error('Missing E3D_POD2VID_CREDIT_KEY. Buy Pod2Vid credits first.');
  }

  const args = process.argv.slice(2);
  const transcript = args.find((item) => item.startsWith('--transcript='))?.split('=')[1];
  const preset = args.find((item) => item.startsWith('--preset='))?.split('=')[1] || 'transcript_short';
  const download = args.find((item) => item.startsWith('--download='))?.split('=')[1];

  if (!transcript) throw new Error('Pass --transcript=./script.txt');

  const client = new Pod2VidClient({
    baseUrl: config.pod2vidBaseUrl,
    creditKey: config.pod2vidCreditKey,
    token: config.agentServiceToken,
  });

  const request = buildPod2VidJobRequest({
    transcript,
    preset,
  });

  const created = await client.createJob(request);
  const final = await waitForPod2VidJob(client, created.jobId, { 'poll-ms': 1000, 'timeout-ms': 120000 });
  const output = { submitted: created, final };
  if (download) {
    fs.mkdirSync(path.resolve(download), { recursive: true });
    const artifacts = (await client.listArtifacts(created.jobId)).artifacts || [];
    output.downloadedFiles = [];
    for (const artifact of artifacts) {
      const bytes = await client.downloadArtifact(created.jobId, artifact.artifactId || artifact.id);
      const filePath = path.join(path.resolve(download), artifact.filename || artifact.name || artifact.artifactId || artifact.id);
      fs.writeFileSync(filePath, bytes);
      output.downloadedFiles.push(filePath);
    }
  }
  console.log(JSON.stringify(output, null, 2));
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
