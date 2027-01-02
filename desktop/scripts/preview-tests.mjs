import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { createServer as createSocket } from 'node:net';
import { fileURLToPath } from 'node:url';
import { preview } from 'vite';

const desktop = fileURLToPath(new URL('..', import.meta.url));
const bin = path => fileURLToPath(new URL(`../node_modules/${path}`, import.meta.url));
const playwright = bin('@playwright/test/cli.js');
process.chdir(desktop);

function run(name, args, env = {}) {
  return new Promise(done => {
    const started = Date.now();
    const chunks = [];
    const child = spawn(process.execPath, args, { cwd: desktop, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.on('data', chunk => chunks.push(chunk));
    child.stderr.on('data', chunk => chunks.push(chunk));
    child.on('error', error => chunks.push(Buffer.from(`${error.message}\n`)));
    child.on('close', code => {
      // Print each suite as one block, because the suites run at the same time.
      console.log(`\n== ${name}: ${code === 0 ? 'passed' : `FAILED (exit ${code})`} in ${((Date.now() - started) / 1000).toFixed(1)} s`);
      process.stdout.write(Buffer.concat(chunks));
      done({ name, passed: code === 0 });
    });
  });
}

function freePort() {
  return new Promise((done, fail) => {
    const socket = createSocket().once('error', fail);
    socket.listen(0, '127.0.0.1', () => { const { port } = socket.address(); socket.close(() => done(port)); });
  });
}

// shortcut-recovery and settings-entry-focus load out/renderer. The other suites load out/preview from one server.
// A development server is not used: its first page load can restart while dependencies are optimized.
const builds = await Promise.all([
  run('production build', [bin('electron-vite/bin/electron-vite.js'), 'build']),
  run('preview build', [bin('vite/bin/vite.js'), 'build', '--config', 'vite.preview.config.ts'])
]);
if (!builds.every(({ passed }) => passed)) process.exit(1);

// New *.test.mjs files run without a change here. Playwright finds new *.spec.ts files in the same way.
const nodeTests = readdirSync('tests/preview').filter(name => name.endsWith('.test.mjs') && name !== 'shortcut-recovery.test.mjs');
const port = await freePort();
const server = await preview({ configFile: 'vite.preview.config.ts', logLevel: 'warn', preview: { host: '127.0.0.1', port, strictPort: true } });
try {
  const env = { SC_PREVIEW_PORT: String(port) };
  const results = await Promise.all([
    run('panels, setup and updates', [playwright, 'test', '--config', 'playwright.preview.config.ts'], env),
    run('setup font scaling', [playwright, 'test', '--config', 'tests/preview/playwright.config.ts'], env),
    run('setup menu, service and focus', ['--test', ...[...nodeTests, 'setup-service.mjs'].map(name => `tests/preview/${name}`)], env),
    run('shortcut recovery', ['--test', 'tests/preview/shortcut-recovery.test.mjs'])
  ]);
  console.log(`\n${results.map(({ name, passed }) => `${passed ? 'passed' : 'FAILED'}  ${name}`).join('\n')}`);
  process.exitCode = results.every(({ passed }) => passed) ? 0 : 1;
} finally {
  await server.close();
}
