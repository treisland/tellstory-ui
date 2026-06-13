import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = process.cwd();
const DIRS = ['src', 'plugins'];
const WORKER_ENTRY = 'worker/src/index.js';

function collectJsFiles(dir) {
  const out = [];
  const abs = join(ROOT, dir);
  for (const entry of readdirSync(abs, { withFileTypes: true })) {
    const path = join(abs, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectJsFiles(relative(ROOT, path)));
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      out.push(relative(ROOT, path));
    }
  }
  return out;
}

function runCheck(args, input) {
  const result = spawnSync(process.execPath, args, {
    cwd: ROOT,
    input,
    encoding: 'utf8',
    stdio: input === undefined ? 'pipe' : ['pipe', 'pipe', 'pipe']
  });

  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  return result.status || 0;
}

const files = DIRS.flatMap(collectJsFiles);
let failed = false;

for (const file of files) {
  const status = runCheck(['--check', file]);
  if (status !== 0) {
    failed = true;
  }
}

const workerSource = readFileSync(join(ROOT, WORKER_ENTRY), 'utf8');
const workerStatus = runCheck(['--input-type=module', '--check'], workerSource);
if (workerStatus !== 0) {
  failed = true;
}

if (failed) {
  process.exit(1);
}

console.log(`Checked ${files.length + 1} JavaScript files.`);
