import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as tar from 'tar';
import { digest, ROOT } from './lib/artifacts.ts';

const tools = {
  gitleaks: {
    url: 'https://github.com/gitleaks/gitleaks/releases/download/v8.30.1/gitleaks_8.30.1_linux_x64.tar.gz',
    sha256: '551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb',
  },
  actionlint: {
    url: 'https://github.com/rhysd/actionlint/releases/download/v1.7.12/actionlint_1.7.12_linux_amd64.tar.gz',
    sha256: '8aca8db96f1b94770f1b0d72b6dddcb1ebb8123cb3712530b08cc387b349a3d8',
  },
};
const destination = join(ROOT, '.local/tools'); mkdirSync(destination, { recursive: true });
for (const [name, tool] of Object.entries(tools)) {
  const response = await fetch(tool.url, { signal: AbortSignal.timeout(60_000) });
  assert(response.ok, `Unable to download ${name}: ${response.status}`);
  const data = await response.bytes();
  assert.equal(digest(data), tool.sha256, `${name} archive checksum mismatch`);
  let binary: Uint8Array | undefined;
  tar.listSync({
    input: data,
    strict: true,
    onEntry(entry) {
      if (entry.path !== name) return;
      assert.equal(entry.type, 'File');
      assert.equal(binary, undefined, `Duplicate ${name} entry`);
      binary = entry.bytes();
    },
  });
  assert(binary, `Missing ${name} binary`);
  const path = join(destination, name);
  writeFileSync(path, binary);
  chmodSync(path, 0o755);
  console.log(`Installed verified ${name}`);
}
